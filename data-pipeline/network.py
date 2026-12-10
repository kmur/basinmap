"""Stage 15 part 1: the HydroBASINS river network, for upstream/downstream tracing on the map.

For each basin level the release carries a compact table: one row per basin with
[HYBAS_ID, NEXT_DOWN, MAIN_BAS, upstream area km², distance to the main outlet km, flag, centre lon, centre lat].
flag: 0 = drains on towards the sea, 1 = coastal basin without a river, 2 = inland (endorheic) system,
3 = the sink of an inland system.

Small levels (up to SINGLE_FILE_MAX basins, e.g. Levels 3 and 6) are one file. Bigger ones (Level 8,
about 190,000 basins) are split by river system into NETWORK_BUCKETS files: bucket = MAIN_BAS mod
NETWORK_BUCKETS, so a whole river system is always in one file and the browser loads only that file.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from hydrobasins import geometry_bbox

SCHEMA = "basinmap-network/1"
COLUMNS = ["hybas_id", "next_down", "main_bas", "up_area_km2", "dist_main_km", "flag", "lon", "lat"]
SINGLE_FILE_MAX = 40000
NETWORK_BUCKETS = 512


def _flag(p: Dict[str, Any]) -> int:
    endo = int(p.get("endo") or 0)
    if endo == 2:
        return 3
    if endo == 1:
        return 2
    if int(p.get("coast") or 0) == 1:
        return 1
    return 0


def network_row(feat: Dict[str, Any]) -> List[Any]:
    p = feat["properties"]
    x0, y0, x1, y1 = geometry_bbox(feat["geometry"])
    main = str(p.get("main_bas") or "0")
    return [str(p["hybas_id"]), str(p.get("next_down") or "0"), main if main != "0" else str(p["hybas_id"]),
            int(round(float(p.get("up_area_km2") or 0))), round(float(p.get("dist_main_km") or 0), 1), _flag(p),
            round((x0 + x1) / 2, 3), round((y0 + y1) / 2, 3)]


def bucket_of(main_bas: Any, buckets: int = NETWORK_BUCKETS) -> int:
    try:
        return int(str(main_bas)) % buckets
    except ValueError:
        return 0


def write_network(out_dir: Path, url_prefix: str, level: int, features: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Write the level's network file(s); return the manifest entry."""
    rows = [network_row(f) for f in features]
    head = {"schema": SCHEMA, "level": level, "columns": COLUMNS}
    name = f"network_l{level:02d}"
    if len(rows) <= SINGLE_FILE_MAX:
        (out_dir / f"{name}.json").write_text(json.dumps({**head, "basins": rows}, separators=(",", ":")) + "\n", "utf-8")
        return {"level": level, "path": f"{url_prefix}/{name}.json", "basins": len(rows), "schema": SCHEMA}
    groups: Dict[int, List[List[Any]]] = {}
    for r in rows:
        groups.setdefault(bucket_of(r[2]), []).append(r)
    (out_dir / name).mkdir(parents=True, exist_ok=True)
    for b in range(NETWORK_BUCKETS):
        (out_dir / name / f"{b}.json").write_text(
            json.dumps({**head, "bucket": b, "basins": groups.get(b, [])}, separators=(",", ":")) + "\n", "utf-8")
    return {"level": level, "template": f"{url_prefix}/{name}/{{bucket}}.json", "buckets": NETWORK_BUCKETS,
            "bucket_rule": "MAIN_BAS mod buckets", "basins": len(rows), "schema": SCHEMA}


def index(rows: List[List[Any]]) -> Dict[str, List[Any]]:
    return {r[0]: r for r in rows}


def trace_down(rows: List[List[Any]], start: str, limit: int = 10000) -> List[str]:
    """Basins from `start` to its outlet (inclusive), following NEXT_DOWN. Stops on loops."""
    idx, out, seen, cur = index(rows), [], set(), str(start)
    while cur in idx and cur not in seen and len(out) < limit:
        out.append(cur)
        seen.add(cur)
        cur = idx[cur][1]
    return out


def trace_up(rows: List[List[Any]], start: str) -> Dict[str, int]:
    """Every basin draining into `start`, with its number of steps upstream (start = 0)."""
    children: Dict[str, List[str]] = {}
    for r in rows:
        children.setdefault(r[1], []).append(r[0])
    depth, todo = {str(start): 0}, [str(start)]
    while todo:
        cur = todo.pop()
        for c in children.get(cur, []):
            if c not in depth:
                depth[c] = depth[cur] + 1
                todo.append(c)
    return depth
