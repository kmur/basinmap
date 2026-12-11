"""Stage 16 part 3b: is a record on land? A finer coastline than HydroBASINS for the coastal rule.

HydroBASINS coastlines are coarse (straight edges of several km), so records on a beach, a headland or
a small island can fall outside every basin polygon. This module tests such records against a separate,
more detailed land polygon set: GSHHG (Wessel & Smith, NOAA; level 1 = land, LGPL) in the build, or any
GeoJSON land polygons (Natural Earth for tests). Only the coastline near the records being tested is
kept in memory: one pass collects the edges in the wanted grid cells and, per wanted row, where the
coastline crosses that row's reference latitude.

A point's status: the reference point at the west edge of its cell, on the row's reference latitude,
is land or sea by the crossings east of it (sorted list, bisect); the point differs from it by the
parity of crossings of the short segment between them, which lies inside the cell, against the cell's
edges. Each test is therefore local and fast, whatever the size of the continents.

Distance to the shore (2026-12-11): records at sea more than ``shore_km`` (1 km) from land are left out of
the builds, while records at sea near the shore stay, unassigned (salt-tolerant species such as tilapias
and Fundulus live in estuaries and lagoons). For that the edges of the 3 x 3 cells around each point are
kept, and the distance is the shortest to any of them (local equirectangular km; a 0.1 degree cell is at
least 1.1 km wide up to 84 degrees latitude, so the neighbouring cells hold every edge within 1 km).
"""
from __future__ import annotations

import bisect
import json
import math
import struct
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, Iterable, Iterator, List, Optional, Sequence, Tuple

Ring = List[Tuple[float, float]]
# The reference point sits a tiny odd fraction inside its cell, so it never lies exactly on a coastline
# vertex or edge drawn along a grid line (which would make the crossing count ambiguous).
EPS = 1.7320508e-7


def _cross(ax: float, ay: float, bx: float, by: float, cx: float, cy: float, dx: float, dy: float) -> bool:
    """Do segments AB and CD properly cross (touching ends count once, by the half-open rule on y)?"""
    d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx)
    d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx)
    d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax)
    return (d1 > 0) != (d2 > 0) and (d3 > 0) != (d4 > 0)


def rings_from_geojson(path: Path) -> Iterator[Ring]:
    doc = json.loads(Path(path).read_text("utf-8"))
    feats = doc.get("features", [doc]) if isinstance(doc, dict) else []
    for f in feats:
        g = (f or {}).get("geometry") or {}
        polys = g.get("coordinates", []) if g.get("type") == "MultiPolygon" else [g.get("coordinates", [])] if g.get("type") == "Polygon" else []
        for poly in polys:
            for ring in poly:
                yield [(float(p[0]), float(p[1])) for p in ring]


def rings_from_shp_bytes(data: bytes) -> Iterator[Ring]:
    """Polygon rings from an ESRI shapefile's .shp bytes (shape type 5), without reading the .dbf."""
    pos = 100
    n = len(data)
    while pos + 8 <= n:
        _rec, length = struct.unpack(">ii", data[pos:pos + 8])
        content = pos + 8
        pos = content + 2 * length
        shape = struct.unpack("<i", data[content:content + 4])[0]
        if shape != 5:
            continue
        nparts, npoints = struct.unpack("<ii", data[content + 36:content + 44])
        parts = list(struct.unpack(f"<{nparts}i", data[content + 44:content + 44 + 4 * nparts]))
        pts_at = content + 44 + 4 * nparts
        coords = struct.unpack(f"<{2 * npoints}d", data[pts_at:pts_at + 16 * npoints])
        parts.append(npoints)
        for i in range(nparts):
            yield [(coords[2 * k], coords[2 * k + 1]) for k in range(parts[i], parts[i + 1])]


def rings_from_path(path: Path, member: str = "") -> Iterator[Ring]:
    """A .geojson file, a .shp file, or a member of a zip (e.g. GSHHS_shp/h/GSHHS_h_L1.shp)."""
    p = Path(path)
    if p.suffix.lower() == ".zip":
        with zipfile.ZipFile(p) as z:
            names = z.namelist()
            base = member.lower().rsplit("/", 1)[-1]
            if member in names:
                name = member
            elif base:  # the same file name anywhere in the zip (folder layouts differ between releases)
                name = next(n for n in names if n.lower().rsplit("/", 1)[-1] == base)
            else:
                name = next(n for n in names if n.lower().endswith(".shp"))
            data = z.read(name)
        yield from (rings_from_geojson_bytes(data) if name.lower().endswith((".json", ".geojson")) else rings_from_shp_bytes(data))
    elif p.suffix.lower() == ".shp":
        yield from rings_from_shp_bytes(p.read_bytes())
    else:
        yield from rings_from_geojson(p)


def rings_from_geojson_bytes(data: bytes) -> Iterator[Ring]:
    tmp = json.loads(data.decode("utf-8"))
    for f in tmp.get("features", []):
        g = (f or {}).get("geometry") or {}
        polys = g.get("coordinates", []) if g.get("type") == "MultiPolygon" else [g.get("coordinates", [])]
        for poly in polys:
            for ring in poly:
                yield [(float(q[0]), float(q[1])) for q in ring]


class LandMask:
    """Land or sea for a fixed set of points, from land polygons (outer rings and lake holes alike)."""

    def __init__(self, rings: Iterable[Ring], points: Sequence[Tuple[float, float]], cell: float = 0.1,
                 shore_km: float = 0.0):
        self.cell = cell
        own = {self._cell(lon, lat) for lon, lat in points}
        self.wanted_cells = set(own)
        if shore_km > 0:  # keep the neighbouring cells' edges too, for the distance to the shore
            for cx, cy in own:
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        self.wanted_cells.add((cx + dx, cy + dy))
        self.wanted_rows = {cy for _, cy in own}  # rows whose reference latitude the land test needs
        self.edge_rows = {cy for _, cy in self.wanted_cells}
        self.cell_edges: Dict[Tuple[int, int], List[Tuple[float, float, float, float]]] = defaultdict(list)
        self.row_x: Dict[int, List[float]] = defaultdict(list)
        self.vertices = 0
        for ring in rings:
            self.vertices += len(ring)
            self._add_ring(ring)
        for xs in self.row_x.values():
            xs.sort()

    def _cell(self, lon: float, lat: float) -> Tuple[int, int]:
        return math.floor(lon / self.cell), math.floor(lat / self.cell)

    def _ref_lat(self, cy: int) -> float:
        return cy * self.cell + EPS

    def _add_ring(self, ring: Ring) -> None:
        c = self.cell
        for i in range(1, len(ring)):
            ax, ay = ring[i - 1]
            bx, by = ring[i]
            lo, hi = (ay, by) if ay <= by else (by, ay)
            r0, r1 = math.floor(lo / c), math.floor(hi / c)
            for cy in range(r0, r1 + 1):
                if cy not in self.edge_rows:
                    continue
                y0 = self._ref_lat(cy)
                if cy in self.wanted_rows and (ay > y0) != (by > y0):  # the edge crosses this row's reference latitude
                    self.row_x[cy].append(ax + (bx - ax) * (y0 - ay) / (by - ay))
                x0, x1 = (ax, bx) if ax <= bx else (bx, ax)
                for cx in range(math.floor(x0 / c), math.floor(x1 / c) + 1):
                    if (cx, cy) in self.wanted_cells:
                        self.cell_edges[(cx, cy)].append((ax, ay, bx, by))

    def on_land(self, lon: float, lat: float) -> bool:
        cx, cy = self._cell(lon, lat)
        rx, ry = cx * self.cell + EPS * 1.41421356, self._ref_lat(cy)
        xs = self.row_x.get(cy, [])
        inside = (len(xs) - bisect.bisect_right(xs, rx)) % 2 == 1  # crossings east of the reference point
        for ax, ay, bx, by in self.cell_edges.get((cx, cy), ()):
            if _cross(rx, ry, lon, lat, ax, ay, bx, by):
                inside = not inside
        return inside


    def shore_km(self, lon: float, lat: float, limit_km: float) -> Optional[float]:
        """Distance in km to the nearest coastline edge, or None when none is within ``limit_km``."""
        cx, cy = self._cell(lon, lat)
        kx = 111.320 * math.cos(math.radians(lat))
        ky = 110.574
        best: Optional[float] = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for ax, ay, bx, by in self.cell_edges.get((cx + dx, cy + dy), ()):
                    d = _segment_km(lon, lat, ax, ay, bx, by, kx, ky)
                    if best is None or d < best:
                        best = d
        return best if best is not None and best <= limit_km else None


def _segment_km(px: float, py: float, ax: float, ay: float, bx: float, by: float, kx: float, ky: float) -> float:
    """Distance from P to segment AB, in km, with degrees scaled locally (kx, ky km per degree)."""
    ux, uy = (bx - ax) * kx, (by - ay) * ky
    vx, vy = (px - ax) * kx, (py - ay) * ky
    den = ux * ux + uy * uy
    t = 0.0 if den == 0 else max(0.0, min(1.0, (vx * ux + vy * uy) / den))
    return math.hypot(vx - t * ux, vy - t * uy)


def land_and_shore(rings: Iterable[Ring], points: Sequence[Tuple[float, float]], shore_km: float,
                   cell: float = 0.1) -> Tuple[List[bool], List[Optional[float]]]:
    """Land flags, and for points at sea the distance to the shore when within ``shore_km`` (else None)."""
    if not points:
        return [], []
    mask = LandMask(rings, points, cell, shore_km)
    flags = [mask.on_land(lon, lat) for lon, lat in points]
    dist = [None if f or shore_km <= 0 else mask.shore_km(lon, lat, shore_km) for (lon, lat), f in zip(points, flags)]
    return flags, dist


def land_flags(rings: Iterable[Ring], points: Sequence[Tuple[float, float]], cell: float = 0.1) -> List[bool]:
    if not points:
        return []
    mask = LandMask(rings, points, cell)
    return [mask.on_land(lon, lat) for lon, lat in points]
