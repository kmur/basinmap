#!/usr/bin/env python3
"""One identity for each person, group and expedition of the site, and the ground for relationships between them.

    python3 data-pipeline/registry.py check                  the files are sound, and every card of the site is in the registry once
    python3 data-pipeline/registry.py sync                   gives a number to each new card of the three people files; never changes an old one
    python3 data-pipeline/registry.py build --out <file>     everything joined: dates, classes, names, links in both directions
    python3 data-pipeline/registry.py accept <reviewed.csv> --by <name>    adds the spellings that a person marked "yes"

The files are in data-pipeline/registry/ (README.md there). Biographies, dates, sources and Wikidata numbers stay in
killi_collectors.json, ichthyologists.json and illustrators.json; the registry points to them and copies nothing.

The repository is public. Only what a person has confirmed may stand in it: `check` refuses anything else, and `private_place` keeps
unreviewed work (registry_match.py) out of it. Nothing here is copied to the site.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

from sensitive import _matches, load_list

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT / "data-pipeline/registry"
WATERS = HOME.parent / "lake_registry.json"  # lakes, their dams and groups
DATA = ROOT / "src/frontend/data"
# the three people files, and the page a card of each has
LISTS = {"collector": ("killi_collectors.json", "/collector?who="), "ichthyologists": ("ichthyologists.json", "/ichthyologists?who="), "illustrators": ("illustrators.json", "/illustrators?who=")}
ID = re.compile(r"^bm-\d{4,}$")
PUB = re.compile(r"^bp-\d{4,}$")
JAR = re.compile(r"^jar:(bm-\d{4,})/[\w.-]+$")  # one jar: its collection and its catalogue number
OUTSIDE = {"grscicoll": r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", "wikidata": r"Q\d+", "ror": r"0[a-z0-9]{8}", "doi": r"10\.\d{4,}/\S+", "bhl": r"(?:page|part|item|title|bibliography)/\d+", "bionomia": r"1", "grand": r"\d{1,5}"}

IDENTITY = ("confirmed", "probable", "ambiguous", "unresolved", "rejected")  # is this name this person? Says nothing about a link
REVIEW = ("unreviewed", "confirmed", "disputed", "rejected")  # is this link true? Says nothing about who the two are
ORIGIN = ("source", "derived", "inferred", "curated")  # a record says so; a rule joins records; a pattern suggests it; a person entered it
CERTAINTY = ("probable", "possible")  # left out when nothing is in doubt; `possible` is a hypothesis, and the site calls it one
TOGETHER = ("yes", "no", "not said")  # does this kind of link say that the two ever met or worked together?
RANKS = ("genus", "species", "subspecies")
GROWN, LATE = 15, 3  # years: nobody works, collects or is honored for it as a child; a paper may come out a little after its author's death
HIDDEN = ("place", "locality", "point", "number", "record", "url", "says")  # what a sensitive specimen may not show; the rest of the evidence stays


# ---------------------------------------------------------------- reading

def load(home: Path = HOME) -> Dict[str, Any]:
    read = lambda name: json.loads((home / name).read_text(encoding="utf-8"))  # noqa: E731
    return {"entities": read("entities.json")["entities"], "names": read("names.json")["names"], "types": read("entity-types.json")["types"],
            "links": read("link-types.json")["types"], "relations": read("relations.json")["relations"], "rules": read("rules.json")["rules"],
            "eponyms": read("eponyms.json")["eponyms"], "facets": read("facets.json")["facets"], "sources": read("sources.json")["sources"], "attributions": read("attributions.json")["attributions"],
            "publications": read("publications.json")["publications"], "specimens": read("specimens.json")["specimens"],
            "waters": json.loads(WATERS.read_text(encoding="utf-8")) if home == HOME else {}}


def things(reg: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """Everything with a row of its own, by its id: people, journeys, museums and collections, and also publications and single specimens."""
    return {**{e["id"]: e for e in reg["entities"]}, **{p["id"]: {**p, "type": "publication", "name": p.get("title", "")} for p in reg.get("publications", [])},
            **{s["id"]: {**s, "type": "specimen"} for s in reg.get("specimens", [])}}


def implied(reg: Dict[str, Any]) -> List[Dict[str, Any]]:
    """The links that a row of a publication, a collection or a specimen already states, so that nobody writes them a second time."""
    out: List[Dict[str, Any]] = []
    add = lambda kind, a, b, by, proof, **more: out.append({"id": f"{a}>{kind}>{b}", "type": kind, "from": a, "to": b, "origin": "source", "review": "confirmed", "by": by.get("by", ""), "on": by.get("on") or by.get("read", ""), "evidence": proof, **more})  # noqa: E731
    for p in reg.get("publications", []):
        proof = [{"title": "the publication" if address(p) else "the Catalogue of Life’s citation", "url": address(p) or "https://www.catalogueoflife.org" + (f"/data/taxon/{p['example']}" if p.get("example") else "")}]
        for a in p.get("authors", []):
            if a.get("entity"):
                add("wrote", a["entity"], p["id"], p, proof, **({"exception": p["exception"]} if p.get("exception") else {}))
        if p.get("of"):
            add("results-of", p["id"], p["of"], p, proof)
    for e in reg["entities"]:
        if e["type"] == "collection" and e.get("of"):
            add("part-of", e["id"], e["of"], {"by": "GRSciColl", "on": e.get("read", "")}, [{"title": "GRSciColl", "url": f"https://www.gbif.org/grscicoll/collection/{e.get('same', {}).get('grscicoll', '')}"}])
    for s in reg.get("specimens", []):
        record = {"species": s.get("species", ""), "record": next(iter(s.get("records", [])), ""), "sensitive": s.get("sensitive")}
        proof = [{"title": "the museum’s record", "url": "https://www.gbif.org/occurrence/" + record["record"][5:], **record}]
        add("held-in", s["id"], s["id"][4:].split("/")[0], s, proof)
        if s.get("taxon"):
            add("type-of", s["id"], s["taxon"], s, proof, **({"note": f"{s['what'].lower()} of {s['name']}"} if s.get("what") and s.get("name") else {}))
        if s.get("publication"):
            paper = next((address(p) for p in reg.get("publications", []) if p["id"] == s["publication"]), "")
            add("describes", s["publication"], s["id"], s, [{"title": "the publication", "url": paper}] if paper else proof)
    water = reg.get("waters") or {}  # lakes, dams and canals: lake_registry.json
    says, entered = lambda s: [{"title": water["sources"][s]["n"], "url": water["sources"][s]["u"]}], {"by": "lake_registry.json", "on": "2027-01-01"}  # noqa: E731
    for l in water.get("lakes", []):
        if l.get("dam"):
            add("created", l["dam"]["id"], f"lake:{l['id']}", entered, says("gdw"))
            add("impounds", l["dam"]["id"], f"basin:{l['dam']['basin']}", entered, says("gdw"))
        for below in water["lakes"]:  # "Ruzizi, to Lake Tanganyika"
            if l["id"] != below["id"] and l.get("outflowSource") and re.search(rf"to {re.escape(below['name'])}\b", l.get("outflow", "")):
                add("drains-into", f"lake:{l['id']}", f"lake:{below['id']}", entered, says(l["outflowSource"]))
    for c in water.get("canals", []):
        add("canal-to", *(f"lake:{i}" for i in c["between"]), entered, says(c["s"]), note=c["name"])
    return out


def water_problems(reg: Dict[str, Any]) -> List[str]:
    """Dams and groups of lakes have their number here and everything else in lake_registry.json: the two must agree."""
    water = reg.get("waters") or {}
    if not water:
        return []
    lakes, named = {l["id"] for l in water["lakes"]}, {e["id"]: (e["type"], e["name"]) for e in reg["entities"]}
    told = {**{l["dam"]["id"]: ("dam", l["dam"]["name"]) for l in water["lakes"] if l.get("dam")}, **{g["id"]: ("lake-group", g["name"]) for g in water["groups"]}}
    return ([f"{i}: lake_registry.json calls it {t[1]} ({t[0]}), entities.json does not" for i, t in told.items() if named.get(i) != t]
            + [f"{i}: {n} is not in lake_registry.json" for i, (t, n) in named.items() if t in ("dam", "lake-group") and i not in told]
            + [f"{g['id']}: there is no lake {m}" for g in water["groups"] for m in g["members"] if m not in lakes])


def address(p: Dict[str, Any]) -> str:
    """Where a publication can be read or looked up: its own address, then its DOI, then the Biodiversity Heritage Library."""
    same = p.get("same", {})
    return p.get("url") or (f"https://doi.org/{same['doi']}" if same.get("doi") else f"https://www.biodiversitylibrary.org/{same['bhl']}" if same.get("bhl") else "")


def cards(root: Path = ROOT) -> Dict[Tuple[str, str], Dict[str, Any]]:
    """Every card of the site, by its list and its id there. An id alone is not enough: `day` is a person in one list, a group in another."""
    return {(kind, p["id"]): p for kind, (name, _) in LISTS.items() for p in json.loads((root / "data-pipeline" / name).read_text(encoding="utf-8"))["people"]}


# ---------------------------------------------------------------- dates

def span(text: str) -> Dict[str, Any]:
    """The years of a card as bounds that sort, beside the words themselves. An unknown end is left out, never guessed.

    "1903–1980" -> from 1903 to 1980; "born 1952" -> from 1952; "born 1786, died about 1860" -> to 1860, about.
    `of` says whether they are the years of a life or of known work ("in print 1885")."""
    text = (text or "").strip()
    out: Dict[str, Any] = {"text": text} if text else {}
    years = [int(y) for y in re.findall(r"\b(1[4-9]\d\d|20\d\d)\b", text)]
    if not years or " and " in text:  # none, or the years of two people
        return out
    if "about" in text:
        out["about"] = True
    out["of"] = "life" if text.startswith("born") or (len(years) == 2 and not text.startswith("in print")) else "work"
    if len(years) == 1 and text.startswith("born"):
        out["from"] = years[0]
    elif len(years) <= 2:
        out["from"], out["to"] = years[0], years[-1]
    return out


# ---------------------------------------------------------------- names

TITLES = re.compile(r"^(?:(?:mr|mrs|miss|dr|prof|professor|herr|sir|captain|capt|major|colonel|col|rev|lt|leiut|leut)\b\.?\s+)+(?=\S+\s+\S|\S{3,}$)", re.I)
SMALL = {"de", "da", "do", "dos", "du", "von", "van", "den", "der", "del", "la", "le", "di"}


def untitled(name: str) -> str:
    """Without "Mr", "Dr" and "Professor", which say nothing about who it is. A rank stays: "Colonel Bates" is not George Latimer Bates. So
    does "M.", which may be a forename."""
    return re.sub(r"^(?:(?:mr|dr|prof|professor|herr)\b\.?\s+)+", "", name.strip(), flags=re.I)


def plain(text: str) -> str:
    text = text.replace("ø", "o").replace("Ø", "O").replace("ß", "ss").replace("’", "'")
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).casefold()


def parts(name: str) -> Tuple[List[str], str]:
    """Forenames or initials, and surname: "Dr C.H. Eigenmann" -> (["c", "h"], "eigenmann"); "Poll Max (Dr.)" stays as written, see `turned`."""
    name = TITLES.sub("", re.sub(r"\(.*?\)", " ", name).strip())
    words = re.findall(r"[^\W\d_]+(?:['-][^\W\d_]+)*", plain(re.sub(r"\.(?=\S)", ". ", name)))
    while words and words[-1] in ("jr", "sr", "ii", "iii"):
        words.pop()
    if not words:
        return [], ""
    at = len(words) - 1
    while at > 1 and words[at - 1] in SMALL:
        at -= 1
    return words[:at], " ".join(words[at:])


def turned(name: str) -> str:
    """Tervuren writes "Poll Max (Dr.)", surname first."""
    m = re.fullmatch(r"\s*([^\W\d_]{2,}) ([^\W\d_]{2,}(?:[ -][^\W\d_]+)?) \((?:Dr|M|Mr|Mme|Prof|R\.P)\.?\)\s*", name)
    return f"{m[2]} {m[1]}" if m else name


def agree(written: str, full: str) -> str:
    """How well a written name fits a person's: "same", "forename", "initials" (two or more), "initial" (one), "surname", or "" if it cannot be."""
    (f, last), (g, surname) = parts(written), parts(full)
    if not last or last != surname:
        return ""
    if not f:
        return "surname"
    if not g or any(a[0] != b[0] or (len(a) > 1 and len(b) > 1 and a != b) for a, b in zip(f, g)):
        return ""
    if len(f) > len(g) and len(g) > 1:  # more names than we know: cannot be told
        return "initial"
    if f == g:
        return "same" if len(f[0]) > 1 else "initials" if len(f) > 1 else "initial"
    return "forename" if len(f[0]) > 1 else "initials" if len(f) > 1 and len(g) > 1 else "initial"


# ---------------------------------------------------------------- checking

def ref_kind(ref: str, types: Dict[str, Any]) -> str:
    """The type of thing a reference such as "gbif:123" or "taxon:3BL2Q" points to; "" if no type has it."""
    return next((t for t, d in types.items() for p in d.get("refs", []) if re.fullmatch(p, ref)), "")


def end_type(ref: str, entities: Dict[str, Dict[str, Any]], types: Dict[str, Any]) -> str:
    return entities[ref]["type"] if ref in entities else "" if ref.startswith("jar:") else ref_kind(ref, types)


def link_key(r: Dict[str, Any], links: Dict[str, Any]) -> tuple:
    """What makes two rows the same link. A link that reads alike both ways has no first end; the same people may be linked in several contexts."""
    a, b = r["from"], r["to"]
    if links.get(r["type"], {}).get("symmetric") and b < a:
        a, b = b, a
    return r["type"], a, b, r.get("context", "")


def unguarded(e: Dict[str, Any]) -> str:
    """A specimen or species in the evidence must say whether it is sensitive; one on our own lists (sensitive_taxa.json) always is."""
    if e.get("sensitive") is True or not (e.get("species") or str(e.get("record", "")).startswith("gbif:")):
        return ""
    if e.get("sensitive") is None:
        return "does not say whether its species is sensitive"
    lists = load_list()
    return "is of a sensitive species" if any(_matches(t, [e.get("species", "")]) for k in ("cites", "trade", "withheld") for t in lists.get(k, [])) else ""


def outside_problems(w: str, same: Dict[str, Any]) -> List[str]:
    return [f"{w}: no outside number called {k}" for k in same if k not in OUTSIDE] + [f"{w}: {v} is not a {k} number" for k, v in same.items() if k in OUTSIDE and not re.fullmatch(OUTSIDE[k], str(v))]


def record_problems(reg: Dict[str, Any]) -> List[str]:
    """Museums, collections, publications and single specimens: whole, sourced, each only once, and nothing of a sensitive species."""
    out: List[str] = []
    ents = {e["id"]: e for e in reg["entities"]}
    codes: Dict[str, str] = {}
    numbers: Dict[tuple, str] = {}
    for e in [*reg["entities"], *reg.get("publications", [])]:
        out += outside_problems(e["id"], e.get("same", {}))
        for k in ("grscicoll", "wikidata", "ror"):
            v = e.get("same", {}).get(k)
            if v and numbers.setdefault((k, v), e["id"]) != e["id"]:
                out.append(f"{e['id']}: {k} {v} is already {numbers[k, v]}")
    for e in reg["entities"]:
        if e["type"] == "institution":
            for c in e.get("codes", []):
                if codes.setdefault(c, e["id"]) != e["id"]:
                    out.append(f"{e['id']}: the code {c} is already {codes[c]}")
            out += [f"{e['id']}: a museum has {k}" for k in ("city", "country") if not e.get(k)]
        if e["type"] == "collection" and ents.get(e.get("of", ""), {}).get("type") != "institution":
            out.append(f"{e['id']}: a collection belongs to a museum (`of`), and is not the museum itself")
    seen: Dict[str, str] = {}
    dois: Counter = Counter()
    for p in reg.get("publications", []):
        w = str(p.get("id"))
        if not PUB.match(w) or seen.get(w):
            out.append(f"{w}: a number looks like bp-0001 and is given once")
        seen[w] = w
        out += [f"{w}: no {k}" for k in ("title", "year", "authors", "by", "on") if not p.get(k)]
        if not (p.get("cited") or p.get("source")):
            out.append(f"{w}: say where its title was read: `cited` or `source`")
        if p.get("access") not in (None, "free") or (p.get("access") and not address(p)):
            out.append(f"{w}: access is free and has an address, or is left out")
        if p.get("url") and not p["url"].startswith("https://"):
            out.append(f"{w}: an address begins with https://")
        if p.get("of") and ents.get(p["of"], {}).get("type") not in ("expedition", "program"):
            out.append(f"{w}: reports the results of an expedition or program, not of {p['of']}")
        for a in p.get("authors", []):
            if a.get("entity") and (ents.get(a["entity"], {}).get("type") != "person" or parts(ents[a["entity"]]["name"])[1] != parts(a["name"])[1]):
                out.append(f"{w}: {a['name']} is not {a['entity']}")
        for c in p.get("cited", []):
            k = letters(c)
            if len(k) < 20:
                out.append(f"{w}: “{c}” is too short to find one publication")
            out += [f"{w}: “{c}” also finds {i}" for k2, i in seen.items() if k2 != i and i != w and (k2.startswith(k) or k.startswith(k2))]
            seen[k] = w
    jars: Counter = Counter()
    for s in reg.get("specimens", []):
        w, m = str(s.get("id")), JAR.match(str(s.get("id")))
        jars.update([w, *s.get("records", [])])
        if not m or ents.get(m[1], {}).get("type") != "collection":
            out.append(f"{w}: looks like jar:bm-0001/123, with the number of a collection")
        if not s.get("records") or any(not re.fullmatch(r"gbif:\d+", r) for r in s["records"]):
            out.append(f"{w}: the GBIF records are missing")
        if s.get("publication") and not seen.get(s["publication"]):
            out.append(f"{w}: no {s['publication']}")
        if s.get("sensitive") is not False or unguarded({"species": s.get("species", ""), "sensitive": False}):
            out.append(f"{w}: a single specimen is shown with its place, so none of a sensitive species")
        out += [f"{w}: no {k}" for k in ("species", "by", "on") if not s.get(k)]
    return out + [f"{j}: stands twice among the specimens" for j, n in jars.items() if n > 1]


def letters(text: str) -> str:
    """A citation without its punctuation, accents and capitals, to compare two writings of it."""
    return re.sub(r"[^a-z0-9]", "", plain(text))


def attribution_problems(reg: Dict[str, Any], public: bool = True) -> List[str]:
    """What an outside source (Bionomia) says of a person and a specimen. Its word and our review are kept apart, and so are the GBIF record,
    who made the attribution there and the version we read. Nothing may come from a source that is not open yet."""
    out: List[str] = []
    ents, sources = {e["id"] for e in reg["entities"]}, {s["id"]: s for s in reg.get("sources", [])}
    for n, a in enumerate(reg.get("attributions", []), 1):
        w, s = f"attribution {n}", sources.get(a.get("source"))
        if not s:
            out.append(f"{w}: no source {a.get('source')}")
            continue
        if s.get("state") != "open":
            out.append(f"{w}: {s['name']} is {s.get('state')}; nothing is taken from it yet")
        if a.get("entity") not in ents:
            out.append(f"{w}: no {a.get('entity')}")
        if not re.fullmatch(r"gbif:\d+", str(a.get("record", ""))):
            out.append(f"{w}: the GBIF record it began with is missing")
        if a.get("role") not in ("collected", "identified"):
            out.append(f"{w}: role is collected or identified")
        if a.get("says") not in ("them", "not them"):
            out.append(f"{w}: the source says them, or not them")
        out += [f"{w}: no {k}" for k in ("agent", "made_by", "version", "read") if not a.get(k)]
        if not a.get("made_on") and not str(a.get("made_by", "")).startswith("not stated"):
            out.append(f"{w}: no made_on")
        if public and re.search(r"orcid|\d{4}-\d{4}", str(a.get("made_by", ""))):
            out.append(f"{w}: who made it is a private person and is not named in the public repository")
        if a.get("agent") and a["agent"].split(":")[0] not in s.get("agents", []):
            out.append(f"{w}: the agent is known by {' or '.join(s.get('agents', []))}, not by a name")
        if a.get("review") not in REVIEW:
            out.append(f"{w}: review is one of {', '.join(REVIEW)}")
        elif public and a["review"] != "confirmed":
            out.append(f"{w}: only reviewed attributions may stand in the public repository")
        if a.get("review") == "confirmed" and not (a.get("by") and a.get("on")):
            out.append(f"{w}: a review says who made it and when")
    return out


def problems(reg: Dict[str, Any], site: Optional[Dict[Tuple[str, str], Any]] = None, public: bool = True) -> List[str]:
    """Everything wrong with the registry, in words. `public`: these files stand in the public repository, so nothing unreviewed may be in them."""
    out: List[str] = []
    types, links = reg["types"], reg["links"]
    ids = Counter(e["id"] for e in reg["entities"])
    ents, ends = {e["id"]: e for e in reg["entities"]}, things(reg)
    out += [f"{i}: this number is given twice" for i, n in ids.items() if n > 1]
    pages: Dict[Tuple[str, str], str] = {}
    for e in reg["entities"]:
        i = e["id"]
        if not ID.match(i):
            out.append(f"{i}: a number looks like bm-0001")
        if e.get("type") not in types or not types.get(e.get("type"), {}).get("own"):
            out.append(f"{i}: {e.get('type')} is no type of the registry's own")
        if not e.get("name"):
            out.append(f"{i}: no name")
        for m in e.get("members", []):
            if m not in ents:
                out.append(f"{i}: member {m} does not exist")
            elif e["type"] != "group" or ents[m]["type"] != "person":
                out.append(f"{i}: only a group has members, and only people")
        if e.get("merged_into") and (e["merged_into"] not in ents or ents[e["merged_into"]].get("merged_into") or e.get("pages")):
            out.append(f"{i}: merged into {e['merged_into']}, which must exist, be whole and take over the pages")
        for p in e.get("pages", []):
            p = tuple(p)
            if p in pages:
                out.append(f"{i}: the card {p} already belongs to {pages[p]}")
            pages[p] = i
            if site is not None and p not in site:
                out.append(f"{i}: the site has no card {p}")
        for p in e.get("see", []):
            if e.get("pages"):
                out.append(f"{i}: `see` is for one without a card")
            if site is not None and tuple(p) not in site:
                out.append(f"{i}: the site has no card {tuple(p)}")
        for dim, rows in e.get("facets", {}).items():
            if dim not in reg["facets"]:
                out.append(f"{i}: no classification {dim}")
                continue
            terms = {t["id"] for t in reg["facets"][dim].get("terms", [])}
            out += [f"{i}: {dim} has no {r.get('term')}" for r in rows if not reg["facets"][dim].get("open") and r.get("term") not in terms]
            out += [f"{i}: {dim} {r.get('term')} does not say on what it rests" for r in rows if not r.get("basis")]
    if site is not None:
        out += [f"the card {p} is not in the registry: run sync" for p in site if p not in pages]
    for dim, d in reg["facets"].items():
        terms = [t["id"] for t in d.get("terms", [])]
        out += [f"{dim}: {t} stands twice" for t, n in Counter(terms).items() if n > 1]
        out += [f"{dim}: {t['id']} belongs under {t['parent']}, which is missing" for t in d.get("terms", []) if t.get("parent") and t["parent"] not in terms]
    seen: Dict[tuple, str] = {}
    for n in reg["names"]:
        w = f"the name “{n.get('name')}”"
        if n.get("entity") not in ents:
            out.append(f"{w}: no {n.get('entity')}")
        if n.get("identity") not in IDENTITY:
            out.append(f"{w}: identity is one of {', '.join(IDENTITY)}")
        elif public and n["identity"] != "confirmed":
            out.append(f"{w}: only confirmed names may stand in the public repository")
        if n.get("identity") == "confirmed" and not (n.get("by") and n.get("on") and n.get("basis")):
            out.append(f"{w}: a confirmed name says who confirmed it, when and on what basis")
        if any(not re.fullmatch(r"[A-Z]{2}", c) for c in n.get("countries", [])):
            out.append(f"{w}: countries are two capital letters each")
        for place in n.get("museums") or ["*"]:
            k = (plain(n.get("name", "")), place)
            if seen.get(k, n.get("entity")) != n.get("entity") and not n.get("years"):
                out.append(f"{w}: at {place} it is already {seen[k]}; give each its years")
            seen[k] = n.get("entity", "")
    for t, d in links.items():
        out += [f"link {t}: no {k}" for k in ("label", "inverse", "from", "to") if not d.get(k)]
        out += [f"link {t}: {x} is no type" for x in [*d.get("from", []), *d.get("to", [])] if x not in types]
        if len(d.get("roles", [])) != 2 or not d.get("rests_on") or d.get("together") not in TOGETHER:
            out.append(f"link {t}: say the role of each end (`roles`), what it must rest on (`rests_on`) and whether the two were `together` ({', '.join(TOGETHER)})")
        if d.get("symmetric") and (d.get("label") != d.get("inverse") or d.get("from") != d.get("to")):
            out.append(f"link {t}: one that reads alike both ways has one label and the same ends")
    rel_ids = Counter(r.get("id") for r in reg["relations"])
    out += [f"link {i}: this id is given twice" for i, n in rel_ids.items() if n > 1]
    keys: Dict[tuple, str] = {}
    for r in [*reg["relations"], *implied(reg)]:
        w = f"link {r.get('id')}"
        d = links.get(r.get("type"))
        if not d:
            out.append(f"{w}: no link type {r.get('type')}")
            continue
        for end in ("from", "to"):
            kind = end_type(r.get(end, ""), ends, types)
            if not kind:
                out.append(f"{w}: {r.get(end)} is unknown")
            elif kind not in d[end]:
                out.append(f"{w}: {r['type']} does not go {end} a {kind}")
        if r.get("from") == r.get("to"):
            out.append(f"{w}: joins a thing to itself")
        if r.get("context") and not end_type(r["context"], ends, types):
            out.append(f"{w}: the context {r['context']} is unknown")
        if r.get("origin") not in ORIGIN:
            out.append(f"{w}: origin is one of {', '.join(ORIGIN)}")
        if r.get("review") not in REVIEW:
            out.append(f"{w}: review is one of {', '.join(REVIEW)}")
        if r.get("origin") in ("derived", "inferred") and (r.get("rule") not in {x["id"] for x in reg["rules"]} or not r.get("path")):
            out.append(f"{w}: found by a rule, so it names a rule of rules.json and the path it found")
        if r.get("review") == "confirmed" and not (r.get("evidence") and r.get("by") and r.get("on")):
            out.append(f"{w}: a confirmed link has evidence, and who confirmed it and when")
        if r.get("certainty") and r["certainty"] not in CERTAINTY:
            out.append(f"{w}: certainty is one of {', '.join(CERTAINTY)}, or left out")
        if r.get("rule") == "told-in-text" and not r.get("certainty") and not any(e.get("url") for e in r.get("evidence", [])):
            out.append(f"{w}: rests on our own text only: add the source, or say `certainty`")
        out += [f"{w}: evidence {n} {bad}" for n, e in enumerate([*r.get("evidence", []), *r.get("path", [])], 1) for bad in [unguarded(e)] if bad]
        if public and r.get("review") != "confirmed":
            out.append(f"{w}: only confirmed links may stand in the public repository")
        k = link_key({**r, "from": r.get("from", ""), "to": r.get("to", "")}, links)
        if k in keys:
            out.append(f"{w}: the same link as {keys[k]}")
        keys[k] = r.get("id", "")
    return out + water_problems(reg) + record_problems(reg) + attribution_problems(reg, public) + eponym_problems(reg, site) + time_problems(reg, lives(reg, site or {}))


# ---------------------------------------------------------------- names that honor people

def year_in(text: str) -> int:
    return int((re.findall(r"\b(1[789]\d\d|20\d\d)\b", text or "") or [0])[-1])


def eponym_problems(reg: Dict[str, Any], site: Optional[Dict[Tuple[str, str], Any]] = None) -> List[str]:
    """eponyms.json: which name honors whom, the genus or the species part, who made that very name, and what became of it. Nothing may be
    read from today's name instead: Epiplatys berkenkampi Neumann, 1978 is counted as Epiplatys ansorgii (Boulenger, 1911) today, and
    Boulenger honored nobody called Berkenkamp. With `site`, every entry of the lists "named after" must have its row."""
    out: List[str] = []
    ents = {e["id"]: e for e in reg["entities"]}
    seen: Dict[tuple, int] = Counter((r.get("entity"), r.get("name")) for r in reg.get("eponyms", []))
    out += [f"the eponym {n}: stands twice for {i}" for (i, n), c in seen.items() if c > 1]
    for r in reg.get("eponyms", []):
        w, words = f"the eponym {r.get('name')}", str(r.get("name", "")).split()
        if r.get("entity") not in ents:
            out.append(f"{w}: no {r.get('entity')}")
        if r.get("rank") not in RANKS or len(words) != RANKS.index(r["rank"]) + 1:
            out.append(f"{w}: rank is genus for one word, species for two, subspecies for three")
        if not year_in(r.get("by", "")):
            out.append(f"{w}: the author and year of this very name are missing")
        if r.get("certainty") and r["certainty"] not in CERTAINTY:
            out.append(f"{w}: certainty is one of {', '.join(CERTAINTY)}, or left out")
        if r.get("now") and r.get("moved"):
            out.append(f"{w}: either merged into another species (`now`) or moved to another genus (`moved`)")
        if r.get("moved") and plain(r["moved"].split()[-1])[:5] != plain(words[-1])[:5]:
            out.append(f"{w}: {r['moved']} does not carry the person's name: that is `now`, not `moved`")
        for a in r.get("named_by", []):
            if a not in ents:
                out.append(f"{w}: no {a}")
            elif a == r.get("entity"):
                out.append(f"{w}: nobody names a species after themselves")
            elif parts(ents[a]["name"])[1].split()[-1] not in re.sub(r"[^a-z ]", " ", plain(r["by"])).split():
                out.append(f"{w}: {ents[a]['name']} is not among its authors, {r['by']}")
    if site is not None:
        of = {tuple(p): e["id"] for e in reg["entities"] for p in e.get("pages", [])}
        for page, card in site.items():
            for name, *_ in card.get("after", []) if page in of else []:
                if not eponym_of(reg, of[page], name):
                    out.append(f"{card.get('name', page)}: {name} has no row in eponyms.json")
    return out


def eponym_of(reg: Dict[str, Any], entity: str, name: str) -> Optional[Dict[str, Any]]:
    """The row behind one entry of a list "named after", whose name may be a species of the genus that honors the person."""
    return next((r for r in reg.get("eponyms", []) if r["entity"] == entity and name in (r["name"], r.get("seen_in"))), None)


# ---------------------------------------------------------------- what time forbids

def lives(reg: Dict[str, Any], site: Dict[Tuple[str, str], Any]) -> Dict[str, Dict[str, Any]]:
    """The years of each entity: those of its card, else its own."""
    out = {}
    for e in reg["entities"]:
        found = [s for p in e.get("pages", []) for s in [span(site.get(tuple(p), {}).get("years", ""))] if s.get("from")]
        out[e["id"]] = found[0] if found else e.get("years") or {}
    return out


def alive(life: Dict[str, Any], year: int, late: int = 0) -> str:
    """"" if the year fits a life, or what is wrong with it. Only years of a life can say so, not those of known work."""
    if not year or life.get("of") != "life":
        return ""
    about = 10 if life.get("about") else 0
    if life.get("from") and year < life["from"] + GROWN - about:
        return f"{year} is before the age of {GROWN}, born {life['from']}"
    if life.get("to") and year > life["to"] + late + about:
        return f"{year} is after the death in {life['to']}"
    return ""


def time_problems(reg: Dict[str, Any], life: Dict[str, Dict[str, Any]]) -> List[str]:
    """Links that the years forbid. A documented exception (a posthumous paper) is let through with `exception`: {"why", "url"}.
    A link that says two people were together needs lives that overlap as adults; the others need only that each did their part alive."""
    out: List[str] = []
    ents = {e["id"]: e for e in reg["entities"]}
    person = lambda i: ents.get(i, {}).get("type") == "person"  # noqa: E731
    years = {p["id"]: p.get("year", 0) for p in reg.get("publications", [])}
    for r in [*reg["relations"], *implied(reg)]:
        d, a, b = reg["links"].get(r.get("type"), {}), r.get("from"), r.get("to")
        w = f"link {r.get('id')}"
        if r.get("exception"):
            if not r["exception"].get("why") or not r["exception"].get("url"):
                out.append(f"{w}: an exception says why, and has a source")
            continue
        if r["type"] == "wrote":
            out += [f"{w}: {bad}" for bad in [alive(life.get(a, {}), years.get(b, 0), LATE)] if bad]
        la, lb = life.get(a, {}) if person(a) else {}, life.get(b, {}) if person(b) else {}
        if d.get("together") == "yes" and la.get("of") == lb.get("of") == "life":
            if la["from"] + GROWN > lb.get("to", 9999) or lb["from"] + GROWN > la.get("to", 9999):
                out.append(f"{w}: {ents[a]['name']} and {ents[b]['name']} were not adults at the same time")
        roles = d.get("roles", ["", ""])
        for e in r.get("evidence", []):
            named, year = year_in(e.get("author", "")), e.get("year") if isinstance(e.get("year"), int) else 0
            checks = [(a, named, LATE, "as author")] if roles[0] in ("author", "coauthor") else []
            checks += [(i, year, 0, "collecting") for i, role in ((a, roles[0]), (b, roles[1])) if role == "collector" and e.get("kind") != "given"]
            for i, y, late, what in checks:
                bad = alive(life.get(i, {}) if person(i) else {}, y, late)
                if bad:
                    out.append(f"{w}: {ents[i]['name']} {what}: {bad}")
    for r in reg.get("eponyms", []):
        year = year_in(r.get("by", ""))
        if not r.get("exception"):
            out += [f"the eponym {r['name']}: {ents[r['entity']]['name']}: {bad}" for bad in [alive({k: v for k, v in life.get(r.get("entity"), {}).items() if k != "to"}, year)] if bad]
            out += [f"the eponym {r['name']}: {ents[i]['name']} as author: {bad}" for i in r.get("named_by", []) if i in ents for bad in [alive(life.get(i, {}), year, LATE)] if bad]
    return out


def basis(r: Dict[str, Any]) -> str:
    """What a link rests on, in the words of the site: documented by a source, computed from records, or only possible."""
    return "possible" if r.get("certainty") == "possible" else "computed" if r.get("origin") == "derived" else "documented"


# ---------------------------------------------------------------- links

def whole(ref: str, ents: Dict[str, Dict[str, Any]]) -> str:
    """The entity that took over a merged one, so that old numbers go on working."""
    return ents.get(ref, {}).get("merged_into", ref)


def may_show(r: Dict[str, Any], reg: Dict[str, Any]) -> bool:
    """Whether the public may see a link: reviewed as a link, or found by a rule the owner has approved. An unclear name at either end
    (`identity`, where an end was read from a name) holds it back, however sure the link itself is."""
    if r.get("hold") or any(r.get("identity", {}).get(e, "confirmed") != "confirmed" for e in ("from", "to")):
        return False
    rule = next((x for x in reg["rules"] if x["id"] == r.get("rule")), {})
    return bool(r.get("evidence")) and (r.get("review") == "confirmed" or (r.get("review") == "unreviewed" and r.get("origin") == "derived" and rule.get("approved") is True))


def shown(evidence: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The evidence as the public may see it. A sensitive specimen loses its place, number and record, and nothing else: who, when, which
    museum and which species stay, and so does the other evidence of the same link."""
    return [{**{k: v for k, v in e.items() if k not in HIDDEN}, "withheld": True} if e.get("sensitive") else dict(e) for e in evidence]


def both_ways(reg: Dict[str, Any], public: bool = True) -> Dict[str, List[Dict[str, Any]]]:
    """The links of each thing, read from its own side. One row is kept for a link; the way back is made here, never written by hand."""
    ents = things(reg)
    out: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in [*reg["relations"], *implied(reg)]:
        if public and not may_show(r, reg):
            continue
        d, a, b = reg["links"][r["type"]], whole(r["from"], ents), whole(r["to"], ents)
        more = {k: r[k] for k in ("context", "dates", "note", "origin", "rule", "certainty") if r.get(k)}
        more["basis"] = basis(r)
        if r.get("path"):  # its steps may lead through a specimen of a sensitive species
            more["path"] = shown(r["path"]) if public else r["path"]
        proof = shown(r.get("evidence", [])) if public else r.get("evidence", [])
        out[a].append({"id": r["id"], "type": r["type"], "label": d["label"], "other": b, "evidence": proof, **more})
        out[b].append({"id": r["id"], "type": r["type"], "label": d["inverse"], "other": a, "evidence": proof, **more})
    return dict(out)


# ---------------------------------------------------------------- classes

def eras(decades: Iterable[int], facets: Dict[str, Any]) -> List[str]:
    """The eras in which somebody is known to have worked. Several may fit; nobody is put in one by the year of birth."""
    ds = list(decades)
    return [t["id"] for t in facets["era"]["terms"] if any(d + 9 >= t.get("from", 0) and d <= t.get("to", 9999) for d in ds)]


def found_classes(root: Path = ROOT) -> Dict[Tuple[str, str], Dict[str, Any]]:
    """What the site's own data already says of each card: decades of work, groups of animals, countries and museums of the records.
    Counted, not chosen, so it is made anew each time and stands in no file."""
    data = root / "src/frontend/data"
    read = lambda n: json.loads((data / n).read_text(encoding="utf-8"))["people"]  # noqa: E731
    out: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for p in read("collectors.json"):
        rs = p["records"]
        most = lambda k: [v for v, _ in Counter(r[k] for r in rs if r.get(k)).most_common()]  # noqa: E731,B023
        out["collector", p["id"]] = {"decade": sorted({r["y"] // 10 * 10 for r in rs if r.get("y")}), "taxonomy": most("o"), "fieldwork": most("c"), "institution": most("m")}
    for kind in ("ichthyologists", "illustrators"):
        for p in read(f"{kind}.json"):
            out[kind, p["id"]] = {"decade": p.get("decades", []), "taxonomy": [g for g, _ in p.get("by", [])] or p.get("groups", [])}
    return out


ROLE_OF = {"collector": "collector", "ichthyologists": "author", "illustrators": "illustrator"}


def build(reg: Dict[str, Any], site: Dict[Tuple[str, str], Any], found: Dict[Tuple[str, str], Any]) -> Dict[str, Any]:
    """Everything joined, for the steps to come."""
    names: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for n in reg["names"]:
        names[n["entity"]].append({k: v for k, v in n.items() if k != "entity"})
    ents = {e["id"]: e for e in reg["entities"]}
    links = both_ways(reg)
    out = []
    for e in reg["entities"]:
        mine = [tuple(p) for p in e.get("pages", [])]
        own = [site[p] for p in mine]
        facets: Dict[str, List[Any]] = defaultdict(list)
        for p in mine:
            for k, v in found.get(p, {}).items():
                facets[k] += [x for x in v if x not in facets[k]]
            if e["type"] in ("person", "group"):
                facets["role"].append(ROLE_OF[p[0]])
            facets["nationality"] += [c for c in site[p].get("nation", []) if c not in facets["nationality"]]
        facets["era"] = eras(facets.get("decade", []), reg["facets"])
        for dim, rows in e.get("facets", {}).items():
            facets[dim] += [r["term"] for r in rows if r["term"] not in facets[dim]]
        same = {k: next((c[k] for c in [*own, e.get("same", {})] if c.get(k)), None) for k in ("wikidata", "bionomia")}
        years = next((s for s in (span(c.get("years", "")) for c in own) if s), None) or e.get("years")
        if years and years.get("of") and e["type"] != "person":  # a journey or a group has years of work, no life
            years = {**years, "of": "work"}
        out.append({k: v for k, v in {
            "id": e["id"], "type": e["type"], "name": e["name"], "members": e.get("members"), "merged_into": e.get("merged_into"),
            "groups": [g["id"] for g in reg["entities"] if e["id"] in g.get("members", [])],
            "pages": [LISTS[k][1] + i for k, i in mine or e.get("see", [])] or sorted({LISTS[k][1] + i for g in reg["entities"] if e["id"] in g.get("members", []) for k, i in g.get("pages", [])}),
            "years": years,
            "same": {k: v for k, v in same.items() if v} or None, "names": names.get(e["id"]), "facets": {k: v for k, v in facets.items() if v}, "links": links.get(e["id"]),
        }.items() if v})
    assert len(out) == len(ents)
    return {"schema": "basinmap-registry/1", "made": date.today().isoformat(), "entities": out}


# ---------------------------------------------------------------- writing

def write(path: Path, doc: Dict[str, Any], rows: str) -> None:
    """One row a line, so that a change is easy to read in a review."""
    head = {k: v for k, v in doc.items() if k != rows}
    body = ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in doc[rows])
    path.write_text("{\n" + "".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in head.items()) + f' "{rows}": [\n{body}\n ]\n}}\n', encoding="utf-8")


def private_place(path: Path, root: Path = ROOT) -> Path:
    """Unreviewed work is never written into the public repository, not even into a folder that git ignores."""
    path = path.resolve()
    if path == root or root in path.parents:
        raise SystemExit(f"{path} is in the public repository. Unreviewed names and links belong in a private folder outside it.")
    return path


def sync(home: Path = HOME, root: Path = ROOT) -> int:
    """A number for each card that has none. A joint card becomes a group by hand: two people cannot be told apart by a program."""
    doc = json.loads((home / "entities.json").read_text(encoding="utf-8"))
    have = {tuple(p) for e in doc["entities"] for p in e.get("pages", [])}
    top = max([int(e["id"][3:]) for e in doc["entities"]] or [0])
    new = [(p, c) for p, c in cards(root).items() if p not in have]
    for n, (p, c) in enumerate(new, top + 1):
        kind = "expedition" if re.search(r"\bExpedition\b", c["name"]) else "group" if re.search(r" and |^Artists of", c["name"]) else "person"
        doc["entities"].append({"id": f"bm-{n:04d}", "type": kind, "name": c["name"], "pages": [list(p)]})
    write(home / "entities.json", doc, "entities")
    return len(new)


def accept(rows: Iterable[Dict[str, str]], by: str, reg: Dict[str, Any], on: str = "", batches: Iterable[str] = ()) -> List[Dict[str, Any]]:
    """The spellings a person answered "yes" to, or whose batch they accepted without another answer, as rows of names.json.
    A column `only_countries` narrows a name to specimens from there; without it the name holds for every country."""
    have = {(n["entity"], n["name"], tuple(n.get("museums", []))) for n in reg["names"]}
    out = []
    for r in rows:
        museums = [m for m in r.get("museums", "").split() if m]
        answer = r.get("answer", "").strip().casefold() or ("yes" if r.get("batch") in set(batches) else "")
        if answer != "yes" or (r["entity"], r["name"], tuple(museums)) in have:
            continue
        years = [int(y) for y in re.findall(r"\d{4}", r.get("years", ""))]
        out.append({k: v for k, v in {"entity": r["entity"], "name": r["name"], "identity": "confirmed", "museums": museums, "years": [min(years), max(years)] if years else None,
                                      "countries": r.get("only_countries", "").split(), "basis": r["basis"], "by": by, "on": on or date.today().isoformat()}.items() if v})
    return out


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="do", required=True)
    sub.add_parser("check")
    sub.add_parser("sync")
    b = sub.add_parser("build")
    b.add_argument("--out", type=Path, required=True)
    a = sub.add_parser("accept")
    a.add_argument("csv", type=Path)
    a.add_argument("--by", required=True)
    a.add_argument("--batch", action="append", default=[], help="accept every row of this batch that has no answer of its own")
    args = ap.parse_args(argv)
    if args.do == "sync":
        print(f"{sync()} new")
        return 0
    reg, site = load(), cards()
    if args.do == "accept":
        with args.csv.open(encoding="utf-8-sig", newline="") as f:
            new = accept(csv.DictReader(f), args.by, reg, batches=args.batch)
        reg["names"] += new
        wrong = problems(reg, site)
        if not wrong:
            doc = json.loads((HOME / "names.json").read_text(encoding="utf-8"))
            write(HOME / "names.json", {**doc, "names": reg["names"]}, "names")
            print(f"{len(new)} names added")
    else:
        wrong = problems(reg, site)
    print("\n".join(wrong) or f"sound: {len(reg['entities'])} entities, {len(reg['names'])} confirmed names, {len(reg['relations'])} links, {len(reg['links'])} link types")
    if not wrong and args.do == "build":
        args.out.write_text(json.dumps(build(reg, site, found_classes()), ensure_ascii=False, indent=1), encoding="utf-8")
    return 1 if wrong else 0


if __name__ == "__main__":
    raise SystemExit(main())
