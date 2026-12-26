#!/usr/bin/env python3
"""The environment of every level 6 basin, one file for each HydroBASINS region: src/frontend/data/basin-env-6.json.

A map's profiles.json holds one set of ranges for each species, over every basin with a record, strays included. With the
values of the basins themselves the browser can work the ranges out for a chosen set of basins (profile.ts, profilesets.ts).

    # two files of any map, 60 MB and 1 MB, two requests:
    curl -O https://staging.basinmap.org/api/r2/releases/<version>/basins.pmtiles -O https://staging.basinmap.org/api/r2/releases/<version>/network_l06.json
    python3 data-pipeline/basin_env.py --tiles basins.pmtiles --network network_l06.json --out src/frontend/data

The values are BasinATLAS v1.0 (Linke and others 2019, CC BY 4.0) as the map's own basin tiles carry them, so they agree with
profiles.json. They do not change with a release: run it again only when the shared base changes.
"""
from __future__ import annotations

import argparse
import gzip
import json
from pathlib import Path

from hydroatlas import TILE_DERIVED, TILE_SCALARS
from pmtiles_writer import decode_mvt_tile, iter_directory_entries, parse_pmtiles_header, tile_id_to_zxy

SCHEMA = "basinmap-basin-env/1"
KEYS = [*TILE_SCALARS, *TILE_DERIVED]
MONTHS = [f"{p}{m:02d}" for p in ("t", "p") for m in range(1, 13)]


def basins_of(tiles: Path, want: int = 0) -> dict:
    """HYBAS_ID -> properties, from the coarsest zoom levels that together hold every basin."""
    out: dict = {}
    with tiles.open("rb") as f:
        def read(offset: int, length: int) -> bytes:
            f.seek(offset)
            return f.read(length)
        head = parse_pmtiles_header(read(0, 127))
        by_zoom: dict = {}
        for tile_id, offset, length, _ in iter_directory_entries(read, head):
            by_zoom.setdefault(tile_id_to_zxy(tile_id)[0], []).append((offset, length))
        for zoom in sorted(by_zoom):
            before = len(out)
            for offset, length in by_zoom[zoom]:
                for feature in decode_mvt_tile(gzip.decompress(read(head["tile_data_offset"] + offset, length)))["basins"]["features"]:
                    p = feature["properties"]
                    out.setdefault(str(p["hybas_id"]), p)
            if (want and len(out) >= want) or (zoom >= 5 and len(out) == before):
                break
    return out


def _short(v):
    return None if v is None else int(v) if float(v).is_integer() else round(float(v), 2)


def row(p: dict, centre: tuple = (None, None)) -> list:
    """[Pfafstetter code, longitude and latitude of the centre, the KEYS, then 12 monthly temperatures and 12 monthly rainfall totals]; None where there is none."""
    return [str(p.get("pfaf_id") or ""), *centre, *(_short(p.get(f"env_{k}")) for k in KEYS), *(_short(p.get(f"env_{m}")) for m in MONTHS)]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tiles", required=True, type=Path)
    ap.add_argument("--network", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--basins", type=int, default=16399, help="stop reading once this many basins are found")
    a = ap.parse_args()
    net = json.loads(a.network.read_text(encoding="utf-8"))
    at = [net["columns"].index(c) for c in ("hybas_id", "lon", "lat")]
    centres = {str(b[at[0]]): (round(b[at[1]], 1), round(b[at[2]], 1)) for b in net["basins"]}
    regions: dict = {}
    for hid, p in basins_of(a.tiles, a.basins).items():
        regions.setdefault(hid[0], {})[hid] = row(p, centres.get(hid, (None, None)))
    for region, rows in sorted(regions.items()):
        doc = {"schema": SCHEMA, "about": "BasinATLAS v1.0 (CC BY 4.0) by level 6 basin. Made by data-pipeline/basin_env.py.",
               "columns": ["pfaf_id", "lon", "lat", *KEYS, *MONTHS], "basins": dict(sorted(rows.items()))}
        path = a.out / f"basin-env-{region}.json"
        path.write_text(json.dumps(doc, separators=(",", ":")).replace('],"', '],\n"') + "\n", encoding="utf-8")
        print(path.name, len(rows), "basins", path.stat().st_size // 1024, "KB,", len(gzip.compress(path.read_bytes())) // 1024, "KB packed")


if __name__ == "__main__":
    main()
