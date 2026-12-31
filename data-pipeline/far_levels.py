#!/usr/bin/env python3
"""Species known in a great river basin only from records that the map builds flagged: src/frontend/data/far-basins.json.

    python3 data-pipeline/far_levels.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/far-basins.json

far_records.py flags records that lie far from the others of their species, and each level 6 basin's file says how many of a
species' records there are flagged (`far`). Until 2026-12-31 basin_levels.py lost that count when it added the basins up, so
the page of the whole São Francisco called a Colombian frog native that the page of its own small basin called uncertain.
Releases built since then have the count themselves; this file carries it for the older ones. It names a species under a
level 3 basin only when every one of its records there is flagged:
{"maps": {map: release}, "basins": {level 3 basin: {species key: records}}}. Run it after new maps (AGENTS.md).

It reads species_index and species_basins of each map, and then only the basin files that can matter.
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import get

HERE = Path(__file__).resolve().parents[1] / "src" / "frontend" / "data"
SKIP = {"siluriformes-base", "invasive-watch"}  # a test copy; the watch list flags nothing


def beyond(box, at) -> bool:
    """Is a basin's centre outside a species' box? The box leaves flagged records out (far_records.bboxes_without)."""
    if not at or not isinstance(box, list) or len(box) != 4:
        return False
    w, s, e, n = box
    return at[1] < s or at[1] > n or (at[0] < w or at[0] > e if w <= e else e < at[0] < w)


def candidates(flagged: dict, species: list, rows: dict, parent: dict, middle: dict) -> list:
    """[(species key, level 3 basin, [(level 6 basin, records)])] where all records could be flagged: every basin lies outside
    the species' box, or (the build names only the 25 species with most) it has no more records there than flagged ones in all."""
    out = []
    for s in species:
        n = int(flagged.get(s["name"]) or 0)
        by = defaultdict(list)
        for r in rows.get(str(s["key"]), []):
            if str(r[0]) in parent:
                by[parent[str(r[0])]].append((str(r[0]), int(r[2])))
        out += [(str(s["key"]), top, sorted(b, key=lambda x: -x[1])) for top, b in by.items()
                if sum(x[1] for x in b) <= n or all(beyond(s.get("bbox"), middle.get(x[0])) for x in b)]
    return out


def settle(pairs: list, read) -> dict:
    """{level 3 basin: {key: records}} where every record is flagged. `read(basins)`: {basin: {key: (records, flagged)}}.
    One basin of each pair per round, so a pair falls out as soon as one sound record is seen."""
    out: dict = defaultdict(dict)
    todo, turn = pairs, 0
    while todo:
        got = read(sorted({b[turn][0] for _k, _t, b in todo}))
        nxt = []
        for k, top, b in todo:
            records, flagged = got.get(b[turn][0], {}).get(k, (0, 0))
            if not records or flagged < records:
                continue
            if turn + 1 < len(b):
                nxt.append((k, top, b))
            else:
                out[top][k] = sum(x[1] for x in b)
        todo, turn = nxt, turn + 1
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    names = json.loads((HERE / "basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    top = {str(b[1]): str(b[0]) for b in names if len(str(b[1])) == 3}
    parent = {str(b[0]): top[str(b[1])[:3]] for b in names if len(str(b[1])) > 3 and str(b[1])[:3] in top}
    middle = {b: r[1:3] for f in sorted(HERE.glob("basin-env-*.json")) for b, r in json.loads(f.read_text(encoding="utf-8"))["basins"].items()}
    maps, basins, reads = {}, defaultdict(dict), 0
    for d in get(a.data, "/releases/datasets.json")["datasets"]:
        if d["id"] in SKIP:
            continue
        m = get(a.data, d["manifest_path"])
        maps[d["id"]] = version = m["current_version"]
        flagged = dict(m["counts"].get("far_records_species") or [])
        if not m["counts"].get("far_records"):
            continue
        index = get(a.data, m["layers"]["species_index"])
        rows = get(a.data, m["layers"]["species_basins"]["path"])["species"]
        pairs = candidates(flagged, index["species"] if isinstance(index, dict) else index, rows, parent, middle)
        kept: dict = {}

        def one(b: str) -> tuple:
            doc = get(a.data, f"/releases/{version}/basins/{b}.json")
            return b, {str(s["taxonKey"]): (int(s.get("count") or 0), int(s.get("far") or 0)) for s in doc.get("species") or []}

        def read(ids: list) -> dict:
            with ThreadPoolExecutor(12) as pool:
                kept.update(pool.map(one, [b for b in ids if b not in kept]))
            return kept

        for t, found in settle(pairs, read).items():
            basins[t].update(found)
        reads += len(kept)
        print(d["id"], len(pairs), "pairs", len(kept), "files", flush=True)
    doc = {"schema": "basinmap-far-basins/1", "about": "Species whose records in a level 3 basin were all flagged as far from the others of their kind. Made by data-pipeline/far_levels.py.",
           "maps": maps, "basins": {t: dict(sorted(v.items())) for t, v in sorted(basins.items())}}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(sum(map(len, basins.values())), "species in", len(basins), "basins;", reads, "files read")


if __name__ == "__main__":
    main()
