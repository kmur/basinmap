#!/usr/bin/env python3
"""How much of a river's fish records on our maps one collector supplied: src/frontend/data/collector-rivers.json, for /collector.

    curl -O https://data.basinmap.org/releases/<version>/basins.pmtiles
    python3 data-pipeline/collector_rivers.py --tiles basins.pmtiles --data https://data.basinmap.org --out src/frontend/data/collector-rivers.json

Both numbers are of the same set, the fish records on our maps: a collector's record counts only if the museum gave coordinates and the
species has records in that level 6 basin there, and never for more records than the species has there. A jar that two databases list is
one record here and two on the map, and places of sensitive species are not given, so the share is rather too low than too high.
Only shares that say something are kept: at least MANY records and at least PART of the basin's. Run it again after killi_collectors.py.
"""
from __future__ import annotations

import argparse
import gzip
import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List, Tuple

from hydrobasins import point_in_ring
from killi_collectors import get
from pmtiles_writer import decode_mvt_tile, iter_directory_entries, lat_to_tile_y, lon_to_tile_x, parse_pmtiles_header, zxy_to_tile_id
from species_lite import SKIP

MANY, PART, MOST = 20, 0.1, 6
NOT_FISHES = {"unionida", "crayfish", "dendrobatidae", "atyidae", "crocodilians"}
PEOPLE = Path(__file__).parents[1] / "src/frontend/data/collectors.json"


def rings_of(geometry: List[int]) -> List[List[Tuple[int, int]]]:
    """The rings of a polygon in a vector tile, in the tile's own units."""
    rings: List[List[Tuple[int, int]]] = []
    x = y = i = 0
    while i < len(geometry):
        command, times = geometry[i] & 7, geometry[i] >> 3
        i += 1
        if command == 7:
            continue
        for _ in range(times):
            x += (geometry[i] >> 1) ^ -(geometry[i] & 1)
            y += (geometry[i + 1] >> 1) ^ -(geometry[i + 1] & 1)
            i += 2
            if command == 1:
                rings.append([])
            rings[-1].append((x, y))
    return rings


def basins_at(tiles: Path, points: set, zoom: int = 7) -> Dict[tuple, str]:
    """{(lon, lat): level 6 basin}, for the points that lie in one."""
    out: Dict[tuple, str] = {}
    by_tile: Dict[int, list] = {}
    for lon, lat in points:
        x, y = lon_to_tile_x(lon, zoom), lat_to_tile_y(lat, zoom)
        by_tile.setdefault(zxy_to_tile_id(zoom, int(x), int(y)), []).append(((lon, lat), x % 1, y % 1))
    with tiles.open("rb") as f:
        def read(offset: int, length: int) -> bytes:
            f.seek(offset)
            return f.read(length)
        head = parse_pmtiles_header(read(0, 127))
        for tile_id, offset, length, run in iter_directory_entries(read, head):
            for t in range(tile_id, tile_id + run):
                if t not in by_tile:
                    continue
                layer = decode_mvt_tile(gzip.decompress(read(head["tile_data_offset"] + offset, length)))["basins"]
                for feature in layer["features"]:
                    rings = rings_of(feature["geometry"])
                    for point, x, y in by_tile[t]:
                        if point not in out and sum(point_in_ring(x * layer["extent"], y * layer["extent"], r) for r in rings) % 2:
                            out[point] = str(feature["properties"]["hybas_id"])
    return out


def usable(r: Dict[str, Any]) -> bool:
    """Caught by the person in the wild, of a species on our maps, at coordinates that the museum gave."""
    return bool(r.get("xy") and r.get("k")) and not any(k in r for k in ("a", "d", "v", "x"))


def shares(people: List[Dict[str, Any]], basin_of: Dict[tuple, str], on_map: Dict[str, Dict[str, int]]) -> Dict[str, List[list]]:
    """on_map: {basin: {species key: records}} -> {person: [[basin, their records, all fish records of the basin], ...]}, the most records first."""
    out = {}
    for p in people:
        caught = Counter((basin_of.get(tuple(r["xy"])), r["k"]) for r in p["records"] if usable(r))
        theirs: Counter = Counter()
        for (basin, key), n in caught.items():
            if basin:
                theirs[basin] += min(n, on_map.get(basin, {}).get(key, 0))
        rows = [[b, n, sum(on_map[b].values())] for b, n in theirs.most_common() if n >= MANY]
        rows = [r for r in rows if r[1] >= PART * r[2]]
        if rows:
            out[p["id"]] = rows[:MOST]
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--tiles", required=True, type=Path)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    base = a.data.rstrip("/")
    people = json.loads(PEOPLE.read_text("utf-8"))["people"]
    maps = [d for d in get(f"{base}/releases/datasets.json")["datasets"] if d["id"] not in SKIP and d["id"] not in NOT_FISHES]
    on_map: Dict[str, Dict[str, int]] = {}
    with ThreadPoolExecutor(6) as ex:
        for species in ex.map(lambda d: get(f"{base}/releases/{d['version']}/species_basins.json")["species"], maps):
            for key, rows in species.items():
                for row in rows:  # a species on two maps has the same records on both
                    here = on_map.setdefault(str(row[0]), {})
                    here[key] = max(here.get(key, 0), int(row[2]))
    found = shares(people, basins_at(a.tiles, {tuple(r["xy"]) for p in people for r in p["records"] if usable(r)}), on_map)
    a.out.write_text(json.dumps({"schema": "basinmap-collector-rivers/1", "about": "people: [level 6 basin, the collector's fish records there, all fish records there on our maps]. Made by data-pipeline/collector_rivers.py.",
                                 "people": found}, separators=(",", ":")) + "\n", encoding="utf-8")
    for person, rows in found.items():
        print(person, rows)


if __name__ == "__main__":
    main()
