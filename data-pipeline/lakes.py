#!/usr/bin/env python3
"""Lakes for search and for a river page's second line: src/frontend/data/lakes.json.

    python3 data-pipeline/lakes.py --work WORK --out src/frontend/data/lakes.json

HydroBASINS divides a lake among the rivers that enter it, so a lake has no page of its own: each shore opens the
basin it stands in. WORK is the folder of basin_names_inputs.py. Lakes: Natural Earth 1:10m (public domain), those of
60 km2 or more; towns: GeoNames (CC BY 4.0). For each lake: [names, [basin, town, country], ...], up to four basins on
its shore, the one with the largest town within 12 km of the water first; a shore without a town of 500 people is
left out, unless the lake has no other.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely

from basin_names import SKIP_PLACES, fold, latin, load_basins

PARTS = {"Great Lakes"}  # Natural Earth's own word for bays and straits of a larger lake
ALSO = {"Lake Ontario": ["Lake America"],  # the United States' official name since August 2026
        "Lake Geneva": ["Lac Léman", "Léman", "Genfersee"], "Lake Constance": ["Bodensee"], "Lake Malawi": ["Lake Nyasa", "Niassa"]}
LAKE_WORD = re.compile(r"\b(Lake|Lakes|Reservoir|Sea|Lagoon|Bay|Dam|Liman|Loch|Lough|Mar|Pond)\b", re.I)
SHORE = 0.11  # degrees, about 12 km


def title(p: dict) -> str:
    """English, with the word "lake": Natural Earth's English names leave it out ("Victoria")."""
    own, en = p.get("name") or "", p.get("name_en") or ""
    if not en or LAKE_WORD.search(own):
        return own or en
    return en if LAKE_WORD.search(en) or fold(en) == fold(own) or p.get("featurecla") == "Reservoir" else f"Lake {en}"


def square_km(g) -> float:
    return shapely.area(g) * 111.2 ** 2 * float(np.cos(np.radians(shapely.centroid(g).y)))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    lakes: dict = {}
    for f in json.loads((a.work / "dl/ne_10m_lakes.geojson").read_text(encoding="utf-8"))["features"]:
        p = f["properties"]
        name = title(p)
        if not name or not latin(name) or p.get("name_alt") in PARTS and not name.startswith("Lake ") or p.get("featurecla") == "Reservoir" and not p.get("name"):
            continue
        g = shapely.make_valid(shapely.from_geojson(json.dumps(f["geometry"])))
        if square_km(g) < 60:
            continue
        others = [p.get("name"), p.get("name_en"), *str(p.get("name_alt") or "").replace(",", "|").split("|"), *(p.get(f"name_{x}") for x in ("de", "es", "fr", "it", "pt", "sv")), *ALSO.get(name, [])]
        others = [o.strip() for o in others if o and o.strip() and latin(o)]
        lakes[(name, p.get("ne_id"))] = (g, [name, *[o for o in dict.fromkeys(others) if fold(o) != fold(name)]])
    recs, geoms = load_basins(a.work / "x", 6)
    tree = shapely.STRtree(geoms)
    shapely.prepare(geoms)

    keys = list(lakes)
    near = shapely.STRtree(shapely.buffer(np.array([lakes[k][0] for k in keys]), SHORE))
    rows = []
    with open(a.work / "gn.tsv", encoding="utf-8") as fh:
        for line in fh:
            c = line.rstrip("\n").split("\t")
            if len(c) >= 10 and c[6].startswith("PPL") and c[6] not in SKIP_PLACES and int(c[9] or 0) >= 500 and latin(c[1]):
                rows.append((c[1], float(c[5]), float(c[4]), c[7], int(c[9])))
    pts = shapely.points([(r[1], r[2]) for r in rows])
    towns = defaultdict(list)
    for t, k in zip(*near.query(pts, predicate="within")):
        towns[int(k)].append(int(t))
    out = []
    for i, k in enumerate(keys):
        g, names = lakes[k]
        shores: dict = {}
        for t in sorted(towns.get(i, []), key=lambda t: -rows[t][4]):
            for b in tree.query(pts[t], predicate="within"):
                shores.setdefault(int(b), rows[t])
        touching = {int(b) for b in tree.query(shapely.buffer(g, 0.01), predicate="intersects")}
        found = [(int(recs[b]["HYBAS_ID"]), t[0], t[3], t[4]) for b, t in shores.items() if b in touching][:4]
        if not found and touching:  # nobody lives on it: the basin that holds most of the lake
            b = max(touching, key=lambda b: shapely.area(shapely.intersection(geoms[b], g)))
            found = [(int(recs[b]["HYBAS_ID"]), "", "", 0)]
        if found:
            out.append((square_km(g), [names, *[list(f[:3]) for f in found]]))
    out.sort(key=lambda r: -r[0])
    text = json.dumps({"schema": "basinmap-lakes/1", "about": "[names, [basin, town on the shore, country], ...], the largest lake first. Made by data-pipeline/lakes.py from Natural Earth and GeoNames.",
                       "lakes": [r[1] for r in out]}, ensure_ascii=False, separators=(",", ":"))
    a.out.write_text(text + "\n", encoding="utf-8")
    print(len(out), "lakes,", len(text.encode()) // 1024, "KB")


if __name__ == "__main__":
    main()
