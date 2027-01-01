#!/usr/bin/env python3
"""How many kinds of fish are recorded in every basin, over all maps: src/frontend/data/basin-richness.json. The map can
colour basins by it ("Fish species, all maps"), and the bare address opens on it. Beside it, basin-study.json for two more
colourings: how well studied a basin's fishes are, and how many of them live in at most three river basins of the world.

    python3 data-pipeline/basin_richness.py --data <the site's public data address> --out src/frontend/data/basin-richness.json

Reads two files of each map (species_index.json, species_basins.json). Run it after species_lite.py whenever maps or
releases change. A species on two maps counts once, with the larger of its two numbers of records. Left out: crayfishes, mussels and frogs, fishes that live only in the
sea, hybrids, old names (src/frontend/oldnames.ts), and species that are mere strays in that part of the world (both from species-lite.json). The basin card decides
species by species, with the records of that basin at hand, so its numbers can differ a little.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from statistics import median_low

from species_lite import SKIP, get

NOT_FISH = {"crayfish", "unionida", "dendrobatidae", "atyidae", "crocodilians"}
NOT_FISH_FAMILIES = {"Cambaridae", "Astacidae", "Parastacidae", "Atyidae", "Crocodylidae", "Alligatoridae", "Gavialidae", "Dreissenidae", "Corbiculidae", "Cyrenidae", "Unionidae", "Margaritiferidae", "Ampullariidae", "Potamidae", "Varunidae"}


NARROW = 3  # basins of level 6: a species of so few has a small range, or has hardly been looked for
LEAST_RECORDS, LEAST_SPECIES, FAIRLY, WELL = 50, 5, 0.95, 0.99  # as src/frontend/completeness.ts


def studied(counts: list) -> int:
    """1 too few records to tell, 2 little, 3 fairly well, 4 well studied: the sample coverage of Chao and Jost (2012), as
    on the basin card (src/frontend/completeness.ts)."""
    n, f1, f2 = sum(counts), counts.count(1), counts.count(2)
    if n < LEAST_RECORDS or len(counts) < LEAST_SPECIES:
        return 1
    coverage = 1 - (f1 / n) * (((n - 1) * f1) / ((n - 1) * f1 + 2 * f2)) if f1 else 1.0
    return 4 if coverage >= WELL else 3 if coverage >= FAIRLY else 2


def middle(fine: dict, codes) -> dict:
    """{level 3 code: the middle class of its level 6 basins}, those without records as 1. The Congo's records together make
    a long, well covered list, while most of its rivers have hardly been looked at."""
    parts: dict = defaultdict(list)
    for code in codes:
        parts[code[:3]].append(fine.get(code, 1))
    return {c: median_low(p) for c, p in sorted(parts.items()) if any(code.startswith(c) for code in fine)}


def without_far(at: dict) -> dict:
    """A species' basins without the odd one out: one or two records in another part of the river system (level 3) from
    the basin that holds most of its records. A southeastern darter once mapped to the Delaware is no fish of the Delaware."""
    home, most = max(at.items(), key=lambda x: x[1], default=("", 0))
    return {c: n for c, n in at.items() if n > 2 or most < 10 or c[:3] == home[:3]}


def study(records: dict, codes=(), threatened=frozenset()) -> dict:
    """{species: {level 6 code: records}} -> how well studied each basin is, its number of narrow-ranged species, and
    how many of those the Red List calls threatened."""
    out: dict = {"studied": {}, "narrow": {}, "threatened": {}}
    for name, width in (("fine", 6), ("wide", 3)):
        by: dict = defaultdict(lambda: defaultdict(int))
        rare: dict = defaultdict(int)
        worse: dict = defaultdict(int)
        for key, at in records.items():
            for code, n in at.items():
                by[code[:width]][key] += n
            near = without_far(at)
            if len(near) <= NARROW:
                for code in {c[:width] for c in near}:
                    rare[code] += 1
                    worse[code] += key in threatened
        out["studied"][name] = {c: studied(list(s.values())) for c, s in sorted(by.items())}
        out["narrow"][name] = dict(sorted(rare.items()))
        out["threatened"][name] = {c: n for c, n in sorted(worse.items()) if n}
    if codes:
        out["studied"]["wide"] = middle(out["studied"]["fine"], codes)
    return out


def is_stray(lite: list, region: str) -> bool:
    """[name, countries, "2 4!"]: away in region 2; region 4 has enough of it to be settled there."""
    return len(lite) > 2 and region in str(lite[2]).split()


def same_fish(source: str) -> dict:
    """samefish.ts -> {key of the name folded away: key of the name kept}."""
    return {m[1]: m[2] for m in re.finditer(r'^  "(\w+)": \["[^"]+", "(\w+)"', source, re.M)}


def one_name(species: dict, same: dict) -> dict:
    """A map's {species: {basin: records}} with a fish listed under two names as one."""
    out: dict = {}
    for key, basins in species.items():
        to = out.setdefault(same.get(key, key), {})
        for b, n in basins.items():
            to[b] = to.get(b, 0) + n
    return out


def richness(maps: list, lite: dict, pfaf: dict) -> tuple[dict, dict, dict]:
    """maps: [{species key: {basin: records}}]; pfaf: {level 6 basin: Pfafstetter code} -> species per level 6 code and per
    level 3 code, and {species: {level 6 code: records}}. A code of level 3 begins the codes of the level 6 basins inside it."""
    fine: dict = defaultdict(set)
    wide: dict = defaultdict(set)
    records: dict = defaultdict(dict)
    for species in maps:
        for key, basins in species.items():
            about = lite.get(key) or []
            if len(about) > 3 and about[3]:  # lives only in the sea
                continue
            for b, n in basins.items():
                code = str(pfaf.get(b, ""))
                if len(code) != 6 or is_stray(about, b[0]):
                    continue
                fine[code].add(key)
                wide[code[:3]].add(key)
                records[key][code] = max(n, records[key].get(code, 0))
    return {c: len(s) for c, s in sorted(fine.items())}, {c: len(s) for c, s in sorted(wide.items())}, records


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    lite = json.loads(a.out.with_name("species-lite.json").read_text(encoding="utf-8"))["species"]
    names = json.loads(a.out.with_name("basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    pfaf = {str(r[0]): r[1] for r in names}
    old = set(re.findall(r'^  "(\w+)":', a.out.parent.with_name("oldnames.ts").read_text(encoding="utf-8"), re.M))
    same = same_fish(a.out.parent.with_name("samefish.ts").read_text(encoding="utf-8"))
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP | NOT_FISH]

    threatened: set = set()

    def one(d):
        root = f"/releases/{d['version']}"
        index = {s["key"]: s for s in get(a.data, f"{root}/species_index.json")["species"]}
        threatened.update(k for k, s in index.items() if s.get("iucn") in ("CR", "EN", "VU"))
        family = {k: s.get("family", "") for k, s in index.items()}
        rows = get(a.data, f"{root}/species_basins.json")["species"]
        return {k: {str(r[0]): int(r[2] or 0) for r in v} for k, v in rows.items() if family.get(k, "") not in NOT_FISH_FAMILIES and k not in old and "×" not in index.get(k, {}).get("name", "")}

    with ThreadPoolExecutor(6) as ex:
        read = list(ex.map(one, maps))
    unnamed = {str(b) for m in read for v in m.values() for b in v} - set(pfaf)
    fine, wide, records = richness([one_name(m, same) for m in read], lite, pfaf)
    doc = {"schema": "basinmap-basin-richness/1", "about": "Fish species recorded in each basin over all maps, by Pfafstetter code: level 6 (fine) and level 3 (wide). Made by data-pipeline/basin_richness.py.",
           "maps": [[d["id"], d["version"]] for d in maps], "fine": fine, "wide": wide}
    a.out.write_text(json.dumps(doc, separators=(",", ":")).replace(',"', ',\n"') + "\n", encoding="utf-8")
    more = {"schema": "basinmap-basin-study/1", "about": f"By Pfafstetter code, over every fish map. studied: 1 too few records, 2 little, 3 fairly well, 4 well studied (Chao and Jost 2012); wide: the middle of the level 6 basins inside. narrow: species recorded in at most {NARROW} level 6 basins of the world; threatened: those of them that the IUCN Red List has as CR, EN or VU. Made by data-pipeline/basin_richness.py.", **study(records, {str(p) for p in pfaf.values() if len(str(p)) == 6}, threatened)}
    a.out.with_name("basin-study.json").write_text(json.dumps(more, separators=(",", ":")).replace(',"', ',\n"') + "\n", encoding="utf-8")
    print(len(maps), "maps", len(fine), "level 6 basins", len(wide), "level 3", len(unnamed), "basins without a code", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
