#!/usr/bin/env python3
"""Everyday names that the Catalogue of Life may give to the wrong fish: a list to look through, never a correction.

    python3 data-pipeline/crossed_names.py NAMES.json FISHBASE_DIR

NAMES.json: {scientific name: [everyday names]}, from the maps' species_index.json. FISHBASE_DIR holds species.parquet and
comnames.parquet (cboettig/fishbase on huggingface.co, v25.04). A name is printed when it is FishBase's main English name of another
species and FishBase does not know it for this one in any language. Group words ("tetra") and names that two fishes share in the trade
come up too, so each line was read by a person; those that plainly name another animal stand in MISPLACED (species_lite.py) and
MISPLACED_NAMES (usualnames.ts). Needs pyarrow.
"""
import json
import re
import sys
from collections import defaultdict

import pyarrow.parquet as pq


def fold(s: str) -> str:
    return re.sub(r"[^a-z]+", "", s.lower().replace("sunfish", "").replace("fish", ""))


def crossed(names: dict, species: list, common: list) -> list:
    by_name = {f"{r['Genus']} {r['Species']}": r for r in species}
    by_epithet, main, known = defaultdict(list), defaultdict(list), defaultdict(set)
    for r in species:
        by_epithet[r["Species"] or ""].append(r)
        if r["FBname"]:
            main[fold(r["FBname"])].append(r)
            known[r["SpecCode"]].add(fold(r["FBname"]))
    for r in common:
        if r["ComName"]:
            known[r["SpecCode"]].add(fold(r["ComName"]))
    out = []
    for name, listed in names.items():
        same = by_epithet.get(name.split(" ")[-1], [])  # moved to another genus since
        r = by_name.get(name) or (same[0] if len(same) == 1 else None)
        for n in listed if r else ():
            k = fold(n)
            others = [x for x in main.get(k, ()) if x["SpecCode"] != r["SpecCode"]]
            if len(k) > 3 and k not in known[r["SpecCode"]] and others:
                out.append((name, n, r["FBname"] or "", [f"{x['Genus']} {x['Species']}" for x in others[:3]], all(x["FamCode"] != r["FamCode"] for x in others)))
    return sorted(out, key=lambda o: (not o[4], o[0]))


if __name__ == "__main__":
    read = lambda t, c: pq.read_table(f"{sys.argv[2]}/{t}.parquet", columns=c).to_pylist()
    for name, n, fb, whose, far in crossed(json.load(open(sys.argv[1], encoding="utf-8")), read("species", ["SpecCode", "Genus", "Species", "FBname", "FamCode"]), read("comnames", ["ComName", "SpecCode"])):
        print("other family" if far else "", name, n, fb, ", ".join(whose), sep="\t")
