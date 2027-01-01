#!/usr/bin/env python3
"""States and provinces for the fauna browser (Stage 10 stage 2, 2026-12-12).

Each record keeps GBIF's interpreted ``countryCode`` as its country. Its first-level division (state,
province, region, ...) comes from where the point lies in Natural Earth's ``ne_10m_admin_1_states_provinces``
(public domain): the division that contains the point and belongs to the record's own country. A record a
little outside its country's divisions (a coastline or river border drawn coarser than the record) goes
to the nearest division of that country within ``near_km``; otherwise it counts as "no state". Countries
Natural Earth files under another country (French Guiana under France, for example) get no state list.

The point-in-polygon test follows ``landmask.LandMask``: the edges are binned into 0.1 degree cells that
hold records, each cell's reference point gets its containing divisions from the crossings east of it on
its row, and each record only tests the edges inside its own cell. Pure Python, no extra packages.

    python3 admin1.py lookup --shp ne_10m_admin_1_states_provinces.shp --lon -97.7 --lat 30.3 --country US
"""

from __future__ import annotations

import argparse
import bisect
import json
import math
import re
import struct
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, Iterable, Iterator, List, Optional, Sequence, Set, Tuple


NE_VERSION = "5.1.2"
NE_BASE = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v{NE_VERSION}/10m_cultural"
NE_NAME = "ne_10m_admin_1_states_provinces"
NE_CITATION = (f"Natural Earth (v{NE_VERSION}): Admin 1 - States, Provinces, 1:10m. Public domain. "
               "https://www.naturalearthdata.com/")
STATE_KEY = re.compile(r"^[A-Z0-9]{2,3}-[A-Z0-9]{1,6}$")
EPS = 1.7320508e-7

Edge = Tuple[float, float, float, float, int]


# --- reading the shapefile and its table -------------------------------------------------------

def read_dbf(data: bytes) -> List[Dict[str, str]]:
    """Rows of a dBASE III table (the .dbf beside a shapefile) as text fields, NUL padding removed."""
    n, header_len, rec_len = struct.unpack("<IHH", data[4:12])
    fields: List[Tuple[str, int]] = []
    pos = 32
    while data[pos] != 0x0D:
        fields.append((data[pos:pos + 11].split(b"\0")[0].decode("ascii"), data[pos + 16]))
        pos += 32
    rows = []
    for i in range(n):
        off = header_len + i * rec_len
        if data[off:off + 1] == b"*":  # deleted record
            rows.append({})
            continue
        off += 1
        row = {}
        for name, length in fields:
            row[name] = data[off:off + length].replace(b"\0", b"").decode("utf-8", "replace").strip()
            off += length
        rows.append(row)
    return rows


def shp_polygons(data: bytes) -> Iterator[Tuple[int, List[List[Tuple[float, float]]]]]:
    """(record index from 0, rings) for each polygon record of a .shp file."""
    pos, n, idx = 100, len(data), -1
    while pos + 8 <= n:
        _rec, length = struct.unpack(">ii", data[pos:pos + 8])
        content = pos + 8
        pos = content + 2 * length
        idx += 1
        shape = struct.unpack("<i", data[content:content + 4])[0]
        if shape != 5:
            continue
        nparts, npoints = struct.unpack("<ii", data[content + 36:content + 44])
        parts = list(struct.unpack(f"<{nparts}i", data[content + 44:content + 44 + 4 * nparts]))
        at = content + 44 + 4 * nparts
        coords = struct.unpack(f"<{2 * npoints}d", data[at:at + 16 * npoints])
        parts.append(npoints)
        yield idx, [[(coords[2 * k], coords[2 * k + 1]) for k in range(parts[i], parts[i + 1])] for i in range(nparts)]


def _read_pair(source: Path) -> Tuple[bytes, bytes]:
    """The .shp and .dbf bytes from a .shp path (with its .dbf beside it), a folder, or a zip."""
    p = Path(source)
    if p.suffix.lower() == ".zip":
        with zipfile.ZipFile(p) as z:
            names = z.namelist()
            shp = next(n for n in names if n.lower().endswith(f"{NE_NAME}.shp") or n.lower().endswith(".shp"))
            return z.read(shp), z.read(shp[:-4] + ".dbf")
    if p.is_dir():
        p = p / f"{NE_NAME}.shp"
    return p.read_bytes(), p.with_suffix(".dbf").read_bytes()


# 2027-01-01: divisions Natural Earth 5.1.2 files under the name of the larger region they lie in (src/frontend/countrymulti.ts, STATE_NAMES)
RENAMED = {"VN-39": ("Đồng Nai", "Province"), "VN-53": ("Bắc Kạn", "Province"), "VN-66": ("Hưng Yên", "Province"), "IT-GE": ("Genoa", "Province")}


def load_regions(source: Path) -> Tuple[List[Dict[str, str]], Dict[int, List[List[Tuple[float, float]]]]]:
    """Divisions (key, iso, name, type, country) and their rings by division index."""
    shp, dbf = _read_pair(source)
    rows = read_dbf(dbf)
    iso_count: Dict[str, int] = defaultdict(int)
    for r in rows:
        iso_count[r.get("iso_3166_2", "")] += 1
    regions: List[Dict[str, str]] = []
    for r in rows:
        iso, cc = r.get("iso_3166_2", ""), r.get("iso_a2", "")
        key = iso if (iso_count[iso] == 1 and STATE_KEY.match(iso)) else r.get("adm1_code", "")
        regions.append({
            "key": key if STATE_KEY.match(key or "") else "",
            "iso": iso if STATE_KEY.match(iso) else "",
            "name": RENAMED.get(iso, ("",))[0] or r.get("name_en") or r.get("name") or key,
            "type": RENAMED[iso][1] if iso in RENAMED else r.get("type_en", ""),
            "country": cc if re.match(r"^[A-Z]{2}$", cc or "") else "",
        })
    rings = {idx: rs for idx, rs in shp_polygons(shp)}
    return regions, rings


# --- point in polygon over many divisions -----------------------------------------------------

def _cross(ax: float, ay: float, bx: float, by: float, cx: float, cy: float, dx: float, dy: float) -> bool:
    d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx)
    d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx)
    d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax)
    return (d1 > 0) != (d2 > 0) and (d3 > 0) != (d4 > 0)


def _segment_km(px: float, py: float, ax: float, ay: float, bx: float, by: float, kx: float, ky: float) -> float:
    ax, ay, bx, by, px, py = ax * kx, ay * ky, bx * kx, by * ky, px * kx, py * ky
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == 0 and dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


class RegionGrid:
    """Which divisions hold each of a fixed set of points; optionally the nearest edges within ``reach_km``."""

    def __init__(self, rings: Dict[int, List[List[Tuple[float, float]]]], points: Sequence[Tuple[float, float]],
                 cell: float = 0.1, reach_km: float = 0.0, keep: Optional[Set[int]] = None):
        self.cell = cell
        own = {self._cell(x, y) for x, y in points}
        self.cells = set(own)
        if reach_km > 0:
            for cx, cy in own:
                rx, ry = self._reach(cy, reach_km)
                for dx in range(-rx, rx + 1):
                    for dy in range(-ry, ry + 1):
                        self.cells.add((cx + dx, cy + dy))
        self.reach_km = reach_km
        self.own_rows = {cy for _, cy in own}
        rows = {cy for _, cy in self.cells}
        self.edges: Dict[Tuple[int, int], List[Edge]] = defaultdict(list)
        row_x: Dict[int, List[Tuple[float, int]]] = defaultdict(list)
        c = cell
        for rid, rs in rings.items():
            if keep is not None and rid not in keep:
                continue
            for ring in rs:
                for i in range(1, len(ring)):
                    ax, ay = ring[i - 1]
                    bx, by = ring[i]
                    lo, hi = (ay, by) if ay <= by else (by, ay)
                    for cy in range(math.floor(lo / c), math.floor(hi / c) + 1):
                        if cy not in rows:
                            continue
                        y0 = cy * c + EPS
                        if cy in self.own_rows and (ay > y0) != (by > y0):
                            row_x[cy].append((ax + (bx - ax) * (y0 - ay) / (by - ay), rid))
                        x0, x1 = (ax, bx) if ax <= bx else (bx, ax)
                        for cx in range(math.floor(x0 / c), math.floor(x1 / c) + 1):
                            if (cx, cy) in self.cells:
                                self.edges[(cx, cy)].append((ax, ay, bx, by, rid))
        # Each cell's reference point: the divisions with an odd number of crossings east of it.
        self.ref: Dict[Tuple[int, int], frozenset] = {}
        by_row: Dict[int, List[int]] = defaultdict(list)
        for cx, cy in own:
            by_row[cy].append(cx)
        for cy, cxs in by_row.items():
            xs = sorted(row_x.get(cy, []), reverse=True)
            inside: Set[int] = set()
            k = 0
            for cx in sorted(cxs, reverse=True):
                rx = cx * c + EPS * 1.41421356
                while k < len(xs) and xs[k][0] > rx:
                    inside ^= {xs[k][1]}
                    k += 1
                self.ref[(cx, cy)] = frozenset(inside)

    def _cell(self, x: float, y: float) -> Tuple[int, int]:
        return math.floor(x / self.cell), math.floor(y / self.cell)

    def _reach(self, cy: int, km: float) -> Tuple[int, int]:
        lat = min(85.0, max(abs(cy * self.cell), abs((cy + 1) * self.cell)))
        kx = max(111.320 * math.cos(math.radians(lat)) * self.cell, 1e-6)
        return min(60, max(1, math.ceil(km / kx))), max(1, math.ceil(km / (110.574 * self.cell)))

    def containing(self, x: float, y: float) -> Set[int]:
        cx, cy = self._cell(x, y)
        inside = set(self.ref.get((cx, cy), ()))
        rx, ry = cx * self.cell + EPS * 1.41421356, cy * self.cell + EPS
        for ax, ay, bx, by, rid in self.edges.get((cx, cy), ()):
            if _cross(rx, ry, x, y, ax, ay, bx, by):
                inside ^= {rid}
        return inside

    def nearest(self, x: float, y: float, allowed: Set[int], limit_km: float) -> Optional[Tuple[int, float]]:
        cx, cy = self._cell(x, y)
        kx, ky = 111.320 * math.cos(math.radians(y)), 110.574
        rx, ry = self._reach(cy, min(limit_km, self.reach_km))
        best: Optional[Tuple[int, float]] = None
        for dx in range(-rx, rx + 1):
            for dy in range(-ry, ry + 1):
                for ax, ay, bx, by, rid in self.edges.get((cx + dx, cy + dy), ()):
                    if rid in allowed:
                        d = _segment_km(x, y, ax, ay, bx, by, kx, ky)
                        if best is None or d < best[1]:
                            best = (rid, d)
        return best if best is not None and best[1] <= limit_km else None


def assign(regions: List[Dict[str, str]], rings: Dict[int, List[List[Tuple[float, float]]]],
           points: Sequence[Tuple[float, float, str]], near_km: float = 10.0) -> Tuple[List[int], Dict[str, int]]:
    """Division index (or -1) for each (lon, lat, countryCode); plus counts of how each was found."""
    by_country: Dict[str, Set[int]] = defaultdict(set)
    for i, r in enumerate(regions):
        if r["key"] and r["country"] and i in rings:
            by_country[r["country"]].add(i)
    out = [-1] * len(points)
    stats = {"inside": 0, "near": 0, "none": 0, "no_divisions": 0, "no_country": 0}
    todo = [i for i, (_x, _y, cc) in enumerate(points) if cc and cc in by_country]
    for i, (_x, _y, cc) in enumerate(points):
        if not cc:
            stats["no_country"] += 1
        elif cc not in by_country:
            stats["no_divisions"] += 1
    if not todo:
        return out, stats
    grid = RegionGrid(rings, [(points[i][0], points[i][1]) for i in todo])
    left = []
    for i in todo:
        x, y, cc = points[i]
        hit = [rid for rid in grid.containing(x, y) if rid in by_country[cc]]
        if hit:
            out[i] = min(hit)
            stats["inside"] += 1
        else:
            left.append(i)
    if left and near_km > 0:
        wanted = set().union(*(by_country[points[i][2]] for i in left))
        near = RegionGrid(rings, [(points[i][0], points[i][1]) for i in left], reach_km=near_km, keep=wanted)
        for i in left:
            x, y, cc = points[i]
            found = near.nearest(x, y, by_country[cc], near_km)
            if found:
                out[i] = found[0]
                stats["near"] += 1
            else:
                stats["none"] += 1
    else:
        stats["none"] += len(left)
    return out, stats


# --- the states.json document -----------------------------------------------------------------

def build_states_summary(regions: List[Dict[str, str]], rows: Iterable[Tuple[float, float, str, Any, str, str, int]],
                         which: Sequence[int], iucn_by_key: Dict[str, str], threatened: Sequence[str],
                         version: str, near_km: float, stats: Dict[str, int]) -> Dict[str, Any]:
    """rows: (lon, lat, countryCode, speciesKey, species, family, year), aligned with ``which``."""
    acc: Dict[int, Dict[str, Any]] = {}
    no_state: Dict[str, int] = defaultdict(int)
    names: Dict[str, Tuple[str, str]] = {}
    for (lon, lat, cc, sk, sp, fam, yr), rid in zip(rows, which):
        if rid < 0:
            if cc:
                no_state[cc] += 1
            continue
        a = acc.get(rid)
        if a is None:
            a = acc[rid] = {"n": 0, "bbox": [lon, lat, lon, lat], "min": None, "max": None, "sp": defaultdict(int), "none": 0}
        a["n"] += 1
        bb = a["bbox"]
        bb[0], bb[1], bb[2], bb[3] = min(bb[0], lon), min(bb[1], lat), max(bb[2], lon), max(bb[3], lat)
        if yr:
            a["min"] = yr if a["min"] is None else min(a["min"], yr)
            a["max"] = yr if a["max"] is None else max(a["max"], yr)
        if sk and sp:
            a["sp"][str(sk)] += 1
            names.setdefault(str(sk), (sp, fam or ""))
        else:
            a["none"] += 1
    used: Set[str] = set()
    states = []
    for rid, a in sorted(acc.items(), key=lambda kv: (regions[kv[0]]["country"], -kv[1]["n"], regions[kv[0]]["name"])):
        r = regions[rid]
        sp_rows = sorted(a["sp"].items(), key=lambda kv: (-kv[1], names[kv[0]][0]))
        used.update(k for k, _ in sp_rows)
        states.append({
            "code": r["key"], "iso": r["iso"], "name": r["name"], "type": r["type"], "country": r["country"],
            "occurrence_count": a["n"], "species_count": len(sp_rows),
            "threatened_species": sum(1 for k, _ in sp_rows if iucn_by_key.get(k, "") in threatened),
            "records_without_species": a["none"],
            "bbox": [round(v, 4) for v in a["bbox"]],
            "min_year": a["min"] or 0, "max_year": a["max"] or 0,
            "species": [[int(k) if k.isdigit() else k, n] for k, n in sp_rows],
        })
    species = {}
    for k in sorted(used):
        nm, fam = names[k]
        species[k] = [nm, fam] + ([iucn_by_key[k]] if iucn_by_key.get(k) else [])
    return {
        "schema": "basinmap-states/1",
        "release_version": version,
        "source": f"Natural Earth admin-1 v{NE_VERSION} (point in polygon) within GBIF countryCode",
        "citation": NE_CITATION,
        "note": ("A record's state or province is the Natural Earth first-level division of its own country "
                 "(GBIF countryCode) that contains it, or the nearest one within "
                 f"{near_km:g} km. Records further out, and countries Natural Earth files under another "
                 "country, are counted under no_state."),
        "assignment": stats,
        "species": species,
        "no_state": dict(sorted(no_state.items(), key=lambda kv: -kv[1])),
        "states": states,
    }


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    lk = sub.add_parser("lookup", help="Which division holds a point")
    lk.add_argument("--shp", type=Path, required=True)
    lk.add_argument("--lon", type=float, required=True)
    lk.add_argument("--lat", type=float, required=True)
    lk.add_argument("--country", required=True)
    lk.add_argument("--near-km", type=float, default=10.0)
    args = ap.parse_args(argv)
    regions, rings = load_regions(args.shp)
    which, stats = assign(regions, rings, [(args.lon, args.lat, args.country.upper())], args.near_km)
    print(json.dumps({"division": regions[which[0]] if which[0] >= 0 else None, "assignment": stats}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
