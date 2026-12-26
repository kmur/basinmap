#!/usr/bin/env python3
"""Which collectors with a page of ours caught fishes in which river basin: src/frontend/data/basin-collectors.json.

    curl -O https://staging.basinmap.org/api/r2/releases/<version>/basins.pmtiles
    python3 data-pipeline/basin_collectors.py --tiles basins.pmtiles --out src/frontend/data

The "Sampling history" of a river (sampling.ts) names these people. A match is a record on the person's own page
(collectors.json, read by killi_collectors.py) whose coordinates the museum gave and which lie in the level 6 basin.
Left out: photos on iNaturalist, fish kept in an aquarium, records that name the person only as the giver, places we set at a village ourselves,
and species whose places are not given. No other names of collectors or observers are read or kept.
Run it after killi_collectors.py.
"""
from __future__ import annotations

import argparse
import gzip
import json
from pathlib import Path

from pmtiles_writer import decode_mvt_tile, iter_directory_entries, lat_to_tile_y, lon_to_tile_x, parse_pmtiles_header, tile_id_to_zxy

LEFT_OUT = ("a", "d", "v", "x")
NOT_MUSEUMS = ("iNaturalist",)


def rings_of(commands: list) -> list:
    """The rings of a tile's polygon, from its drawing commands."""
    rings: list = []
    x = y = i = 0
    while i < len(commands):
        what, times = commands[i] & 7, commands[i] >> 3
        i += 1
        if what == 7:  # close the ring
            continue
        for _ in range(times):
            x += (commands[i] >> 1) ^ -(commands[i] & 1)
            y += (commands[i + 1] >> 1) ^ -(commands[i + 1] & 1)
            i += 2
            if what == 1:
                rings.append([])
            rings[-1].append((x, y))
    return rings


def inside(rings: list, x: float, y: float) -> bool:
    """Whether the point lies in the polygon: a line from it crosses the rings an odd number of times (holes count too)."""
    odd = False
    for ring in rings:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                odd = not odd
    return odd


def usable(record: dict) -> bool:
    return "xy" in record and record.get("m") not in NOT_MUSEUMS and not any(record.get(k) for k in LEFT_OUT)


def points_in(tiles: Path, points: set) -> dict:
    """(lon, lat) -> HYBAS_ID, for the points that lie in a basin, read from the finest zoom of the basin map."""
    out: dict = {}
    with tiles.open("rb") as f:
        def read(offset: int, length: int) -> bytes:
            f.seek(offset)
            return f.read(length)
        head = parse_pmtiles_header(read(0, 127))
        entries = [(tile_id_to_zxy(t), offset, length) for t, offset, length, _ in iter_directory_entries(read, head)]
        zoom = max(z for (z, _x, _y), _o, _l in entries)
        wanted: dict = {}
        for p in points:
            x, y = lon_to_tile_x(p[0], zoom), lat_to_tile_y(p[1], zoom)
            wanted.setdefault((int(x), int(y)), []).append((p, x % 1, y % 1))
        for (z, x, y), offset, length in entries:
            if z != zoom or (x, y) not in wanted:
                continue
            layer = decode_mvt_tile(gzip.decompress(read(head["tile_data_offset"] + offset, length)))["basins"]
            shapes = [(str(g["properties"]["hybas_id"]), rings_of(g["geometry"])) for g in layer["features"]]
            for p, fx, fy in wanted[(x, y)]:
                hit = next((i for i, rings in shapes if inside(rings, fx * layer["extent"], fy * layer["extent"])), None)
                if hit:
                    out[p] = hit
    return out


def together(people: list, basin_of: dict) -> dict:
    """HYBAS_ID -> [[person, records, first year, last year], ...], most records first; years are 0 where none is given."""
    basins: dict = {}
    for person in people:
        for r in filter(usable, person["records"]):
            basin = basin_of.get(tuple(r["xy"]))
            if basin:
                row = basins.setdefault(basin, {}).setdefault(person["id"], [person["id"], 0, 0, 0])
                row[1] += 1
                if r.get("y"):
                    row[2] = min(row[2] or r["y"], r["y"])
                    row[3] = max(row[3], r["y"])
    return {b: sorted(rows.values(), key=lambda r: (-r[1], r[0])) for b, rows in sorted(basins.items())}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tiles", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    doc = json.loads((a.out / "collectors.json").read_text(encoding="utf-8"))
    points = {tuple(r["xy"]) for p in doc["people"] for r in p["records"] if usable(r)}
    basin_of = points_in(a.tiles, points)
    basins = together(doc["people"], basin_of)
    named = {row[0] for rows in basins.values() for row in rows}
    out = {"schema": "basinmap-basin-collectors/1", "about": "Collectors with a page on /collector, by the level 6 basin their fishes come from: [person, records, first year, last year]. Made by data-pipeline/basin_collectors.py.",
           "read": doc["read"], "people": {p["id"]: p["name"] for p in doc["people"] if p["id"] in named}, "basins": basins}
    (a.out / "basin-collectors.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(points), "places,", len(basin_of), "in a basin,", len(basins), "basins,", len(named), "people")


if __name__ == "__main__":
    main()
