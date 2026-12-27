#!/usr/bin/env python3
"""Every name a killifish has carried, for /killi-names: src/frontend/data/killi-names.json.

    python3 data-pipeline/killi_names.py --data <the site's public data address> --out src/frontend/data/killi-names.json

Reads the GBIF Backbone Taxonomy: the accepted species of the African, Asian and South American killifish families and the
lampeyes, and their synonyms. The other egg-laying families, such as those of Fundulus and Cyprinodon, come from the
Catalogue of Life; goodeids and livebearers are left out and only counted (`left`).
A synonym with the same author year and the same last word (with another ending) is the same description under another
genus; the rest are names once given to what is now one species. An authorship without brackets means that the species is
still, or in that synonym was first, in that genus; the brackets are missing in many rows of the Backbone, so they are set
here from the first genus (ICZN article 51.3). The Backbone writes "var." as "andamanicus" in old three-word names, takes
misspellings for names and lacks Aphanius: the Catalogue of Life release COL corrects those and supplies Aphaniidae. It is
not the only source because it files some killifish genera among the moths. Chapters, notes on single names and corrections
are written by hand in killi_names.json. Takes a minute.
"""
from __future__ import annotations

import argparse
import json
import re
from difflib import SequenceMatcher
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any, Dict, List, Sequence, Tuple
from urllib.parse import urlencode

from killi_collectors import BACKBONE, FAMILIES, ask, get

COL = 317069  # Catalogue of Life 26, December 2026, on ChecklistBank
COL_ORDER = "335"  # Cyprinodontiformes there
APHANIIDAE = {"Aphanius", "Aphaniops", "Tellia", "Anatolichthys", "Apricaphanius", "Esmaeilius", "Kosswigichthys", "Paraphanius"}
COL_FAMILIES = {"Nothobranchiidae", "Aplocheilidae", "Procatopodidae", "Rivulidae"}
# read from the Catalogue alone: the other egg-laying families. Goodeids and livebearers are left out (owner, 2026-12-25)
COL_ONLY = {"Cyprinodontidae", "Fundulidae", "Profundulidae", "Valenciidae", "Pantanodontidae", "Fluviphylacidae"}
EGG_LAYERS = {"Oxyzygonectes"}  # of a family of livebearers

TEXT = Path(__file__).with_name("killi_names.json")


def year(author: str) -> int:
    return int((re.findall(r"\b(1[789]\d\d|20\d\d)\b", author or "") or [0])[-1])


def stem(name: str) -> str:
    """gardneri, gularis and gulare: the last word without its ending, which follows the genus."""
    return re.sub(r"(?:orum|arum|us|um|is|er|ra|rum|ii|a|e|i)$", "", name.split()[-1])


def tidy(author: str) -> str:
    return re.sub(r"\s+", " ", author or "").strip(" ()").replace(" ,", ",")


def col_names(get_json: Any) -> List[Dict[str, Any]]:
    """Every species name of the order in the Catalogue of Life: name, by, of (the accepted name's id), id, ok (accepted), slip (a misspelling)."""
    def page(q: Dict[str, Any]) -> Dict[str, Any]:
        for turn in range(4):
            try:
                return get_json(f"https://api.checklistbank.org/dataset/{COL}/nameusage/search?{urlencode({**q, 'limit': 200})}")
            except Exception:  # long answers are cut off now and then
                if turn == 3:
                    raise
        raise AssertionError
    first = page({"TAXON_ID": COL_ORDER})
    asks = [{"TAXON_ID": COL_ORDER, "offset": o} for o in range(200, first["total"], 200)]
    asks += [{"q": g, "content": "SCIENTIFIC_NAME", "type": "PREFIX"} for g in ("Aphaniops", "Tellia")]  # Aphaniidae that stand in Cyprinodontidae there
    with ThreadPoolExecutor(5) as ex:
        found = {x["usage"]["id"]: x for d in [first, *ex.map(page, asks)] for x in d["result"] if any(c["name"] == "Cyprinodontiformes" for c in x["classification"])}
    out = []
    for i, x in found.items():
        u, n = x["usage"], x["usage"]["name"]
        if n["rank"] in ("species", "subspecies", "variety"):
            out.append({"id": i, "name": n["scientificName"], "by": n.get("authorship") or "", "of": (u.get("accepted") or u)["id"], "ok": u["status"] == "accepted", "syn": "synonym" in u["status"], "slip": n.get("nomStatus") == "orthographic variant", "sure": n.get("nomStatus") == "established", "family": next((c["name"] for c in x["classification"] if c["rank"] == "family"), "")})
    return out


def missing(names: List[Dict[str, Any]], col: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The families read from the Catalogue and the newer species of the other families, with their synonyms, written as the Backbone writes names."""
    accepted = {n["canonicalName"] for n in names if n["taxonomicStatus"] == "ACCEPTED"}
    here = {c["of"] for c in col if c["name"] in accepted}
    ids = {c["id"] for c in col if c["ok"] and c["sure"] and len(c["name"].split()) == 2 and (c["name"].split()[0] in APHANIIDAE or (c["family"] in COL_FAMILIES | COL_ONLY and c["id"] not in here) or c["name"].split()[0] in EGG_LAYERS)}
    return [{"key": c["id"], "canonicalName": c["name"], "authorship": c["by"], "rank": "SPECIES" if len(c["name"].split()) == 2 else "SUBSPECIES", "taxonomicStatus": "ACCEPTED" if c["id"] in ids else "SYNONYM", **({} if c["id"] in ids else {"acceptedKey": c["of"]})} for c in col if c["of"] in ids]


def folded(names: List[Dict[str, Any]], col: Sequence[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The names, with a species that the Catalogue counts as another one of the list made a synonym of that one."""
    group: Dict[str, List[str]] = {}
    of: Dict[str, set] = {}
    head = {c["id"]: c["name"] for c in col if c["ok"]}
    for c in col:
        group.setdefault(c["of"], []).append(c["name"])
        of.setdefault(c["name"], set()).add(c["of"])
    key = {n["canonicalName"]: n["key"] for n in names if n["taxonomicStatus"] == "ACCEPTED" and n["rank"] == "SPECIES"}
    into: Dict[Any, Any] = {}
    for name, k in key.items():
        ids = of.get(name, set())
        top = head.get(next(iter(ids))) if len(ids) == 1 else None
        if not top or name == top:
            continue
        to = top if top in key else next((n for n in sorted(group[next(iter(ids))]) if n in key and stem(n) == stem(top) and stem(name) != stem(top)), None)
        if to:
            into[k] = key[to]
    end = lambda k: into.get(k, k)
    by = {c["name"]: c["by"] for c in col if year(c["by"])}
    return [{**n, "taxonomicStatus": "SYNONYM", "acceptedKey": end(n["key"]), "authorship": by.get(n["canonicalName"], n.get("authorship"))} if n["key"] in into
            else {**n, "acceptedKey": end(n["acceptedKey"])} if n.get("acceptedKey") else n for n in names]


def renamed(names: List[Dict[str, Any]], today: Dict[str, str]) -> List[Dict[str, Any]]:
    """Species that the Backbone still has under yesterday's genus (`today` in killi_names.json); the old name stays as a synonym."""
    out = []
    for n in names:
        new = today.get(n["canonicalName"]) if n["taxonomicStatus"] == "ACCEPTED" else None
        out += [{**n, "canonicalName": new}, {**n, "key": f"{n['key']}-old", "taxonomicStatus": "SYNONYM", "acceptedKey": n["key"]}] if new else [n]
    return out


def likely_same(a: str, b: str) -> bool:
    """Two spellings of one name: the last words differ in the ending or in a letter or two."""
    x, y = a.split()[-1], b.split()[-1]
    return stem(a) == stem(b) or SequenceMatcher(None, x, y).ratio() > 0.85


def one_each(others: List[List[str]], slips: set, known: set) -> Tuple[List[List[str]], List[str]]:
    """The names given to a species without the spelling variants, and the variants, which can still be searched for."""
    keep: List[List[str]] = []
    spare = []
    for name, by in sorted(others, key=lambda o: (o[0] in slips, o[0] not in known, year(o[1]), o[0].startswith("Aplocheilus "))):
        twin = next((k for k in keep if year(k[1]) == year(by) and likely_same(k[0], name)), None) or next((k for k in keep if k[0] == name), None)
        if name in slips or twin:
            if not twin or twin[0] != name:
                spare.append(name)
        else:
            keep.append([name, by])
    return sorted(keep), spare


def rows_of(names: List[Dict[str, Any]], text: Dict[str, Any], find: Any, col: Sequence[Dict[str, Any]] = ()) -> List[Dict[str, Any]]:
    """One row for each accepted species: s name, a author, f first name, g every genus, n other spellings, o other names given to it."""
    group: Dict[str, List[Dict[str, Any]]] = {}
    owners: Dict[str, set] = {}
    for c in col:
        group.setdefault(c["of"], []).append(c)
        owners.setdefault(c["name"], set()).add(c["of"])
    slips = {c["name"] for c in col} - {c["name"] for c in col if not c["slip"]}
    here = {i for n in names if n["taxonomicStatus"] == "ACCEPTED" for i in owners.get(n["canonicalName"], ())}
    under: Dict[int, List[Dict[str, Any]]] = {}
    for n in names:
        if n.get("acceptedKey"):
            under.setdefault(n["acceptedKey"], []).append(n)
    bad, years = set(text["not_a_genus"]), genus_years(names, text)
    out = []
    for n in names:
        if n["rank"] != "SPECIES" or n["taxonomicStatus"] != "ACCEPTED" or len(n["canonicalName"].split()) != 2:
            continue
        name, author = n["canonicalName"], str(n.get("authorship") or "").strip()
        ids = owners.get(name, set())
        mine = [c for i in ids for c in group[i]]
        by = [c["by"] for c in mine if c["name"] == name and year(c["by"])]
        if by and year(author) not in map(year, by):
            author = by[0]
        y = year(author)
        if not y:
            continue
        same, others = {name.split()[0]: name}, []
        base = str(n.get("basionym") or "")
        first = name if "(" not in author else ""
        if not first and re.match(r"[A-Z][a-z]+ [a-z-]{3,}", base):
            first = re.match(r"[A-Z][a-z]+(?: [a-z-]{3,}){1,2}", base)[0]
        for s in sorted(under.get(n["key"], []), key=lambda s: s["canonicalName"]):
            by, words = str(s.get("authorship") or ""), s["canonicalName"].split()
            if len(words) < 2:
                continue
            if stem(s["canonicalName"]) == stem(name) and year(by) == y:
                same.setdefault(words[0], " ".join([words[0], words[-1]]))
                if not first and "(" not in by and words[0] not in bad:
                    first = s["canonicalName"]
            elif s["rank"] == "SPECIES" and year(by) and "(" not in by:
                others.append([s["canonicalName"], tidy(by)])
        for c in mine:
            w = c["name"].split()
            if not c["slip"] and "andamanicus" not in w and stem(c["name"]) == stem(name) and year(c["by"]) == y:
                same.setdefault(w[0], f"{w[0]} {w[-1]}")
        plain = sorted({c["name"] for c in mine if not c["slip"] and "(" not in c["by"] and year(c["by"]) == y and stem(c["name"]) == stem(name)
                        and "andamanicus" not in c["name"] and c["name"].split()[0] not in bad and years.get(c["name"].split()[0], 9999) <= y}, key=lambda n: (len(n.split()), n))
        if plain and (not first or years.get(first.split()[0], 9999) > y or "andamanicus" in first or first.endswith(" var")) and name not in plain:
            first = plain[0]
        if name in text.get("also", {}):  # a genus it was printed under that both sources miss (plates in illustrator-plates.json)
            same.setdefault(text["also"][name].split()[0], text["also"][name])
        first = text["first"].get(name, first)
        if first and years.get(first.split()[0], 9999) > y:
            first = ""  # a misspelt genus, or one younger than the fish: the brackets are missing in the source
        if first:
            same.setdefault(first.split()[0], first)
        genera = sorted((g for g in same if g in years and g not in bad), key=lambda g: (g == name.split()[0], g != first.split(" ")[0], years[g]))
        others = [o for o in others if not ids or not owners.get(o[0], set()) & here or owners[o[0]] & ids]  # the Catalogue gives the rest to other species
        others = [o for o in others if o[0] not in text.get("misapplied", ())]  # a name of another fish that this one was taken for
        others, spare = one_each(others, slips, {c["name"] for c in mine})
        spare += [n for n in [*(s["canonicalName"] for s in under.get(n["key"], [])), *(c["name"] for c in mine if c["syn"])] if len(n.split()) == 2 and n not in {o[0] for o in others}]
        k, moved = find(name), first.split(" ")[0] != name.split()[0] if first else "(" in author or years.get(name.split()[0], 0) > y
        out.append({"s": name, "a": f"({tidy(author)})" if moved else tidy(author), "y": y, "f": first, "g": genera, "n": sorted({v for v in [*same.values(), *spare] if v not in (name, first) and " andamanicus " not in v}), "o": others, **({"k": k} if k else {})})
    return sorted(out, key=lambda r: r["s"])


def left_out(col: Sequence[Dict[str, Any]]) -> Dict[str, int]:
    """How many species of the order the page leaves out: the goodeids and the livebearers with their egg-laying kin."""
    heads = [c for c in col if c["ok"] and len(c["name"].split()) == 2 and c["name"].split()[0] not in EGG_LAYERS]
    return {"goodeids": sum(c["family"] == "Goodeidae" for c in heads), "livebearers": sum(c["family"] in ("Poeciliidae", "Anablepidae") for c in heads)}


def genus_years(names: List[Dict[str, Any]], text: Dict[str, Any]) -> Dict[str, int]:
    years = {n["canonicalName"]: year(n.get("authorship") or "") for n in names if n["rank"] == "GENUS"}
    return {g: y for g, y in {**years, **text["genus_year"]}.items() if y}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", required=True, help="the site's public data address")
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    base, text = a.data.rstrip("/"), json.loads(TEXT.read_text("utf-8"))
    layers = get(f"{base}/releases/manifest.json")["layers"]
    index, aliases = (get(base + layers[p]) for p in ("species_index", "taxonomy_aliases"))
    key_of = {s["name"].lower(): str(s["key"]) for s in index["species"]}
    find = lambda n: key_of.get(n.lower()) or str(aliases["aliases"].get(n.lower()) or "")
    search = lambda q: ask("species/search", datasetKey=BACKBONE, highertaxonKey=q[0], rank=q[1], limit=1000, offset=q[2])["results"]
    with ThreadPoolExecutor(6) as ex:
        jobs = [(f, r, o) for f in FAMILIES for r in ("SPECIES", "SUBSPECIES") for o in (0, 1000)] + [(g, r, 0) for g in text["lampeyes"].values() for r in ("SPECIES", "SUBSPECIES")]
        found = {n["key"]: n for part in ex.map(search, jobs) for n in part}
        for part in ex.map(search, [(547, "GENUS", 0)]):
            found.update({n["key"]: n for n in part})
    col = col_names(get)
    names = folded(list(found.values()), col)
    names += missing(names, col)
    names = renamed(names, text["today"])
    years, rows = genus_years(names, text), rows_of(names, text, find, col)
    used = {g for r in rows for g in r["g"]} | {n.split()[0] for r in rows for n in [*r["n"], *(o[0] for o in r["o"])]} & set(years) - set(text["not_a_genus"])
    doc = {"schema": "basinmap-killi-names/1", "read": date.today().isoformat(), "left": left_out(col), "genera": {g: years[g] for g in sorted(used)}, "notes": text["notes"], "chapters": text["chapters"], "species": rows}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(rows), "species;", sum(not r["f"] for r in rows), "without a first name;", sum("k" not in r for r in rows), "not on the site")


if __name__ == "__main__":
    main()
