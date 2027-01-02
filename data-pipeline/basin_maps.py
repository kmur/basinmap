#!/usr/bin/env python3
"""Which maps have records in which level 6 basin: src/frontend/data/basin-maps.json. The river page and the basin card
ask only those maps for their lists, instead of all of them and many "not found" answers.

    python3 data-pipeline/basin_maps.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/basin-maps.json

Also writes map-views.json beside it: where to open each map whose few far-off records (a jar in a museum, a slip of a
coordinate) would otherwise open it on an ocean. Maps that open well without it are left out.

Most maps keep a file for every basin, also where they have no records. Reads each map's index of those files and its
species list: a map counts where it has a species, or where its file is larger than an empty one (records not named to
species). The first map is always asked: its file carries the basin's climate and land. Every map is listed with its release: after a new release, or for a new
map, the site asks as before until this is run again (riverdata.ts, mapsWith).
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import SKIP, clusters, get

DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def base36(n: int) -> str:
    out = ""
    while n:
        n, r = divmod(n, 36)
        out = DIGITS[r] + out
    return out or "0"


PART = 26  # maps to a number: the browser's bit operations end at 32


def packed(n: int) -> str:
    """Map numbers as bits, the lowest 26 first, in base 36 with a dot between: "2.4" is map 1 and map 28."""
    out = [base36(n & ((1 << PART) - 1))]
    while n := n >> PART:
        out.append(base36(n & ((1 << PART) - 1)))
    return ".".join(out)


def unpacked(text: str) -> int:
    return sum(int(part or "0", 36) << (PART * i) for i, part in enumerate(text.split(".")))


def table(indexes: list) -> dict:
    """[[basin IDs of map 0], [of map 1], ...] -> {basin: its maps, as packed() writes them}."""
    bits: dict = {}
    for i, ids in enumerate(indexes):
        for b in ids:
            bits[b] = bits.get(b, 0) | (1 << i)
    return {b: packed(n) for b, n in sorted(bits.items())}


def whole_rivers(bits: dict, pfaf: dict, wide: dict) -> dict:
    """{level 3 basin: maps with records in it} from the level 6 table; pfaf and wide: {basin: Pfafstetter code} of levels
    6 and 3. A code of level 3 begins the codes of the level 6 basins inside it."""
    by_code: dict = {}
    for b, text in bits.items():
        code = str(pfaf.get(b, ""))[:3]
        if len(code) == 3:
            by_code[code] = by_code.get(code, 0) | unpacked(text)
    return {b: packed(n) for b, code in sorted(wide.items()) if (n := by_code.get(str(code)))}


DENSE = 10_000  # files: a map with more keeps one for every basin of the world, also where it has no records


def with_any_record(files: dict, empty: dict, named: set, read) -> set:
    """2027-01-02: {basin: bytes} of one map -> its basins with at least one record, named to species or not. A map without
    files for empty basins has a record in each; else the files that are larger than most of this map's empty ones are
    opened (read: basin -> its records)."""
    if len(files) < DENSE:
        return set(files)
    over = {b: size - empty[b] for b, size in files.items()}
    usual = Counter(over.values()).most_common(1)[0][0]
    far = {b for b, n in over.items() if n > usual + ROOM}
    unsure = [b for b, n in over.items() if b not in named and b not in far and n > usual + 4]
    with ThreadPoolExecutor(12) as ex:
        return set(named) | far | {b for b, n in zip(unsure, ex.map(read, unsure)) if n}


ROOM = 120  # bytes: empty files of one basin differ by the length of a map's name; one record adds more than this


def with_records(files: list, named: list, read=None) -> list:
    """What with_any_record() needs of all maps together. files: per map {basin: bytes}; named: per map the basins with a species -> per map the basins with records."""
    empty: dict = {}
    for f in files:
        for b, size in f.items():
            empty[b] = min(size, empty.get(b, size))
    return [with_any_record(f, empty, set(n), (lambda b, i=i: read(i, b)) if read else (lambda b: 0)) for i, (f, n) in enumerate(zip(files, named))]


def narrow_view(records: dict, middle: dict) -> list | None:
    """For a phone: a map that goes around the world cannot fit it, and opened on the empty south. The part of the world
    with most records, when the whole is more than 200 degrees wide."""
    places = {b: middle[b] for b in records if b in middle}
    if not places or max(p[0] for p in places.values()) - min(p[0] for p in places.values()) <= 200:
        return None
    # parts of the world by the first digit of the HydroBASINS ID (clusters join across the Bering Strait)
    parts: dict = {}
    for b in places:
        parts.setdefault(b[0], []).append(b)
    ids = max(parts.values(), key=lambda c: sum(records[b] for b in c))
    lon, lat = [places[b][0] for b in ids], [places[b][1] for b in ids]
    if max(lon) - min(lon) > 200:
        return None
    return [round(v, 1) for v in (min(lon) - 2, max(-85, min(lat) - 2), max(lon) + 2, min(85, max(lat) + 2))]


def home_view(records: dict, middle: dict) -> list | None:
    """{basin: records}, {basin: (lon, lat)} -> [west, south, east, north] around the places that hold at least 2% of
    the records or 3% of the basins (at least five); None when that leaves nothing out, or nearly the same view."""
    places = {b: middle[b] for b in records if b in middle}
    if not places:
        return None
    total = sum(records[b] for b in places)
    home = [b for c in clusters(places) if sum(records[b] for b in c) >= 0.02 * total or len(c) >= max(5, 0.03 * len(places)) for b in c]

    def box(ids):
        lon, lat = [places[b][0] for b in ids], [places[b][1] for b in ids]
        return [max(-180, min(lon) - 2), max(-85, min(lat) - 2), min(180, max(lon) + 2), min(85, max(lat) + 2)]

    whole, view = box(places), box(home or places)
    if (view[2] - view[0]) * (view[3] - view[1]) > 0.8 * (whole[2] - whole[0]) * (whole[3] - whole[1]):
        return None
    return [round(v, 1) for v in view]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]
    def one(d):
        root = f"/releases/{d['version']}"
        return ({str(b["hybas_id"]): int(b["bytes"]) for b in get(a.data, f"{root}/basins/index.json")},
                set(get(a.data, f"{root}/basin_species.json")["basins"]),
                str((get(a.data, d["manifest_path"]).get("provenance") or {}).get("gbif_doi") or ""))

    def records(d):
        count: dict = {}
        for rows in get(a.data, f"/releases/{d['version']}/species_basins.json")["species"].values():
            for row in rows:
                count[str(row[0])] = count.get(str(row[0]), 0) + int(row[2])
        return count

    with ThreadPoolExecutor(6) as ex:
        read = list(ex.map(one, maps))
        counts = list(ex.map(records, maps))
    net = get(a.data, get(a.data, "/releases/manifest.json")["layers"]["network"]["06"]["path"])
    middle = {str(r[0]): (r[6], r[7]) for r in net["basins"]}
    views = {}
    for d, c in zip(maps, counts):
        home, narrow = home_view(c, middle), narrow_view(c, middle)
        if home or narrow:
            views[d["id"]] = [d["version"], home, *([narrow] if narrow else [])]
    print("views", {k: v[1] for k, v in views.items()})
    indexes = with_records([r[0] for r in read], [r[1] for r in read],
                           lambda i, b: int(get(a.data, f"/releases/{maps[i]['version']}/basins/{b}.json")["basin"].get("occurrence_count") or 0))
    basins = {d["id"]: [d["version"], len(n), len(c)] for d, n, c in zip(maps, indexes, counts)}
    a.out.with_name("map-views.json").write_text(json.dumps({"schema": "basinmap-map-views/1", "about": "maps: map: [release, [west, south, east, north] where the map opens or null, the same for a phone]. basins: map: [release, level 6 basins with at least one record, basins with a record named to species]. Made by data-pipeline/basin_maps.py.", "maps": views, "basins": basins}, indent=0) + "\n", encoding="utf-8")
    doc = {"schema": "basinmap-basin-maps/1", "about": "maps: [id, release, DOI of its GBIF download]; basins: level 6 basins and the maps with records in each; whole: the same for level 3. Made by data-pipeline/basin_maps.py.",
           "maps": [[d["id"], d["version"], r[2]] for d, r in zip(maps, read)], "basins": table(indexes)}
    named = json.loads(a.out.with_name("basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    pfaf = {str(r[0]): str(r[1]) for r in named}
    doc["whole"] = whole_rivers(doc["basins"], {b: c for b, c in pfaf.items() if b[1:3] == "06"}, {b: c for b, c in pfaf.items() if b[1:3] == "03"})
    a.out.write_text(json.dumps(doc, separators=(",", ":")).replace('","', '",\n"') + "\n", encoding="utf-8")
    print(len(doc["basins"]), "basins", a.out.stat().st_size // 1024, "KB; maps per basin", round(sum(map(len, indexes)) / max(1, len(doc["basins"])), 1))


if __name__ == "__main__":
    main()
