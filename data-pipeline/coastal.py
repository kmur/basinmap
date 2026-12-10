"""Stage 16 part 3: coastal snapping ("land-based water" rule, AGENTS.md).

Records that fall just outside every HydroBASINS polygon (estuary mouths, lagoon inlets, the simplified
coastline) can be assigned to the nearest basin within a small, documented tolerance instead of being
dropped. Measure first: every build records how far its unassigned records lie from the nearest basin
edge (a histogram in the manifest), and snapping is only switched on with an explicit tolerance.

Only the segments near the unassigned points are indexed (a first pass collects the points), so a global
level-6 or level-8 build never holds every coastline segment in memory. Distances use a local
equirectangular approximation (accurate to well under 1% at these ranges).
"""
from __future__ import annotations

import math
from collections import defaultdict
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

from hydrobasins import iter_polygons

KM_PER_DEG_LAT = 110.574
KM_PER_DEG_LON_EQ = 111.320
HIST_EDGES_KM = (0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50)
MEASURE_KM = 50.0


def _cells_around(lon: float, lat: float, radius_km: float, cell: float) -> Iterable[Tuple[int, int]]:
    dlat = radius_km / KM_PER_DEG_LAT
    dlon = radius_km / max(1e-6, KM_PER_DEG_LON_EQ * math.cos(math.radians(min(89.0, abs(lat)))))
    for gx in range(math.floor((lon - dlon) / cell), math.floor((lon + dlon) / cell) + 1):
        for gy in range(math.floor((lat - dlat) / cell), math.floor((lat + dlat) / cell) + 1):
            yield gx, gy


def _seg_dist_km(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    k = KM_PER_DEG_LON_EQ * math.cos(math.radians(py))
    ax, bx = (ax - px) * k, (bx - px) * k
    ay, by = (ay - py) * KM_PER_DEG_LAT, (by - py) * KM_PER_DEG_LAT
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0.0 if L == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / L))
    cx, cy = ax + t * dx, ay + t * dy
    return math.hypot(cx, cy)


def nearest_basins(features: Sequence[Dict[str, Any]], points: Sequence[Tuple[float, float]],
                   radius_km: float = MEASURE_KM, cell: float = 0.25) -> List[Optional[Tuple[int, float]]]:
    """For each (lon, lat): (feature index, km to its nearest edge) within radius_km, else None."""
    if not points:
        return []
    wanted = set()
    for lon, lat in points:
        wanted.update(_cells_around(lon, lat, radius_km, cell))
    segs: Dict[Tuple[int, int], List[Tuple[int, float, float, float, float]]] = defaultdict(list)
    for idx, f in enumerate(features):
        for poly in iter_polygons(f["geometry"]):
            for ring in poly:
                prev = None
                for pt in ring:
                    x, y = float(pt[0]), float(pt[1])
                    if prev is not None:
                        x0, y0 = prev
                        c0x, c1x = sorted((math.floor(x0 / cell), math.floor(x / cell)))
                        c0y, c1y = sorted((math.floor(y0 / cell), math.floor(y / cell)))
                        for gx in range(c0x, c1x + 1):
                            for gy in range(c0y, c1y + 1):
                                if (gx, gy) in wanted:
                                    segs[(gx, gy)].append((idx, x0, y0, x, y))
                    prev = (x, y)
    out: List[Optional[Tuple[int, float]]] = []
    for lon, lat in points:
        best: Optional[Tuple[int, float]] = None
        seen = set()
        for c in _cells_around(lon, lat, radius_km, cell):
            for seg in segs.get(c, ()):
                if seg in seen:
                    continue
                seen.add(seg)
                d = _seg_dist_km(lon, lat, seg[1], seg[2], seg[3], seg[4])
                if d <= radius_km and (best is None or d < best[1]):
                    best = (seg[0], d)
        out.append(best)
    return out


def histogram(distances: Iterable[Optional[float]]) -> Dict[str, int]:
    """Counts per distance band: '<=0.1', ..., '<=50', '>50' (None = farther than the measured radius)."""
    hist = {f"<={e:g}": 0 for e in HIST_EDGES_KM}
    hist[f">{HIST_EDGES_KM[-1]:g}"] = 0
    for d in distances:
        if d is None:
            hist[f">{HIST_EDGES_KM[-1]:g}"] += 1
            continue
        for e in HIST_EDGES_KM:
            if d <= e:
                hist[f"<={e:g}"] += 1
                break
        else:
            hist[f">{HIST_EDGES_KM[-1]:g}"] += 1
    return hist


def cumulative(hist: Dict[str, int]) -> Dict[str, int]:
    """Records that a tolerance of each band would assign (running total)."""
    out, acc = {}, 0
    for k, v in hist.items():
        if k.startswith(">"):
            break
        acc += v
        out[k] = acc
    return out
