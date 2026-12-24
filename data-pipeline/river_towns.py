#!/usr/bin/env python3
"""The river basin of every larger town: src/frontend/data/river-towns.json. People know their town better than the
river it stands on; the search on the opening page and the river page uses this.

    python3 data-pipeline/river_towns.py WORK --out src/frontend/data/river-towns.json

WORK is the folder made by basin_names_inputs.py: gn.tsv (GeoNames, CC BY 4.0) and x/ (HydroBASINS level 6). A town of
TOWN people or more is listed; other names in Latin letters (Cologne for Köln) for those of CITY or more.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import shapely

import basin_names

TOWN = 100_000
CITY = 300_000
SHORE = 0.15  # degrees: a harbour town whose point falls just off its basin


def other_names(name: str, listed: str) -> list:
    """Names in Latin letters that search would not already find by the main one."""
    out, seen = [], {basin_names.fold(name)}
    for n in listed.split(","):
        n = n.strip()
        f = basin_names.fold(n)
        if 3 < len(n) <= 24 and n[0].isupper() and not n.isupper() and f not in seen and all(ord(c) < 0x250 for c in n):
            seen.add(f)
            out.append(n)
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("work", type=Path)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    towns = []
    with open(a.work / "gn.tsv", encoding="utf-8") as fh:
        for line in fh:
            c = line.rstrip("\n").split("\t")
            if len(c) >= 10 and c[6].startswith("PPL") and c[6] not in ("PPLX", "PPLH", "PPLQ", "PPLW") and int(c[9] or 0) >= TOWN:
                towns.append((c[1], c[3], float(c[4]), float(c[5]), c[7], int(c[9])))
    recs, geoms = basin_names.load_basins(a.work / "x", 6)
    tree = shapely.STRtree(geoms)
    points = shapely.points([(t[3], t[2]) for t in towns])
    basin = np.full(len(towns), -1)
    near = tree.query_nearest(points, max_distance=SHORE, all_matches=False)
    basin[near[0]] = near[1]
    rows = []
    for t, b in zip(towns, basin):
        if b >= 0:
            rows.append([t[0], "|".join(other_names(t[0], t[1])) if t[5] >= CITY else "", t[4], int(recs[b]["HYBAS_ID"]), round(t[5] / 1000)])
    rows.sort(key=lambda r: -r[4])
    doc = {"schema": "basinmap-river-towns/1", "about": "[town, other names, country, level 6 basin, thousand people]. GeoNames (CC BY 4.0). Made by data-pipeline/river_towns.py.", "towns": rows}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[") + "\n", encoding="utf-8")
    print(len(rows), "of", len(towns), "towns", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
