#!/usr/bin/env python3
r"""The river basins of each USGS HUC-8 (2027-01-02): huc-basins.json.

The published cross-reference (huc.py crosswalk) goes the other way, from a HydroBASINS basin to at most four HUC-8s, and leaves
out those with under 5% of the basin. A small HUC-8 inside a large level 6 basin is then listed nowhere: 454 of 2,456, the Lower
Guadalupe (12100204) among them. Here the level 8 cross-reference, whose basins are about the size of a HUC-8, is added up by the
level 6 basin that holds each of them (the first six digits of its Pfafstetter code).

The two systems were drawn independently: shares are estimates, and no HUC-8 is equal to a basin. A HUC-8 without an entry (bays,
Hawaii, Guam and other islands) has none in HydroBASINS' cross-reference; the site says so.

    python3 huc_basins.py --l08 l08.json --hydrobasins hybas_na_lev08_v1c.zip hybas_ar_lev08_v1c.zip \\
        hybas_na_lev06_v1c.zip hybas_ar_lev06_v1c.zip --out ../src/frontend/data/huc-basins.json
"""
import argparse
import json
import os
import re
import tempfile
import zipfile
from collections import defaultdict


def read_basins(paths, level):
    """[(HYBAS_ID, PFAF_ID, km2)] of one level of HydroBASINS shapefile archives."""
    import pyogrio

    out = []
    for path in paths:
        with zipfile.ZipFile(path) as z, tempfile.TemporaryDirectory() as tmp:
            names = [n for n in z.namelist() if re.search(rf"lev{level:02d}_v1c\.(shp|dbf|shx|prj)$", n)]
            if not names:
                continue
            z.extractall(tmp, names)
            table = next(os.path.join(tmp, n) for n in names if n.endswith(".dbf"))
            df = pyogrio.read_dataframe(table, read_geometry=False, columns=["HYBAS_ID", "PFAF_ID", "SUB_AREA"])
        out += [(str(int(h)), str(int(p)), float(a)) for h, p, a in zip(df.HYBAS_ID, df.PFAF_ID, df.SUB_AREA)]
    return out


def build(l08, small, large):
    """{HUC-8: [[level 6 basin, % of the HUC-8 in it], ...]}, the largest share first, shares under 2% left out."""
    at = {h: (p, a) for h, p, a in small}
    holder = {p: h for h, p, _ in large}
    km2 = defaultdict(lambda: defaultdict(float))
    for hid, rows in l08["basins"].items():
        pfaf, area = at.get(hid, ("", 0.0))
        parent = holder.get(pfaf[:6])
        if not parent:
            continue
        for code, pct in rows:
            km2[code][parent] += area * pct / 100
    out = {}
    for code, parts in sorted(km2.items()):
        total = sum(parts.values())
        rows = [[h, round(100 * a / total)] for h, a in sorted(parts.items(), key=lambda x: (-x[1], x[0]))] if total else []
        out[code] = [r for i, r in enumerate(rows) if r[1] >= 2 or i == 0]
    return {k: v for k, v in out.items() if v}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--l08", required=True)
    ap.add_argument("--hydrobasins", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    with open(a.l08, encoding="utf-8") as f:
        l08 = json.load(f)
    units = build(l08, read_basins(a.hydrobasins, 8), read_basins(a.hydrobasins, 6))
    doc = {"schema": "basinmap-huc-basins/1", "level": 6,
           "about": "Level 6 HydroBASINS basins that each USGS HUC-8 lies in, with the estimated share of the HUC-8 in each (whole percent). "
                    "From the level 8 cross-reference; a HUC-8 is never equal to a basin. Made by data-pipeline/huc_basins.py.",
           "units": units}
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(doc, f, separators=(",", ":"))
    print(len(units), "HUC-8s")


if __name__ == "__main__":
    main()
