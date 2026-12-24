#!/usr/bin/env python3
"""The freshwater ecoregion and the main rock type of every level 6 basin with records: src/frontend/data/basin-classes.json.
These are names with a number, so a species page lists the commonest among its basins instead of a "median" of them.

    python3 data-pipeline/basin_classes.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/basin-classes.json

Reads only basins that the file does not have yet (--all reads every one: 10,000 requests, a tenth of what the site's
free plan serves in a day, so not twice a day). Reads one file of each basin listed in basin-maps.json (run basin_maps.py first): the first map's, else that of a map with
records there (the first map has none for some islands). The values are BasinATLAS's and do not
change with a release; run it again when new maps bring basins that had no records before.
"""
from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import get


def row(basin: dict) -> list:
    """A basin file's "basin" part -> [ecoregion, rock type]; 0 where there is none."""
    def number(key: str) -> int:
        v = basin.get(key)
        return int(v) if isinstance(v, (int, float)) and v > 0 else 0
    return [number("env_ecoregion"), number("env_lithology")]


def versions_for(table: dict, hid: str) -> list:
    """The releases with a file for a basin: the first map's, then those of up to three maps with records there."""
    low, _, high = str(table["basins"][hid]).partition(".")
    bits = int(low or "0", 36) | (int(high or "0", 36) << 26)
    others = [m[1] for i, m in enumerate(table["maps"]) if i and bits >> i & 1]
    return [table["maps"][0][1], *others[:3]]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--all", action="store_true", help="read every basin again")
    a = ap.parse_args()
    table = json.loads(a.out.with_name("basin-maps.json").read_text(encoding="utf-8"))
    had = {} if a.all or not a.out.exists() else json.loads(a.out.read_text(encoding="utf-8"))["basins"]
    ids = [b for b in table["basins"] if b not in had]

    def one(hid: str):
        for version in versions_for(table, hid):
            try:
                return hid, row(get(a.data, f"/releases/{version}/basins/{hid}.json")["basin"])
            except Exception:  # noqa: BLE001 - the next map's file, else left out and counted
                continue
        return hid, None

    with ThreadPoolExecutor(24) as ex:
        read = dict(ex.map(one, ids))
    missing = [h for h, r in read.items() if r is None]
    if len(missing) > max(5, 0.01 * len(table["basins"])):
        raise SystemExit(f"{len(missing)} of {len(ids)} basins could not be read")
    doc = {"schema": "basinmap-basin-classes/1", "about": "basins: level 6 basin: [freshwater ecoregion (FEOW ID), main rock type (GLiM class)], from BasinATLAS v1.0. Made by data-pipeline/basin_classes.py.",
           "basins": {h: r for h, r in sorted({**had, **read}.items()) if r and any(r)}}
    a.out.write_text(json.dumps(doc, separators=(",", ":")).replace('],"', '],\n"') + "\n", encoding="utf-8")
    print(len(doc["basins"]), "basins", len(missing), "missing", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
