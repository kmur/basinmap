#!/usr/bin/env python3
"""Is the public species list (releases/species-maps.json) made from the maps that are live? (2026-12-31)

Reads the list, the catalogue of live maps and every map's own species index, and compares them: each map present with the
version that is live, the number of species with records, and no species missing or extra. With --before, also what an
older copy of the list (the one in the Chrome extension, say) had that the new one lacks. Read-only; standard library only.
Ends with an error when something differs, so a release can stop there.

    python3 scripts/check_species_feed.py                                    # production
    python3 scripts/check_species_feed.py --base https://staging.basinmap.org/api/r2
    python3 scripts/check_species_feed.py --before old/species-maps.json
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Set, Tuple

SCHEMA = "basinmap-species-maps/1"
Live = Tuple[str, str, Set[str]]  # map id, live version, keys of the species with records


def compare(feed: Dict[str, Any], live: List[Live]) -> List[str]:
    """What is wrong with the list, in words; empty when it matches the live maps."""
    out = [] if feed.get("schema") == SCHEMA else [f"schema is {feed.get('schema')!r}, not {SCHEMA}"]
    listed = {m["id"]: m for m in feed.get("maps", [])}
    for i, version, keys in live:
        m = listed.pop(i, None)
        if m is None:
            out.append(f"{i}: live, but not in the list")
        elif m.get("version") != version:
            out.append(f"{i}: the list has {m.get('version')}, live is {version}")
        elif int(m.get("species") or 0) != len(keys):
            out.append(f"{i}: the list says {m.get('species')} species, the map has {len(keys)}")
    out += [f"{i}: in the list, but not live" for i in listed]
    have, want = set(feed.get("species", {})), set().union(*(k for _, _, k in live)) if live else set()
    for words, keys in (("missing from the list", want - have), ("in the list without records on a live map", have - want)):
        if keys:
            out.append(f"{len(keys)} species {words}: {', '.join(sorted(keys)[:10])}")
    return out


def lost(before: Dict[str, Any], feed: Dict[str, Any]) -> List[str]:
    """Species of an older copy that the list no longer has, by name."""
    return sorted(f"{v[0]} ({k})" for k, v in before.get("species", {}).items() if k not in feed.get("species", {}))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="https://data.basinmap.org")
    ap.add_argument("--before", help="an older species-maps.json to compare with")
    a = ap.parse_args()

    def get(path: str) -> Any:
        req = urllib.request.Request(a.base.rstrip("/") + path, headers={"User-Agent": "basinmap-feed-check/1"})
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)

    def one(d: Dict[str, Any]) -> Live:
        m = get(d["manifest_path"])
        rows = get(m["layers"]["species_index"])["species"]
        return d["id"], m["current_version"], {str(r["key"]) for r in rows if int(r.get("occurrence_count") or 0) > 0}

    feed, maps = get("/releases/species-maps.json"), get("/releases/datasets.json")["datasets"]
    with ThreadPoolExecutor(6) as pool:
        wrong = compare(feed, list(pool.map(one, maps)))
    print(f"{len(feed['maps'])} maps, {len(feed['species']):,} species, made {feed.get('generated_at')}")
    if a.before:
        with open(a.before, encoding="utf-8") as f:
            before = json.load(f)
        gone = lost(before, feed)
        print(f"Since the older copy: {len(set(feed['species']) - set(before['species'])):,} species new, {len(gone)} gone{': ' + ', '.join(gone[:20]) if gone else ''}")
    print("\n".join(wrong) if wrong else "The list matches the live maps.")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
