#!/usr/bin/env python3
"""Connections nobody entered: rules that join what the site already has, for a person to review.

    python3 data-pipeline/registry_discover.py --out <a private folder outside the repository>
    python3 data-pipeline/registry_discover.py --accept <reviewed.csv> --by <name> [--batch A]    adds the reviewed links to the registry

Reads the files of the site and the registry only; nothing is fetched. Rules: registry/rules.json. Each finding keeps the rule, how sure it
is and its trail (`path`): the species and records that led to it. Links the registry already has are left out.

  derived    records say it, one step at a time: a type specimen has B on its label, and A named the species
  inferred   a pattern suggests it, such as two people at one place in one year. It always needs a person, and may be nothing

A person is known by the lists on their own page, or by a name confirmed in names.json, never by a surname. A specimen caught after the
species was named cannot be one of those the name rests on: it goes to contradictions.csv instead. A museum keeps "Holotype" on a
specimen whose own name has since been merged into an older one, and the site shows it under today's name. So `--check-names` asks GBIF, for
the type specimens the site already shows, under which name the museum keeps them; the answers stay in the private folder. No place of a
sensitive species is used.

Many museums also say who determined a specimen later. `--check-identifiers` asks GBIF for that field, for the records on the collectors'
pages and the type specimens; the answers stay in the private folder too (`identifiers.json`). A label that gives a surname only is
marked for the reviewer.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

from registry import DATA, HOME, ROOT, agree, cards, link_key, load, plain, private_place, problems, shown, span, write
from first_specimens import stem  # noqa: I001
from registry_match import SPLIT, turned, untitled
from registry_site import fits
from sensitive import _matches, load_list

TYPE = re.compile(r"\b(?:Holotype|Lectotype|Syntype|Paratype|Paralectotype|Cotype|Neotype|Type)\b")
KM, FEW, EARLY, GROWN = 25, 3, 5, 18  # years a drawing must be older than the name; how near two people must have collected in one year; how many such places and years make a pattern


DOUBT = " // "  # what follows it in a note is for the reviewer only


def year_of(authorship: str) -> int:
    return int((re.findall(r"\b(1[789]\d\d|20\d\d)\b", authorship or "") or [0])[-1])


def same_name(kept: str, today: str, author: str) -> bool:
    """The museum keeps the specimen under the first name of the species, in whatever genus, by the same author."""
    words = [stem(w.strip("(),").casefold()) for w in kept.split()[1:4]]
    first = re.findall(r"[^\W\d_][\w'’-]+", author)
    return stem(today.split()[-1].casefold()) in words and (not first or first[0].casefold() in kept.casefold())


def ask(keys: List[int]) -> Iterable[Dict[str, Any]]:
    for i in range(0, len(keys), 100):
        url = "https://api.gbif.org/v1/occurrence/search?" + urllib.parse.urlencode([("limit", 100), *(("gbifId", k) for k in keys[i:i + 100])])
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "basinmap-pipeline"}), timeout=60) as f:
            yield from json.load(f)["results"]


def ask_names(keys: List[int]) -> Dict[str, str]:
    return {str(r["key"]): r.get("typifiedName") or r.get("scientificName") or "" for r in ask(keys)}


def ask_identifiers(keys: List[int]) -> Dict[str, List[str]]:
    """Who determined each specimen, and when. FishBase's copies name the source of the copy there, not a person at the jar."""
    return {str(r["key"]): [r["identifiedBy"], (r.get("dateIdentified") or "")[:4]] for r in ask(keys) if r.get("identifiedBy") and r.get("institutionCode") != "FishBase"}


INITIALS = r"(?:[A-Z]\.?[ -]?){1,4}"


def determiners(written: str) -> List[str]:
    """The names in GBIF's identifiedBy, forename first: "Taphorn, D. C.; Holm, E.", "Lambert J.", "Kottelat/2000", "Dr. A. B. Cee : Museum"."""
    out = []
    for piece in re.split(r"\s*(?:;|\||&| and | et )\s*", re.sub(r"(?: : |/ ?\d{4}| det\.).*$", "", written.strip())):
        piece = untitled(turned(re.sub(r",? Jr\b\.?.*$", "", piece).strip(" ,;")))
        m = re.fullmatch(rf"([^,.]{{3,}}?),? ({INITIALS})", piece) or re.fullmatch(r"([^,. ]{3,}), ([^,]+)", piece)
        if m:
            first = " ".join(m[2]) if re.fullmatch(r"[A-Z]{2,4}", m[2]) else m[2]
            out.append(f"{first.strip()} {m[1]}")
        else:
            out += [p.strip() for p in piece.split(",") if p.strip()]
    return out


def key_of(s: Dict[str, Any]) -> str:
    """The species' key on our maps, or its name if it is on none: it counts all the same."""
    return s.get("k") or "=" + s["s"]


def protected(name: str) -> bool:
    lists = load_list()
    return any(_matches(t, [name]) for k in ("cites", "trade", "withheld") for t in lists.get(k, []))


class Site:
    """What the files of the site say, by the registry's numbers."""

    def __init__(self, reg: Dict[str, Any], data: Path = DATA, kept: Optional[Dict[str, str]] = None, identified: Optional[Dict[str, List[str]]] = None) -> None:
        read = lambda n: json.loads((data / f"{n}.json").read_text(encoding="utf-8"))  # noqa: E731
        self.identified = identified or {}  # GBIF number -> who determined it, and the year
        self.kept, self.merged = kept or {}, []  # the museums' names; specimens of names merged since
        self.reg, self.ents = reg, {e["id"]: e for e in reg["entities"]}
        self.of = {tuple(p): e["id"] for e in reg["entities"] for p in e.get("pages", [])}
        self.years = {e["id"]: e.get("years") or {} for e in reg["entities"]}
        for p, card in cards().items():
            self.years[self.of[p]] = span(card.get("years", "")) or self.years[self.of[p]]
        self.names: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        for n in [*reg["names"], *({"name": e["name"], "entity": e["id"]} for e in reg["entities"] if e["type"] == "person")]:
            self.names[plain(n["name"])].append(n)
        self.species: Dict[str, Tuple[str, str]] = {}  # key -> name, author and year
        self.authors: Dict[str, set] = defaultdict(set)
        self.records: Dict[str, List[Dict[str, Any]]] = defaultdict(list)  # of collectors, by person
        self.specimens: List[Dict[str, Any]] = []  # type specimens with the people on their labels
        people = read("collectors")["people"]
        pages = [(self.of["collector", p["id"]], p, p["named"], "by") for p in people] + [(e, read(f"ichthyologist-{i}"), None, "a") for (k, i), e in self.of.items() if k == "ichthyologists"]
        for e, p, named, by in pages:
            for s in named if named is not None else p.get("species", []):
                self.authors[key_of(s)].add(e)
                self.species.setdefault(key_of(s), (s["s"], s[by]))
            for s in p.get("species", []):
                for t in s.get("t", []):
                    self.specimen(key_of(s), t.get("w", ""), {"m": t.get("h"), "land": t.get("c"), "g": t.get("g"), "x": t.get("x"), "d": t.get("d"), "t": t["t"]})
        self.asked = sorted({r["g"] for p in people for r in p["records"] if r.get("t") and TYPE.search(r["t"]) and key_of(r) in self.authors and r.get("g")})
        for p in people:
            e = self.of["collector", p["id"]]
            for r in p["records"]:
                if r.get("a"):  # bred in an aquarium
                    continue
                with_ = [i for w in r.get("w", []) for i in self.people(w, {"m": r.get("m"), "land": r.get("c"), "y": r.get("y")}) if i != e]
                self.records[e].append({**r, "with": with_})
                if r.get("t") and TYPE.search(r["t"]) and " " in r["s"]:
                    under = self.kept.get(str(r.get("g")), "")
                    if under and not same_name(under, *self.species.get(key_of(r), (r["s"], ""))):
                        self.merged.append((e, r, under))
                        continue
                    self.specimens.append({"open": not under, "k": key_of(r), "who": {e, *with_}, "y": r.get("y"), "g": r.get("g"), "x": r.get("x"), "d": r.get("d"), "t": r["t"], "m": r.get("m")})
        for k, s in read("first-specimens")["species"].items():
            self.specimen(k, s.get("w", ""), s)
        self.drawings = [(e, d) for (kind, i), e in self.of.items() if kind == "illustrators" for d in read(f"illustrator-{i}")["drawings"]]
        self.bios = {(p, self.of[p]): c for p, c in cards().items()}

    def held(self) -> Iterable[Tuple[str, Dict[str, Any], set]]:
        """Every specimen with a number once: whose page or label it is on, the record, and everybody on it."""
        seen = set()
        for e, r, who in [*((e, r, {e, *r["with"]}) for e, rs in self.records.items() for r in rs), *((e, s, s["who"]) for s in self.specimens for e in s["who"])]:
            if r.get("g") and (e, r["g"]) not in seen:
                seen.add((e, r["g"]))
                yield e, r, who

    def journeys(self, person: str) -> List[str]:
        return [r["to"] for r in self.reg["relations"] if r["from"] == person and r["type"] in ("led", "took-part")]

    def people(self, words: str, specimen: Dict[str, Any]) -> List[str]:
        out = []
        for piece in SPLIT.split(words.replace("and others", "")):
            out += [n["entity"] for n in self.names.get(plain(untitled(turned(piece.strip(" ,;")))), []) if fits(n, specimen)][:1]
        return out

    def specimen(self, key: Optional[str], words: str, s: Dict[str, Any]) -> None:
        who = self.people(words, s) if key and words and TYPE.search(s.get("t", "")) else []
        if who:
            self.specimens.append({"k": key, "who": set(who), "y": s.get("y"), "g": s.get("g"), "x": s.get("x"), "d": s.get("d"), "t": s["t"], "m": s.get("m")})

    def step(self, key: str, says: str, s: Dict[str, Any] = {}) -> Dict[str, Any]:
        name, by = self.species.get(key, ("", ""))
        return {k: v for k, v in {"species": name, "taxon": "" if (key or "").startswith("=") else key, "author": by, "record": f"gbif:{s['g']}" if s.get("g") else "", "kind": s.get("t"), "museum": s.get("m"), "year": s.get("y"), "says": says,
                                  "sensitive": bool(s.get("x")) or protected(name)}.items() if v not in ("", None)}


def listed(names: Iterable[str], most: int = 3) -> str:
    names = sorted(set(names))
    return ", ".join(names[:most]) + (f" and {len(names) - most} more" if len(names) > most else "")


def years_in(numbers: Iterable[int]) -> str:
    ys = sorted({y for y in numbers if y})
    return "" if not ys else f"in {ys[0]}" if ys[0] == ys[-1] else f"{ys[0]} to {ys[-1]}"


# ---------------------------------------------------------------- the rules; each yields (kind of link, from, to, trail, note, weight)

def named_together(site: Site) -> Iterable[tuple]:
    both: Dict[tuple, list] = defaultdict(list)
    for k, who in site.authors.items():
        for a in who:
            for b in who:
                if a < b and site.ents[a]["type"] == site.ents[b]["type"] == "person":
                    both[a, b].append(k)
    for (a, b), ks in both.items():
        yield "wrote-with", a, b, [site.step(k, "both are authors of the name") for k in ks], f"{len(ks)} species named together, {years_in(year_of(site.species[k][1]) for k in ks)}: {listed(site.species[k][0] for k in ks)}", len(ks)


def types_from(site: Site, wrong: Optional[list] = None) -> Iterable[tuple]:
    found: Dict[tuple, Dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for s in site.specimens:
        named = year_of(site.species.get(s["k"], ("", ""))[1])
        for b in s["who"]:
            born = site.years[b].get("from", 0)
            start = born + GROWN if born and site.ents[b]["type"] == "person" and site.years[b].get("of") == "life" else born
            for a in site.authors.get(s["k"], ()):
                if a == b or b in site.authors[s["k"]] or a in site.ents[b].get("members", []) or b in site.ents[a].get("members", []):
                    continue
                if named and ((s.get("y") or 0) > named or start > named):
                    if wrong is not None:
                        wrong.append({"species": site.species[s["k"]][0], "author": site.species[s["k"]][1], "label": site.ents[b]["name"], "caught": s.get("y") or f"not before {start}", "status": s["t"], "record": f"https://www.gbif.org/occurrence/{s['g']}" if s.get("g") and not s.get("x") else ""})
                    continue
                found[a, b][s["k"]].append(s)
    for (a, b), ks in found.items():
        if any(set(ks) <= set(found.get((a, j), {})) for j in site.journeys(b)):  # the expedition's link says it all
            continue
        given = {k for k, ss in ks.items() if all(x.get("d") for x in ss)}
        for kind, says, part in (("named-from", "collected by", {k: ss for k, ss in ks.items() if k not in given}), ("named-given", "given by", {k: ks[k] for k in given})):
            if not part:  # a giver is no collector, so the two never share a number
                continue
            path = [site.step(k, f"type specimen {says} {site.ents[b]['name']}", min(ss, key=lambda x: (says == "collected by" and bool(x.get("d")), bool(x.get("open")), not x.get("g"), str(x["t"])))) for k, ss in part.items()]
            note = f"{len(part)} species, named {years_in(year_of(site.species[k][1]) for k in part)}: {listed(site.species[k][0] for k in part)}"
            sure = sum(any(not x.get("open") for x in ss) for ss in part.values())
            if sure < len(part):
                note += f"{DOUBT}{len(part) - sure} not checked, no record to check it on"
            dated = any(x.get("y") for ss in part.values() for x in ss)
            note += "" if dated else DOUBT + "no specimen has a date"
            yield kind, a, b, path, note, sure if dated or sure >= 5 else min(sure, 1)


def long_waits(site: Site, least: int = 50) -> List[Dict[str, Any]]:
    """Species whose type specimen lay in a museum for half a century or more before anybody named it. Leads for stories, no links."""
    out: Dict[str, Dict[str, Any]] = {}
    for s in site.specimens:
        name, by = site.species.get(s["k"], ("", ""))
        if s.get("y") and not s.get("open") and year_of(by) - s["y"] >= least and not s.get("x") and not protected(name):
            row = out.setdefault(s["k"], {"species": name, "author": by, "caught": s["y"], "years": year_of(by) - s["y"], "label": set(), "museum": s.get("m"), "record": f"https://www.gbif.org/occurrence/{s['g']}" if s.get("g") else ""})
            row["label"] |= {site.ents[e]["name"] for e in s["who"]}
    return sorted(({**r, "label": ", ".join(sorted(r["label"]))} for r in out.values()), key=lambda r: -r["years"])


def honored(site: Site, rank: str = "species") -> Iterable[tuple]:
    """Who honored whom, from eponyms.json: the authors of that very name. Never the authors of the species a merged name is counted as
    today, and for a genus never the authors of the species in it."""
    found: Dict[tuple, list] = defaultdict(list)
    for r in site.reg.get("eponyms", []):
        for a in r.get("named_by", []) if r["rank"] == rank else []:
            found[a, r["entity"]].append(r)
    for (a, b), rows in found.items():
        path = [{k: v for k, v in {("species" if rank == "species" else "name"): r["name"], "author": r["by"], "says": f"the {rank} honors {site.ents[b]['name']}", "title": "ETYFish Project" if "etyfish" in r.get("source", "") else "", "url": r.get("source", ""),
                                   **({"sensitive": protected(r["name"])} if rank == "species" else {})}.items() if v != ""} for r in rows if b in site.ents]
        if all(r.get("certainty") for r in rows):
            note = DOUBT + "the source says probably"
        else:
            note = "" if all(r.get("source") for r in rows) else DOUBT + "etymology not read for " + listed(r["name"] for r in rows if not r.get("source"))
        yield {"species": "named-after", "genus": "genus-after", "subspecies": "subspecies-after"}[rank], a, b, path, listed((r["name"] + (f", {year_of(r['by'])}" if rank == "genus" else "") for r in rows), 4) + note, len(rows)


def on_one_label(site: Site) -> Iterable[tuple]:
    found: Dict[tuple, Dict[Any, dict]] = defaultdict(dict)
    rows = [({e, *r["with"]}, r) for e, rs in site.records.items() for r in rs if r["with"]] + [(s["who"], s) for s in site.specimens if len(s["who"]) > 1]
    for who, r in rows:
        for a in who:
            for b in who:
                if a < b and site.ents[a]["type"] == site.ents[b]["type"] == "person":
                    found[a, b].setdefault(r.get("g") or id(r), r)
    for (a, b), rs in found.items():
        path = [{**site.step(r.get("k", ""), "both names are on the label", r), **({"species": r["s"], "sensitive": bool(r.get("x")) or protected(r["s"])} if r.get("s") else {})} for r in list(rs.values())[:12]]
        yield "collected-with", a, b, path, f"{len(rs)} specimen{'s' if len(rs) > 1 else ''} with both names on the label" + (f", {years_in(r.get('y') or 0 for r in rs.values())}" if any(r.get("y") for r in rs.values()) else ""), len(rs)


def one_place_one_year(site: Site) -> Iterable[tuple]:
    spots: Dict[tuple, Dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for e, rs in site.records.items():
        for r in rs:
            if r.get("xy") and r.get("y") and not r.get("x") and not protected_once(r["s"]):
                spots[r["y"], round(r["xy"][0] * 2), round(r["xy"][1] * 2)][e].append(r)
    near: Dict[tuple, Dict[tuple, tuple]] = defaultdict(dict)
    for (y, i, j), here in spots.items():
        around = [spots[y, i + di, j + dj] for di in (-1, 0, 1) for dj in (-1, 0, 1) if (y, i + di, j + dj) in spots]
        for a, ra in here.items():
            for other in around:
                for b, rb in other.items():
                    if a < b:
                        for p in ra:
                            q = next((q for q in rb if apart(p["xy"], q["xy"]) <= KM), None)
                            if q and b not in p["with"] and a not in q["with"] and p.get("g") != q.get("g"):
                                near[a, b].setdefault((y, round(p["xy"][0], 1), round(p["xy"][1], 1)), (p, q))
    for (a, b), at in near.items():
        path = [{"year": k[0], "place": f"{p.get('p', '')} / {q.get('p', '')}", "record": f"gbif:{p.get('g')}", "also": f"gbif:{q.get('g')}", "species": p["s"], "km": round(apart(p["xy"], q["xy"])), "sensitive": False, "says": "collected near each other in one year"} for k, (p, q) in sorted(at.items(), key=lambda kv: kv[0])[:8]]
        yield "same-waters", a, b, path, f"{len(at)} place{'s' if len(at) > 1 else ''} within {KM} km in the same year, {years_in(k[0] for k in at)}: {listed((p.get('p', '') for p, _ in at.values()), 2)}", len(at)


def one_collection(found: Dict[tuple, Dict[str, Any]], site: Site) -> Iterable[tuple]:
    """Two authors who each named three species or more from one collector or journey, and never one together: neither may have known."""
    of: Dict[str, Dict[str, list]] = defaultdict(dict)
    for (kind, a, b), path in found.items():
        if kind == "named-from" and not any(k == "ichthyologists" for k, _ in site.ents[b].get("pages", [])):
            of[b][a] = path
    pairs: Dict[tuple, list] = defaultdict(list)
    for b, by in of.items():
        for a in by:
            for c in by:
                if a < c and not any(b2 != b and a in of.get(b2, {}) and c in of.get(b2, {}) for b2 in site.journeys(b)) and len(by[a]) >= FEW and len(by[c]) >= FEW and not any({a, c} <= site.authors[k] for k in site.authors):
                    pairs[a, c].append(b)
    for (a, c), via in pairs.items():
        yield "same-material", a, c, [step for b in via for step in (*of[b][a][:4], *of[b][c][:4])], "species of both rest on specimens of " + ", ".join(f"{site.ents[b]['name']} ({len(of[b][a])} and {len(of[b][c])})" for b in via), len(via)


def drawn_before_named(site: Site) -> Iterable[tuple]:
    found: Dict[tuple, Dict[str, tuple]] = defaultdict(dict)
    for e, d in site.drawings:
        years = [int(y) for y in re.findall(r"\b1[789]\d\d\b", d.get("date", ""))]
        for f in d["fish"]:
            named = year_of(site.species.get(f.get("k"), ("", ""))[1])
            if years and len(d["fish"]) == 1 and named >= max(years) + EARLY:
                for a in site.authors[f["k"]]:
                    found[e, a].setdefault(f["k"], (max(years), named, d["id"]))
    for (e, a), ks in found.items():
        gaps = [n - y for y, n, _ in ks.values()]
        path = [{**site.step(k, f"drawn by {y}, named in {n}"), "record": f"drawing:{no}", "year": y} for k, (y, n, no) in ks.items()]
        yield "pictured-first", e, a, path, f"{len(ks)} species drawn {' to '.join(map(str, sorted({min(gaps), max(gaps)})))} years before the name: {listed(site.species[k][0] for k in ks)}", len(ks)


def told_in_text(site: Site) -> Iterable[tuple]:
    """Sentences of one page that name somebody else with a page. Which kind of link it is, a person says."""
    full = {i: e["name"] for i, e in site.ents.items() if e["type"] in ("person", "expedition", "program")}
    last = Counter(plain(n.split()[-1]) for n in full.values())
    found: Dict[tuple, List[str]] = defaultdict(list)
    for (_, me), card in site.bios.items():
        for sentence in re.split(r"(?<=[a-z)\d][.!?]) (?=[A-Z])", card.get("bio", "")):
            for i, name in full.items():
                if i != me and i not in site.ents[me].get("members", []) and means(sentence, name, last[plain(name.split()[-1])] == 1) and sentence not in found[me, i]:
                    found[me, i].append(sentence)
    for (me, i), said in found.items():
        yield "", me, i, [{"says": x, "record": "the page of " + site.ents[me]["name"]} for x in said], " ".join(said), len(said)


def means(sentence: str, name: str, alone: bool) -> bool:
    """The sentence names this person: in full, by one of the first names and the last, or by the last name `alone`, if one person has it.
    "Klaus Günther" is not Albert Günther."""
    *given, family = name.split()
    if name in sentence:
        return True
    for m in re.finditer(rf"(?:\b([A-Z][\w.]*) )?\b{re.escape(family)}\b(?![’'-]| (?:van|von|de) )", sentence):
        before = m[1]
        if before in given or alone and len(family) > 4 and given and (before is None or m.start() == 0 and before in ("With", "When", "After", "Like", "And")):
            return True
    return False


_kept: Dict[str, bool] = {}


def protected_once(name: str) -> bool:
    if name not in _kept:
        _kept[name] = protected(name)
    return _kept[name]


def apart(p: List[float], q: List[float]) -> float:
    dx, dy = (p[0] - q[0]) * math.cos(math.radians((p[1] + q[1]) / 2)), p[1] - q[1]
    return 111.2 * math.hypot(dx, dy)


def identified_later(site: Site) -> Iterable[tuple]:
    """A put a name to specimens that B had caught. The author of the species is left out, whose name stands on its types anyway, and so is
    anybody who was on the label or the journey. A curator may have copied an older label: the link says no more than the record."""
    people = [e for e in site.ents.values() if e["type"] == "person"]
    known: Dict[str, List[Tuple[str, bool]]] = {}

    def whose(written: str) -> List[Tuple[str, bool]]:
        if written not in known:
            known[written] = []
            for name in determiners(written):
                fits_ = [(e["id"], agree(name, e["name"])) for e in people if agree(name, e["name"])]
                if len(fits_) == 1:
                    known[written].append((fits_[0][0], fits_[0][1] in ("same", "forename", "initials")))
        return known[written]

    found: Dict[tuple, list] = defaultdict(list)
    for b, r, who in site.held():
        written, year = site.identified.get(str(r["g"]), ("", ""))
        for a, full in whose(written):
            y, life = int(year) if year.isdigit() else 0, site.years[a]
            if a in who or a in site.authors.get(r.get("k", ""), ()) or a in site.ents[b].get("members", []) or b in site.journeys(a):
                continue
            if y and life.get("of") == "life" and not life.get("from", 0) + GROWN <= y <= (life.get("to") or 9999):
                continue
            found[a, b].append((r, y, full))
    for (a, b), rs in found.items():
        path = [{**site.step(r.get("k", ""), f"identified by {site.ents[a]['name']}" + (f" in {y}" if y else ""), r), **({"species": r["s"], "sensitive": bool(r.get("x")) or protected(r["s"])} if r.get("s") else {})} for r, y, _ in rs[:12]]
        full = sum(f for *_, f in rs)
        when = years_in(y for _, y, _ in rs)
        note = f"{len(rs)} specimen{'s' if len(rs) > 1 else ''} identified" + (f", {when}" if when else "") + (f"{DOUBT}{len(rs) - full} by the surname or one initial only" if full < len(rs) else "")
        yield "identified", a, b, path, note, full


# ---------------------------------------------------------------- all together

def discover(reg: Dict[str, Any], site: Site) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    have = {link_key(r, reg["links"]) for r in reg["relations"]}
    joined = {frozenset((r["from"], r["to"])) for r in reg["relations"]}
    wrong: List[Dict[str, Any]] = []
    out, found = [], {}
    rules = [("named-together", named_together(site)), ("types-from", types_from(site, wrong)), ("honored", honored(site)), ("honored-genus", honored(site, "genus")), ("honored", honored(site, "subspecies")), ("one-label", on_one_label(site)), ("drawn-before-named", drawn_before_named(site)), ("identified-later", identified_later(site))]
    for rule, rows in rules:
        for kind, a, b, path, note, weight in rows:
            found[kind, a, b] = path
            out.append({"rule": rule, "origin": "derived", "type": kind, "from": a, "to": b, "path": path, "note": note, "weight": weight})
    sure = {frozenset((r["from"], r["to"])) for r in out} | joined
    for rule, rows in (("one-place-one-year", one_place_one_year(site)), ("one-collection", one_collection(found, site)), ("told-in-text", told_in_text(site))):
        for kind, a, b, path, note, weight in rows:
            if rule == "one-place-one-year" and frozenset((a, b)) in {frozenset(k[1:]) for k in found if k[0] == "collected-with"}:
                continue
            if rule == "told-in-text" and frozenset((a, b)) in joined:
                continue
            out.append({"rule": rule, "origin": "inferred", "type": kind, "from": a, "to": b, "path": path, "note": note, "weight": weight})
    for r in out:
        r["new_pair"] = frozenset((r["from"], r["to"])) not in joined
        r["already"] = bool(r["type"]) and link_key(r, reg["links"]) in have
        r["alone"] = r["origin"] == "inferred" and frozenset((r["from"], r["to"])) not in sure
        r["batch"] = "A" if r["origin"] == "derived" and (r["weight"] >= 2 or r["type"] in ("named-after", "genus-after")) else "B" if r["origin"] == "derived" else "C"
    wrong = list({(w["species"], w["label"], w["record"]): w for w in wrong}.values())
    return out, wrong


COLUMNS = ["batch", "id", "from_name", "words", "to_name", "note", "comment", "answer", "remark", "rule", "origin", "from", "type", "to", "steps", "new_pair", "example"]


def commented(found: List[Dict[str, Any]], said: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The private comments.json: {"rule", "pair": [a, b], "comment", "links": [[kind, from, to], ...]}. It says which kinds of link a
    sentence stands for (one row for each), and what the reviewer should know of a finding."""
    by = {(c["rule"], frozenset(c["pair"])): c for c in said}
    out = []
    for r in found:
        c = by.get((r["rule"], frozenset((r["from"], r["to"]))), {})
        ways = c.get("links") if not r["type"] else None
        out += [{**r, "comment": c.get("comment", ""), "type": t, "from": a, "to": b} for t, a, b in ways or [(r["type"], r["from"], r["to"])]]
    return out


def as_row(r: Dict[str, Any], n: int, site: Site) -> Dict[str, Any]:
    first = next((e for e in shown(r["path"]) if str(e.get("record", "")).startswith("gbif:")), {})
    return {**{k: r.get(k, "") for k in COLUMNS}, "id": f"d-{n:04d}", "words": site.reg["links"].get(r["type"], {}).get("label", "(no kind of link yet)"), "from_name": site.ents[r["from"]]["name"], "to_name": site.ents[r["to"]]["name"], "steps": len(r["path"]),
            "new_pair": "yes" if r["new_pair"] else "", "example": f"https://www.gbif.org/occurrence/{first['record'][5:]}" if first else "", "answer": "", "remark": ""}


def accept(rows: Iterable[Dict[str, str]], found: List[Dict[str, Any]], reg: Dict[str, Any], by: str, batches: Iterable[str] = (), on: str = "") -> List[Dict[str, Any]]:
    """The findings a person answered "yes" to (or whose batch, without another answer) as rows of relations.json. They are found again
    from today's data: a row whose trail is gone is left out."""
    now = {(r["rule"], r["from"], r["to"]) + ((r["type"],) if r["type"] else ()): r for r in found}
    have = {link_key(r, reg["links"]) for r in reg["relations"]}
    top = max([int(r["id"][2:]) for r in reg["relations"]] or [0])
    out = []
    for row in rows:
        answer = row.get("answer", "").strip().casefold() or ("yes" if row.get("batch") in set(batches) else "")
        key = (row["rule"], row["from"], row["to"])
        r = now.get((*key, row["type"])) or now.get(key) or now.get((row["rule"], row["to"], row["from"]))  # for a sentence, the person fills in the kind
        r = {**r, "type": row["type"], "from": row["from"], "to": row["to"]} if r and row["type"] else None
        if answer != "yes" or not r or link_key(r, reg["links"]) in have:
            continue
        have.add(link_key(r, reg["links"]))
        path = shown(r["path"][:5])
        # A biography's sentence reads well on its own page only
        out.append({"id": f"r-{top + len(out) + 1:04d}", "type": r["type"], "from": r["from"], "to": r["to"], "note": row.get("remark") or ("" if r["rule"] == "told-in-text" else r["note"].split(DOUBT)[0]), "origin": r["origin"], "rule": r["rule"], "review": "confirmed", "by": by,
                    "on": on or date.today().isoformat(), "evidence": path, "path": path,
                    # A sentence of ours is no source: likely, until somebody adds one
                    "certainty": "probable" if r["rule"] == "told-in-text" and not any(e.get("url") for e in path) else ""})
    return [{k: v for k, v in r.items() if v} for r in out]


def renew(found: List[Dict[str, Any]], reg: Dict[str, Any]) -> List[str]:
    """The accepted links between an author and whoever is on the labels of the type specimens, counted again from today's files. No pair is
    added or judged. What the museum has only from a giver gets a link of its own (`named-given`), accepted with the first. What an outside source alone says stays
    counted, and is told apart."""
    now = {(r["type"], r["from"], r["to"]): r for r in found if r["rule"] == "types-from"}
    top, out, rows = max(int(r["id"][2:]) for r in reg["relations"]), [], []
    have_given = {(r["from"], r["to"]) for r in reg["relations"] if r["type"] == "named-given"}
    for r in reg["relations"]:
        rows.append(r)
        pair = (r["from"], r["to"])
        if r["type"] not in ("named-from", "named-given") or r.get("rule") not in ("types-from", "types-attributed"):
            continue
        new, given = now.get((r["type"], *pair)), now.get(("named-given", *pair)) if r["type"] == "named-from" and pair not in have_given else None
        attributed = [e for e in r["path"] if "according to" in e.get("says", "")]
        if not new and given and not attributed:  # every one of them was only given
            r["type"], new, given = "named-given", given, None
            out.append(f"{r['id']}: only given")
        if new:
            have = {e["species"] for e in new["path"]}
            alone = [e for e in attributed if e.get("species") not in have]
            note = f"{len(have) + len(alone)} species: {listed(have | {e['species'] for e in alone})}; for {len(alone)} only Bionomia names the collector" if alone else new["note"].split(DOUBT)[0]
            if note != r["note"]:
                out.append(f"{r['id']}: {r['note']} -> {note}")
                few = shown(new["path"][:5])
                r["rule"] = r["rule"] if alone else "types-from"  # the labels say it all
                r["note"], r["path"], r["evidence"] = note, few + alone, [*(e for e in r["evidence"] if e.get("url")), *few] if alone else few
        if given:
            top += 1
            few = shown(given["path"][:5])
            rows.append({**{k: r[k] for k in ("from", "to", "origin", "review", "by", "on")}, "id": f"r-{top:04d}", "type": "named-given", "rule": "types-from", "note": given["note"].split(DOUBT)[0], "evidence": few, "path": few})
            out.append(f"r-{top:04d}: given, {rows[-1]['note']}")
    reg["relations"] = rows
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path)
    ap.add_argument("--check-names", action="store_true", help="ask GBIF under which names the museums keep the type specimens; once is enough")
    ap.add_argument("--check-identifiers", action="store_true", help="ask GBIF who determined the specimens; about 700 requests, once is enough")
    ap.add_argument("--accept", type=Path)
    ap.add_argument("--by")
    ap.add_argument("--renew", action="store_true", help="count the accepted links on type specimens again, after new files of people")
    ap.add_argument("--batch", action="append", default=[])
    a = ap.parse_args()
    reg = load()
    home = private_place(a.out or a.accept.parent, ROOT) if a.out or a.accept else ap.error("--out or --accept")
    names, determined = home / "type-names.json", home / "identifiers.json"
    if a.check_names:
        home.mkdir(parents=True, exist_ok=True)
        names.write_text(json.dumps(ask_names(Site(reg).asked), ensure_ascii=False, indent=0), encoding="utf-8")
    if a.check_identifiers:
        home.mkdir(parents=True, exist_ok=True)
        determined.write_text(json.dumps(ask_identifiers(sorted({r["g"] for _, r, _ in Site(reg).held()})), ensure_ascii=False, indent=0), encoding="utf-8")
    kept, identified = (json.loads(f.read_text(encoding="utf-8")) if f.exists() else None for f in (names, determined))
    site = Site(reg, kept=kept, identified=identified)
    found, wrong = discover(reg, site)
    if a.accept:
        if not a.by:
            ap.error("--accept needs --by")
        with a.accept.open(encoding="utf-8-sig", newline="") as f:
            new = accept(csv.DictReader(f), found, reg, a.by, a.batch)
        reg["relations"] += new
        bad = problems(reg, cards())
        if not bad:
            write(HOME / "relations.json", {**json.loads((HOME / "relations.json").read_text(encoding="utf-8")), "relations": reg["relations"]}, "relations")
        print("\n".join(bad) or f"{len(new)} links added; now run registry_site.py")
        return 1 if bad else 0
    if a.renew:
        print("\n".join(renew(found, reg)))
        bad = problems(reg, cards())
        if not bad:
            write(HOME / "relations.json", {**json.loads((HOME / "relations.json").read_text(encoding="utf-8")), "relations": reg["relations"]}, "relations")
        print("\n".join(bad) or "now run registry_site.py")
        return 1 if bad else 0
    out = home
    out.mkdir(parents=True, exist_ok=True)
    order = [r["id"] for r in reg["rules"]]
    found.sort(key=lambda r: (r["batch"], order.index(r["rule"]), -r["weight"], r["from"], r["to"]))
    notes = out / "comments.json"
    found = commented([r for r in found if not r["already"]], json.loads(notes.read_text(encoding="utf-8")) if notes.exists() else [])
    seen = {(r["type"], frozenset((r["from"], r["to"]))) for r in found if r["origin"] == "derived"}
    kept: Dict[Any, Dict[str, Any]] = {}
    for r in found:  # the records say it better than a sentence, and two sentences of one kind are one row
        key = (r["type"], frozenset((r["from"], r["to"])))
        if r["origin"] == "derived":
            kept[len(kept), "derived"] = r
        elif key in kept:
            kept[key].update(note=f"{kept[key]['note']} {r['note']}", path=kept[key]["path"] + r["path"])
        elif key not in seen:
            kept[key] = r
    found = list(kept.values())
    rows = [as_row(r, n, site) for n, r in enumerate(found, 1)]
    waits = long_waits(site)
    for name, table, columns in (("suggested-connections.csv", rows, COLUMNS), ("long-waits.csv", waits, ["species", "author", "caught", "years", "label", "museum", "record"]), ("contradictions.csv", wrong, ["species", "author", "label", "caught", "status", "record"])):
        with (out / name).open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, columns)
            w.writeheader()
            w.writerows(table)
    (out / "trails.json").write_text(json.dumps([{"id": row["id"], **{k: r[k] for k in ("rule", "origin", "type", "from", "to", "note")}, "path": shown(r["path"])} for r, row in zip(found, rows)], ensure_ascii=False, indent=1), encoding="utf-8")
    print(Counter((r["batch"], r["rule"]) for r in found), len(wrong), "contradictions;", len(waits), "long waits;", len(site.merged), "specimens of names merged since;", len(site.asked), "to ask,", len(site.kept), "known")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
