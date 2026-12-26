#!/usr/bin/env python3
"""The figures of the whole site for its opening page: src/frontend/atlasnumbers.ts.

    python3 data-pipeline/atlas_numbers.py --data <the site's public data address> --out src/frontend/atlasnumbers.ts

Reads species-maps.json, datasets.json, one manifest a map, and the site's own species-lite.json and basin-maps.json.
Run it after basin_maps.py and species_lite.py whenever maps or releases change.

A species on several maps counts once, with the largest of its numbers of records: the maps overlap (the invasive watch
list, the ancient fishes), and each has its own GBIF download, so adding them up would count records twice. Records that
are not named to a species, species that live only in the sea, hybrids and old names (src/frontend/oldnames.ts) are left out.
"""
from __future__ import annotations

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from basin_richness import NOT_FISH, NOT_FISH_FAMILIES
from species_lite import SKIP, get

DATA = Path(__file__).resolve().parents[1] / "src" / "frontend" / "data"


def numbers(species_maps: dict, out_of: set, basins_with_records: int, downloads: list) -> dict:
    ids = [m["id"] for m in species_maps["maps"]]
    out = {"species": 0, "fishes": 0, "records": 0}
    for key, row in species_maps["species"].items():
        on = [(ids[i], records) for i, records, *_ in row[1] if ids[i] not in SKIP]
        if not on or key in out_of or "×" in row[0] or " x " in row[0]:
            continue
        family = (row[2] if len(row) > 2 else {}).get("family", "")
        out["species"] += 1
        out["records"] += max(n for _, n in on)
        if family not in NOT_FISH_FAMILIES and any(m not in NOT_FISH for m, _ in on):
            out["fishes"] += 1
    days = sorted(d[:10] for d in downloads if d)
    return {**out, "maps": len([i for i in ids if i not in SKIP]), "basins": basins_with_records,
            "oldest": days[0] if days else "", "newest": days[-1] if days else ""}


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--data", required=True)
    p.add_argument("--out", type=Path, required=True)
    a = p.parse_args()
    base = a.data.rstrip("/")
    maps = [d for d in get(base, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]
    with ThreadPoolExecutor(8) as pool:
        manifests = list(pool.map(lambda d: get(base, d["manifest_path"]), maps))
    lite = json.loads((DATA / "species-lite.json").read_text(encoding="utf-8"))["species"]
    sea = {k for k, v in lite.items() if len(v) > 3 and v[3]}
    old = set(re.findall(r'^  "(\w+)":', (DATA.parent / "oldnames.ts").read_text(encoding="utf-8"), re.M))
    with_records = len(json.loads((DATA / "basin-maps.json").read_text(encoding="utf-8"))["basins"])
    doc = numbers(get(base, "/releases/species-maps.json"), sea | old, with_records, [m["provenance"].get("gbif_download_created", "") for m in manifests])
    a.out.write_text("// Made by data-pipeline/atlas_numbers.py, which says what is counted; run it again after new maps. basins: level 6\n"
                     "// basins with a record; oldest, newest: days of the maps' GBIF downloads.\n"
                     f"export const ATLAS = {json.dumps(doc)};\n", encoding="utf-8")
    print(doc)


if __name__ == "__main__":
    main()
