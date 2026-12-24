#!/usr/bin/env python3
"""Which maps have records in which level 6 basin: src/frontend/data/basin-maps.json. The river page and the basin card
ask only those maps for their lists, instead of all of them and many "not found" answers.

    python3 data-pipeline/basin_maps.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/basin-maps.json

Most maps keep a file for every basin, also where they have no records. Reads each map's index of those files and its
species list: a map counts where it has a species, or where its file is larger than an empty one (records not named to
species). The first map is always asked: its file carries the basin's climate and land. Every map is listed with its release: after a new release, or for a new
map, the site asks as before until this is run again (riverdata.ts, mapsWith).
"""
from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import SKIP, get

DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def base36(n: int) -> str:
    out = ""
    while n:
        n, r = divmod(n, 36)
        out = DIGITS[r] + out
    return out or "0"


def table(indexes: list) -> dict:
    """[[basin IDs of map 0], [of map 1], ...] -> {basin: map numbers as bits, base 36}; bits in two halves of 26."""
    bits: dict = {}
    for i, ids in enumerate(indexes):
        for b in ids:
            bits[b] = bits.get(b, 0) | (1 << i)
    low = (1 << 26) - 1
    return {b: base36(n & low) + (f".{base36(n >> 26)}" if n >> 26 else "") for b, n in sorted(bits.items())}


ROOM = 120  # bytes: empty files of one basin differ by the length of a map's name; one record adds more than this


def with_records(files: list, named: list) -> list:
    """files: per map {basin: bytes}; named: per map the basins with a species -> per map the basins with records."""
    empty: dict = {}
    for f in files:
        for b, size in f.items():
            empty[b] = min(size, empty.get(b, size))
    return [{b for b, size in f.items() if size > empty[b] + ROOM} | set(n) for f, n in zip(files, named)]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]
    if len(maps) > 52:
        raise SystemExit("more than 52 maps: give the table a third half")
    def one(d):
        root = f"/releases/{d['version']}"
        return ({str(b["hybas_id"]): int(b["bytes"]) for b in get(a.data, f"{root}/basins/index.json")},
                set(get(a.data, f"{root}/basin_species.json")["basins"]),
                str((get(a.data, d["manifest_path"]).get("provenance") or {}).get("gbif_doi") or ""))

    with ThreadPoolExecutor(6) as ex:
        read = list(ex.map(one, maps))
    indexes = with_records([r[0] for r in read], [r[1] for r in read])
    doc = {"schema": "basinmap-basin-maps/1", "about": "maps: [id, release, DOI of its GBIF download]; basins: level 6 basins and the maps with records in each. Made by data-pipeline/basin_maps.py.",
           "maps": [[d["id"], d["version"], r[2]] for d, r in zip(maps, read)], "basins": table(indexes)}
    a.out.write_text(json.dumps(doc, separators=(",", ":")).replace('","', '",\n"') + "\n", encoding="utf-8")
    print(len(doc["basins"]), "basins", a.out.stat().st_size // 1024, "KB; maps per basin", round(sum(map(len, indexes)) / max(1, len(doc["basins"])), 1))


if __name__ == "__main__":
    main()
