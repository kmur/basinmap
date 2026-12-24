#!/usr/bin/env python3
"""The dams on the main course of each level 6 basin's river: src/frontend/data/dams.json. The downstream screening
tool (risk.ts) names those that lie between a species and the basins below it.

    pip install shapely
    python3 data-pipeline/dams.py --data <the site's public data address> --work DIR --out src/frontend/data/dams.json

Reads Global Dam Watch v1.0 (Lehner et al. 2024, CC BY 4.0): 41,145 dams, locks and low weirs, each with its place on the
river and the land that drains to it. Dams it lists as gone, not built or away from the river are left out. Many small
dams and weirs are not in it. The HydroBASINS polygons say which basin a dam is in. Files already in DIR are kept. Run
again only when one of the sources changes.

On the main course: at least 90% of all the land above the basin drains to the dam too. A dam on a side stream that starts
inside the basin has far less, so water from upstream does not pass it. A basin with nothing above it has no such dams
listed: nothing comes down through it.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import urllib.request
import zipfile
from pathlib import Path

import hydrobasins
from species_lite import get

HYDRO = "https://data.hydrosheds.org/file"
GDW = "https://ndownloader.figshare.com/files/47913754"  # GDW_v1_0_shp.zip of figshare.com/articles/dataset/25988293
GONE = {"Removed", "Planned", "Replaced", "Destroyed", "Subsumed", "Under construction"}
SAME = 0.02  # degrees: a dam and its lock, or one dam listed twice
SHARE = 0.9
NEAR = 0.03  # degrees: a dam at the end of a basin can fall just across its border


def fetch(url: str, to: Path) -> Path:
    if not to.exists():
        part = to.with_suffix(".part")
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (basinmap build)"})
        with urllib.request.urlopen(req, timeout=170) as r, open(part, "wb") as fh:
            while block := r.read(1 << 20):
                fh.write(block)
        part.rename(to)
    return to


def dams_of(rows) -> list:
    """Rows of the barrier table that stand in a river today: [name, lon, lat, land above in km2]. Named by dam, else by reservoir."""
    out = []
    for r in rows:
        if r["TIMELINE"].strip() in GONE or r["INSTREAM"].strip() != "Instream" or r["QUALITY"].startswith("5"):
            continue
        name = r["DAM_NAME"].strip() or r["RES_NAME"].strip()
        out.append([name, float(r["LONG_RIV"]), float(r["LAT_RIV"]), float(r["CATCH_SKM"])])
    return out


def once(dams: list) -> list:
    """One entry per place, the named one where there is one. dams: in one basin, the most upstream first."""
    out: list = []
    for d in dams:
        twin = next((o for o in out if abs(o[1] - d[1]) < SAME and abs(o[2] - d[2]) < SAME and (not o[0] or not d[0] or o[0] == d[0])), None)
        if twin is None:
            out.append(d)
        elif d[0] and not twin[0]:
            out[out.index(twin)] = d
    return out


def main_course(dam_area: float, above: float, whole: float) -> bool:
    """Does the water from the basins above pass this dam? above: their land; whole: all land down to the basin's end."""
    return above > 0 and SHARE * above <= dam_area <= 1.1 * whole


def place(dams: list, near, above: dict, whole: dict) -> dict:
    """near(lon, lat) -> basins there, the one around the point first. -> {basin: [dam, ...]}, the most upstream first."""
    out: dict = {}
    for dam in dams:
        for b in near(dam[1], dam[2]):
            if dam[3] > 1.1 * whole.get(b, 0):
                continue  # more land than drains to this basin's end: the next one, just across the border
            if main_course(dam[3], above.get(b, 0), whole[b]):
                out.setdefault(b, []).append(dam)
            break
    return {b: once(sorted(v, key=lambda d: d[3])) for b, v in sorted(out.items())}


def main() -> None:
    from shapely.geometry import Point, shape
    from shapely.strtree import STRtree

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    a.work.mkdir(parents=True, exist_ok=True)
    net = get(a.data, get(a.data, "/releases/manifest.json")["layers"]["network"]["06"]["path"])["basins"]
    whole = {str(r[0]): float(r[3] or 0) for r in net}
    above: dict = {}
    for r in net:
        above[str(r[1])] = above.get(str(r[1]), 0) + float(r[3] or 0)
    with zipfile.ZipFile(fetch(GDW, a.work / "GDW_v1_0_shp.zip")) as z, z.open("GDW_v1_0_shp/GDW_barriers_v1_0.txt") as fh:
        dams = dams_of(csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")))
    ids, shapes = [], []
    for region in hydrobasins.HYDROBASINS_REGIONS:
        name = f"hybas_{region}_lev06_v1c"
        for f in hydrobasins.load_hydrobasins(fetch(f"{HYDRO}/hydrobasins/standard/{name}.zip", a.work / f"{name}.zip")):
            ids.append(str(f["properties"]["hybas_id"]))
            shapes.append(shape(f["geometry"]))
    tree = STRtree(shapes)

    def near(lon: float, lat: float) -> list:
        p = Point(lon, lat)
        return [ids[i] for i in sorted(tree.query(p.buffer(NEAR), predicate="intersects"), key=lambda i: shapes[i].distance(p))]

    found = place(dams, near, above, whole)
    doc = {"schema": "basinmap-dams/1", "about": "Level 6 basin: the dams on its river's main course, upstream first: [name of the dam or its reservoir, longitude, latitude]. Global Dam Watch v1.0 (CC BY 4.0). Made by data-pipeline/dams.py.",
           "basins": {b: [[d[0], round(d[1], 3), round(d[2], 3)] for d in v] for b, v in found.items()}}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace(']],"', ']],\n"') + "\n", encoding="utf-8")
    print(len(dams), "dams in the source,", sum(map(len, found.values())), "on main courses in", len(found), "basins,", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
