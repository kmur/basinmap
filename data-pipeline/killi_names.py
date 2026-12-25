#!/usr/bin/env python3
"""Every name a killifish has carried, for /killi-names: src/frontend/data/killi-names.json.

    python3 data-pipeline/killi_names.py --data <the site's public data address> --out src/frontend/data/killi-names.json

Reads the GBIF Backbone Taxonomy: the accepted species of the killifish families and the lampeyes, and their synonyms.
A synonym with the same author year and the same last word (with another ending) is the same description under another
genus; the rest are names once given to what is now one species. An authorship without brackets means that the species is
still, or in that synonym was first, in that genus. The chapters are written by hand in killi_names.json. Takes 20 seconds.
"""
from __future__ import annotations

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any, Dict, List

from killi_collectors import BACKBONE, FAMILIES, ask, get

TEXT = Path(__file__).with_name("killi_names.json")


def year(author: str) -> int:
    return int((re.findall(r"\b(1[789]\d\d|20\d\d)\b", author or "") or [0])[-1])


def stem(name: str) -> str:
    """gardneri, gularis and gulare: the last word without its ending, which follows the genus."""
    return re.sub(r"(?:orum|arum|us|um|is|er|ra|rum|ii|a|e|i)$", "", name.split()[-1])


def tidy(author: str) -> str:
    return re.sub(r"\s+", " ", author or "").strip(" ()").replace(" ,", ",")


def rows_of(names: List[Dict[str, Any]], text: Dict[str, Any], find: Any) -> List[Dict[str, Any]]:
    """One row for each accepted species: s name, a author, first its first genus, g every genus, o other names given to it."""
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
        first = text["first"].get(name, first)
        if first and years.get(first.split()[0], 9999) > y:
            first = ""  # a misspelt genus, or one younger than the fish: the brackets are missing in the source
        if first:
            same.setdefault(first.split()[0], first)
        genera = sorted((g for g in same if g in years and g not in bad), key=lambda g: (g == name.split()[0], g != first.split(" ")[0], years[g]))
        k = find(name)
        out.append({"s": name, "a": tidy(author), "y": y, "f": first, "g": genera, "n": sorted({v for g, v in same.items() if v not in (name, first)}), "o": others, **({"k": k} if k else {})})
    return sorted(out, key=lambda r: r["s"])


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
    names = list(found.values())
    years, rows = genus_years(names, text), rows_of(names, text, find)
    used = {g for r in rows for g in r["g"]}
    doc = {"schema": "basinmap-killi-names/1", "read": date.today().isoformat(), "genera": {g: years[g] for g in sorted(used)}, "chapters": text["chapters"], "species": rows}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(rows), "species;", sum(not r["f"] for r in rows), "without a first name;", sum("k" not in r for r in rows), "not on the site")


if __name__ == "__main__":
    main()
