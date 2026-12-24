#!/usr/bin/env python3
"""How many kinds of fish are recorded in every basin, over all maps: src/frontend/data/basin-richness.json. The map can
colour basins by it ("Fish species, all maps"), and the bare address opens on it.

    python3 data-pipeline/basin_richness.py --data https://staging-data.basinmap.org --out src/frontend/data/basin-richness.json

Reads two files of each map (species_index.json, species_basins.json). Run it after species_lite.py whenever maps or
releases change. A species on two maps counts once. Left out: crayfishes, mussels and frogs, fishes that live only in the
sea, and species that are mere strays in that part of the world (both from species-lite.json). The basin card decides
species by species, with the records of that basin at hand, so its numbers can differ a little.
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import SKIP, get

NOT_FISH = {"crayfish", "unionida", "dendrobatidae"}
NOT_FISH_FAMILIES = {"Cambaridae", "Astacidae", "Parastacidae", "Dreissenidae", "Corbiculidae", "Cyrenidae", "Unionidae", "Margaritiferidae", "Ampullariidae", "Potamidae", "Varunidae"}


def is_stray(lite: list, region: str) -> bool:
    """[name, countries, "2 4!"]: away in region 2; region 4 has enough of it to be settled there."""
    return len(lite) > 2 and region in str(lite[2]).split()


def richness(maps: list, lite: dict, pfaf: dict) -> tuple[dict, dict]:
    """maps: [{species key: [basin, ...]}]; pfaf: {level 6 basin: Pfafstetter code} -> species per level 6 code and per
    level 3 code. A code of level 3 begins the codes of the level 6 basins inside it."""
    fine: dict = defaultdict(set)
    wide: dict = defaultdict(set)
    for species in maps:
        for key, basins in species.items():
            about = lite.get(key) or []
            if len(about) > 3 and about[3]:  # lives only in the sea
                continue
            for b in map(str, basins):
                code = str(pfaf.get(b, ""))
                if len(code) != 6 or is_stray(about, b[0]):
                    continue
                fine[code].add(key)
                wide[code[:3]].add(key)
    return {c: len(s) for c, s in sorted(fine.items())}, {c: len(s) for c, s in sorted(wide.items())}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    lite = json.loads(a.out.with_name("species-lite.json").read_text(encoding="utf-8"))["species"]
    names = json.loads(a.out.with_name("basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    pfaf = {str(r[0]): r[1] for r in names}
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP | NOT_FISH]

    def one(d):
        root = f"/releases/{d['version']}"
        family = {s["key"]: s.get("family", "") for s in get(a.data, f"{root}/species_index.json")["species"]}
        rows = get(a.data, f"{root}/species_basins.json")["species"]
        return {k: [r[0] for r in v] for k, v in rows.items() if family.get(k, "") not in NOT_FISH_FAMILIES}

    with ThreadPoolExecutor(6) as ex:
        read = list(ex.map(one, maps))
    unnamed = {str(b) for m in read for v in m.values() for b in v} - set(pfaf)
    fine, wide = richness(read, lite, pfaf)
    doc = {"schema": "basinmap-basin-richness/1", "about": "Fish species recorded in each basin over all maps, by Pfafstetter code: level 6 (fine) and level 3 (wide). Made by data-pipeline/basin_richness.py.",
           "maps": [[d["id"], d["version"]] for d in maps], "fine": fine, "wide": wide}
    a.out.write_text(json.dumps(doc, separators=(",", ":")).replace(',"', ',\n"') + "\n", encoding="utf-8")
    print(len(maps), "maps", len(fine), "level 6 basins", len(wide), "level 3", len(unnamed), "basins without a code", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
