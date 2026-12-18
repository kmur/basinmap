#!/usr/bin/env python3
"""USGS modelled stream temperatures onto the HydroRIVERS lines (2026-12-18; stream temperature roadmap step 2).

The USGS model (Diaz and Oliver 2025, doi:10.5066/P13DG5CA, CC0) predicts water temperature for the 57,810 reaches
of the National Hydrologic Model Geospatial Fabric v1.1 (Bock et al. 2020, doi:10.5066/P971JAGF, CC0); the map draws
HydroRIVERS (RiverATLAS). This script gives a HydroRIVERS reach the temperature range of the Geospatial Fabric reach
it runs along:

  * each Geospatial Fabric reach with a temperature is sampled every SAMPLE_KM along its line;
  * a HydroRIVERS reach inside the lower 48 is tested at three points (a quarter, half and three quarters along its
    vertices); when at least two of them lie within MATCH_KM of samples of the same Geospatial Fabric reach, it takes
    that reach's tmin, tmax and class. Small tributaries next to a river mostly fail the two-of-three test.

  join --segments gf.geojsonl --temps streamtemp_reaches.csv [--id-field nsegment_v1_1]  < rivers.geojsonl > out

Adds wt_min, wt_max (°C, one decimal; the coldest month's mean daily minimum and the warmest month's mean daily
maximum, 1991-2021, made by streamtemp.py) and wt_cls (r reservoir, g groundwater, a atmospheric, t thermoelectric,
o other, or absent) to matched reaches; every other line passes through unchanged.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Tuple

SAMPLE_KM = 0.25
MATCH_KM = 0.3
CONUS = (-125.5, 24.0, -66.5, 49.6)  # lon min, lat min, lon max, lat max (the model covers the lower 48)
ID_FIELDS = ("nsegment_v1_1", "seg_id_nat", "nsegment", "seg_id")


def to_km(lon: float, lat: float) -> Tuple[float, float]:
    """Equirectangular kilometres; fine for distances of a few hundred metres."""
    return lon * 111.32 * math.cos(math.radians(lat)), lat * 110.574


def densify(coords: Sequence[Sequence[float]], step_km: float = SAMPLE_KM) -> List[Tuple[float, float]]:
    """Points along a line at least every step_km (in km coordinates), the vertices included."""
    pts: List[Tuple[float, float]] = []
    prev: Optional[Tuple[float, float]] = None
    for c in coords:
        p = to_km(c[0], c[1])
        if prev is not None:
            d = math.hypot(p[0] - prev[0], p[1] - prev[1])
            n = int(d // step_km)
            for i in range(1, n + 1):
                t = i * step_km / d
                pts.append((prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t))
        pts.append(p)
        prev = p
    return pts


def lines_of(geom: Dict[str, Any]) -> List[Sequence[Sequence[float]]]:
    if not geom:
        return []
    if geom.get("type") == "LineString":
        return [geom["coordinates"]]
    if geom.get("type") == "MultiLineString":
        return list(geom["coordinates"])
    return []


def read_temps(path: Path) -> Dict[str, Tuple[Optional[float], Optional[float], str]]:
    out = {}
    with path.open(newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            num = lambda v: float(v) if v not in (None, "") else None
            out[str(r["site_id"]).split(".")[0]] = (num(r.get("tmin")), num(r.get("tmax")), (r.get("cls") or "").strip())
    return out


def segment_id(props: Dict[str, Any], id_field: Optional[str]) -> Optional[str]:
    keys = [id_field] if id_field else list(ID_FIELDS)
    for k in keys:
        if k in props and props[k] not in (None, ""):
            v = props[k]
            return str(int(v)) if isinstance(v, float) and v.is_integer() else str(v)
    return None


def build_samples(features: Iterable[Dict[str, Any]], temps: Dict[str, Any], id_field: Optional[str]):
    """(points in km, segment index per point, segment ids)."""
    pts: List[Tuple[float, float]] = []
    seg_of: List[int] = []
    ids: List[str] = []
    for f in features:
        sid = segment_id(f.get("properties") or {}, id_field)
        if sid is None or sid not in temps:
            continue
        k = len(ids)
        ids.append(sid)
        for line in lines_of(f.get("geometry") or {}):
            p = densify(line)
            pts.extend(p)
            seg_of.extend([k] * len(p))
    return pts, seg_of, ids


def make_nearest(pts: List[Tuple[float, float]]) -> Callable[[List[Tuple[float, float]], float], List[int]]:
    """nearest(points, max_km) -> index into pts per point, or -1. scipy's KD-tree when there are many points."""
    if len(pts) > 2000:
        import numpy as np  # type: ignore
        from scipy.spatial import cKDTree  # type: ignore
        tree = cKDTree(np.asarray(pts))

        def nearest(q, r):
            d, i = tree.query(np.asarray(q), k=1, distance_upper_bound=r)
            return [int(j) if math.isfinite(dd) else -1 for dd, j in zip(d, i)]
        return nearest

    def brute(q, r):
        out = []
        for x, y in q:
            best, bi = r, -1
            for i, (px, py) in enumerate(pts):
                d = math.hypot(px - x, py - y)
                if d <= best:
                    best, bi = d, i
            out.append(bi)
        return out
    return brute


def probe_points(geom: Dict[str, Any]) -> List[Tuple[float, float]]:
    coords = [c for line in lines_of(geom) for c in line]
    if not coords:
        return []
    n = len(coords)
    return [(coords[min(n - 1, int(n * f))][0], coords[min(n - 1, int(n * f))][1]) for f in (0.25, 0.5, 0.75)]


def in_conus(p: Tuple[float, float]) -> bool:
    return CONUS[0] <= p[0] <= CONUS[2] and CONUS[1] <= p[1] <= CONUS[3]


def match(probes: List[Tuple[float, float]], nearest, seg_of: List[int]) -> Optional[int]:
    """The segment index that at least two of the three probes are near, if any."""
    if len(probes) < 3 or not any(in_conus(p) for p in probes):
        return None
    hits = [seg_of[i] if i >= 0 else -1 for i in nearest([to_km(x, y) for x, y in probes], MATCH_KM)]
    for s in set(h for h in hits if h >= 0):
        if hits.count(s) >= 2:
            return s
    return None


def cmd_join(segments: Path, temps_path: Path, id_field: Optional[str], inp=sys.stdin, out=sys.stdout) -> int:
    temps = read_temps(temps_path)
    with segments.open(encoding="utf-8") as f:
        feats = (json.loads(l.lstrip("\x1e")) for l in f if l.strip())
        pts, seg_of, ids = build_samples(feats, temps, id_field)
    if not ids:
        raise SystemExit("no Geospatial Fabric reach matched the temperature file: check --id-field")
    print(f"{len(ids):,} Geospatial Fabric reaches with temperatures, {len(pts):,} sample points", file=sys.stderr)
    nearest = make_nearest(pts)
    n = matched = 0
    for line in inp:
        s = line.strip().lstrip("\x1e")
        if not s:
            continue
        n += 1
        f = json.loads(s)
        k = match(probe_points(f.get("geometry") or {}), nearest, seg_of)
        if k is not None:
            tmin, tmax, cls = temps[ids[k]]
            props = f.setdefault("properties", {})
            if tmin is not None:
                props["wt_min"] = tmin
            if tmax is not None:
                props["wt_max"] = tmax
            if cls:
                props["wt_cls"] = cls
            matched += 1
            out.write(json.dumps(f, separators=(",", ":")) + "\n")
        else:
            out.write(s + "\n")
        if n % 1_000_000 == 0:
            print(f"  {n:,} reaches, {matched:,} with a water temperature", file=sys.stderr, flush=True)
    print(f"{n:,} reaches, {matched:,} given a modelled water temperature", file=sys.stderr)
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    j = sub.add_parser("join")
    j.add_argument("--segments", type=Path, required=True)
    j.add_argument("--temps", type=Path, required=True)
    j.add_argument("--id-field", default=None)
    a = ap.parse_args(argv)
    return cmd_join(a.segments, a.temps, a.id_field)


if __name__ == "__main__":
    sys.exit(main())
