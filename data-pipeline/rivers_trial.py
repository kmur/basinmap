#!/usr/bin/env python3
"""HydroRIVERS / RiverATLAS trial helpers (2026-12-17; roadmap step 2, measuring only).

  round   GeoJSONSeq on stdin -> GeoJSONSeq on stdout: coordinates to 4 decimals (about 11 m; the data are
          15 arc-seconds, about 500 m) and attribute values rounded, so vector tiles share values and stay small.
  report  one line per PMTiles file: size and tile counts from its header.

Used by ops/github-workflows/rivers-trial.yml. Nothing here publishes anything.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

sys.path.insert(0, str(Path(__file__).resolve().parent))

# How each kept column is rounded (decimals, or a divisor for RiverATLAS's tenths of a degree)
ROUNDING: Dict[str, Any] = {
    "DIS_AV_CMS": "sig2",      # m³/s, two significant figures
    "UPLAND_SKM": "sig2",      # km²
    "DIST_DN_KM": 0,           # km to the sea or inland sink
    "ORD_STRA": 0,
    "sgr_dk_rav": 0,           # stream gradient, decimetres per km
    "dor_pc_pva": 0,           # degree of regulation (stored x10 in HydroATLAS)
    "tmp_dc_cmn": "tenths",    # air temperature, tenths of a degree -> °C with one decimal
    "tmp_dc_cmx": "tenths",
    "tmp_dc_cyr": "tenths",
    # 2026-12-18: HydroLAKES (lakes trial)
    "Lake_area": "sig2",       # km²
    "Depth_avg": 1,            # m
    "Vol_total": "sig2",       # million m³
    "Res_time": "sig2",        # days
    "Dis_avg": "sig2",         # m³/s
    "Elevation": 0,            # m
    "Lake_type": 0,            # 1 lake, 2 reservoir, 3 lake with a regulating structure
}


def _sig2(v: float) -> float:
    if v == 0:
        return 0.0
    from math import floor, log10
    return round(v, 1 - int(floor(log10(abs(v)))))


def round_value(key: str, v: Any) -> Any:
    if not isinstance(v, (int, float)):
        return v
    r = ROUNDING.get(key)
    if r == "sig2":
        return _sig2(float(v))
    if r == "tenths":
        return round(float(v) / 10.0, 1)
    if r == 0:
        return int(round(v))
    if isinstance(r, int):
        return round(float(v), r)
    return v


def _round_coords(c: Any, nd: int = 4) -> Any:
    if isinstance(c, (int, float)):
        return round(c, nd)
    return [_round_coords(x, nd) for x in c]


def round_feature(f: Dict[str, Any], decimals: int = 4) -> Optional[Dict[str, Any]]:
    g = f.get("geometry")
    if not g or not g.get("coordinates"):
        return None
    props = {k: round_value(k, v) for k, v in (f.get("properties") or {}).items() if v is not None and v != ""}
    return {"type": "Feature", "properties": props,
            "geometry": {"type": g["type"], "coordinates": _round_coords(g["coordinates"], decimals)}}


def cmd_round(inp=sys.stdin, out=sys.stdout, decimals: int = 4) -> int:
    n = 0
    for line in inp:
        line = line.strip().lstrip("\x1e")
        if not line:
            continue
        f = round_feature(json.loads(line), decimals)
        if f is None:
            continue
        out.write(json.dumps(f, separators=(",", ":")) + "\n")
        n += 1
        if n % 1_000_000 == 0:
            print(f"  {n:,} features", file=sys.stderr, flush=True)
    print(f"rounded {n:,} features", file=sys.stderr)
    return 0


def report_line(path: Path) -> str:
    from pmtiles_writer import parse_pmtiles_header
    h = parse_pmtiles_header(path.read_bytes()[:127]) if path.stat().st_size >= 127 else {}
    mb = path.stat().st_size / 1e6
    n = lambda k: f"{h[k]:,}" if isinstance(h.get(k), int) else "?"
    return (f"| {path.name} | {mb:,.1f} MB | {n('num_addressed_tiles')} tiles ({n('num_tile_contents')} distinct) "
            f"| zoom {h.get('min_zoom', '?')}-{h.get('max_zoom', '?')} |")


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    rd = sub.add_parser("round")
    rd.add_argument("--decimals", type=int, default=4, help="coordinate decimals (4 = about 11 m; lakes use 5)")
    r = sub.add_parser("report")
    r.add_argument("files", nargs="+", type=Path)
    a = ap.parse_args(argv)
    if a.cmd == "round":
        return cmd_round(decimals=a.decimals)
    print("| File | Size | Tiles | Zooms |\n|---|---|---|---|")
    for f in a.files:
        print(report_line(f))
    return 0


if __name__ == "__main__":
    sys.exit(main())
