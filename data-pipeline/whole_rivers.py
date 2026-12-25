#!/usr/bin/env python3
"""Whole rivers as one list: src/frontend/data/whole-rivers.json and whole-river-<basin>.json.

    python3 data-pipeline/whole_rivers.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data

A river's page reads each basin's list from each map. For a river of up to NEAR basins the browser does that itself;
the rivers in GREAT are read here once and kept as one list per map, in the same form as a basin's own file
(riverlife.ts, mergeLife, adds up the same way). whole-rivers.json names every river that has such a page, for search:
[name, lowest basin, basins, 1 if there is a file, context]. Run it after basin_names.py and after every new map
(with basin_maps.py); each file says which releases it was made from.
"""
from __future__ import annotations

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import get

NEAR = 12  # river.ts, WHOLE_MAX
GREAT = {"7060612640": "Ohio", "7060016260": "Fraser", "7060587960": "Sacramento", "7060569640": "Missouri",
         "2060023010": "Rhine", "7060041400": "Potomac", "7060610850": "Tennessee"}  # the last three: small, but often opened
WAY = ("Lower ", "Middle ", "Upper ")


def upstream(net: list, basin: str) -> list:
    """The basin and all that drain to it, the largest first (river.ts, upstreamOf)."""
    into: dict = {}
    for r in net:
        into.setdefault(str(r[1]), []).append(r)
    out, todo = [], list(into.get(basin, []))
    while todo:
        out += todo
        todo = [x for r in todo for x in into.get(str(r[0]), [])]
    return [basin] + [str(r[0]) for r in sorted(out, key=lambda r: -float(r[3]))]


def river_of(name: str) -> str:
    """'Ohio at Paducah' and 'Lower Ohio' are the Ohio; '' for a tributary or a place."""
    for w in WAY:
        name = name[len(w):] if name.startswith(w) else name
    if name.startswith(("Tributary ", "River ", "Coast ", "Inland ")):
        return ""
    for w in (" at ", " near ", " above ", " below ", " between ", ", part ", " ("):
        name = name.split(w)[0]
    name = re.sub(r",? \d+ km .*$", "", name)
    return "" if " and " in name or "," in name or name.endswith(" basin") or " Dam" in name or "Reservoir" in name else name


def merge(docs: list) -> dict:
    """One map's files for several basins -> one entry. The first is the lowest basin's (or the largest that has one)."""
    docs = [d for d in docs if d]
    species: dict = {}
    out = {"basin": {k: docs[0]["basin"].get(k) for k in ("hybas_id", "pfaf_id")}, "bbox": docs[0].get("bbox"), "provenance": {"gbif_doi": (docs[0].get("provenance") or {}).get("gbif_doi", "")}}
    out["basin"]["occurrence_count"] = sum(int(d["basin"].get("occurrence_count") or 0) for d in docs)
    for part in ("temporal_histogram", "basis_of_record", "countries"):
        total: dict = {}
        for d in docs:
            for k, n in (d.get(part) or {}).items():
                total[k] = total.get(k, 0) + int(n)
        out[part] = dict(sorted(total.items()))
    sets: dict = {}
    for d in docs:
        for s in d.get("datasets") or []:
            had = sets.setdefault(s["datasetKey"], {**s, "count": 0})
            had["count"] += int(s.get("count") or 0)
        for s in d.get("species") or []:
            had = species.get(s["taxonKey"])
            if not had:
                species[s["taxonKey"]] = {**s, **({"est": dict(s["est"])} if s.get("est") else {})}
                continue
            had["count"] = int(had.get("count") or 0) + int(s.get("count") or 0)
            if s.get("far"):
                had["far"] = int(had.get("far") or 0) + int(s["far"])
            years = [int(x["firstYear"]) for x in (had, s) if x.get("firstYear")]
            had["firstYear"] = min(years) if years else None
            years = [int(x["lastYear"]) for x in (had, s) if x.get("lastYear")]
            had["lastYear"] = max(years) if years else None
            for k, n in (s.get("est") or {}).items():
                had.setdefault("est", {})
                had["est"][k] = int(had["est"].get(k) or 0) + int(n)
    out["datasets"] = sorted(sets.values(), key=lambda s: -s["count"])
    out["species"] = sorted(species.values(), key=lambda s: (-int(s.get("count") or 0), s["scientificName"]))
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--only", nargs="*", help="basins of GREAT to read again; the others' files stay as they are")
    a = ap.parse_args()
    here = Path(__file__).resolve().parents[1] / "src" / "frontend" / "data"
    maps = json.loads((here / "basin-maps.json").read_text(encoding="utf-8"))
    names = json.loads((here / "basin-names-world.json").read_text(encoding="utf-8"))
    checked = json.loads((here / "basin-names.json").read_text(encoding="utf-8"))
    first = get(a.data, "/releases/manifest.json")
    net = get(a.data, first["layers"]["network"]["06"]["path"])
    net = net["basins"]

    called = {str(b[0]): b for b in names["basins"]}
    own = {str(b["hybas_id"]): b["name"] for b in checked["basins"] if b.get("hybas_id")} if isinstance(checked.get("basins"), list) else {}
    lowest: dict = {}
    whole3 = {river_of(b[2]) for b in names["basins"] if len(str(b[1])) == 3 and b[5] in "abhm"}  # those have a page of their own
    size = {str(r[0]): float(r[3]) for r in net}
    down = {str(r[0]): str(r[1]) for r in net}
    for b, row in called.items():
        river = river_of(own.get(b, row[2])) if len(str(row[1])) != 3 and (row[5] in "abhm" or b in own) else ""
        if not river or river in whole3 and b not in GREAT:
            continue
        # the lowest basin of this name: none on the way down to the sea has it
        d, lower = down.get(b, "0"), False
        while d in called and not lower:
            lower, d = river_of(own.get(d, called[d][2])) == river, down.get(d, "0")
        if lower:
            continue
        lowest.setdefault(river, []).append(b)
    rows = []
    for river, ids in lowest.items():
        for b in ids:
            n = len(upstream(net, b))
            if b in GREAT or 2 < n <= NEAR:
                rows.append([river, int(b), n, 1 if b in GREAT else 0, names["contexts"][called[b][3]]])
    rows.sort(key=lambda r: (-size[str(r[1])], r[0]))
    (a.out / "whole-rivers.json").write_text(json.dumps({"schema": "basinmap-whole-rivers/1", "about": "Rivers with a page for all their basins together: [name, lowest basin, basins, 1 if whole-river-<basin>.json exists, context]. Made by data-pipeline/whole_rivers.py.", "rivers": rows}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(rows), "rivers")

    for b, river in GREAT.items():
        if a.only is not None and b not in a.only:
            continue
        ids = upstream(net, b)
        lists = []
        for i, (mid, version, _doi) in enumerate(maps["maps"]):
            def has(x: str) -> bool:
                low, _, high = str(maps["basins"].get(x, "0")).partition(".")
                return bool(((int(low or "0", 36) if i < 26 else int(high or "0", 36)) >> (i % 26)) & 1)
            want = [x for x in ids if has(x)]
            if not want:
                continue
            with ThreadPoolExecutor(12) as pool:
                docs = [d for d in pool.map(lambda x: get(a.data, f"/releases/{version}/basins/{x}.json"), want) if d]
            if docs:
                entry = merge(docs)
                if i == 0 and docs[0].get("environment"):
                    entry["environment"] = docs[0]["environment"]
                lists.append({"id": mid, "version": version, "entry": entry})
        doc = {"schema": "basinmap-whole-river/1", "river": river, "basins": [int(x) for x in ids], "lists": lists}
        (a.out / f"whole-river-{b}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(river, len(ids), "basins", len(lists), "maps", sum(len(x["entry"]["species"]) for x in lists), "species rows", flush=True)


if __name__ == "__main__":
    main()
