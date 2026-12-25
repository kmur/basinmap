#!/usr/bin/env python3
"""Outlines for the small maps of the river and place pages (src/frontend/minimap.ts).

    python3 data-pipeline/place_shapes.py WORK

WORK/dl holds the HydroBASINS zips of levels 3 and 6 (basin_names_inputs.py fetches them) and Natural Earth's
ne_10m_admin_0_countries, ne_10m_admin_0_map_units and ne_10m_admin_1_states_provinces as GeoJSON (v5.1.2).
Writes two files in src/frontend/data, one shape a line, "<key>\\t<rings>": basin-shapes.txt (key: Pfafstetter code and
HYBAS_ID) and country-shapes.txt (key: a country's ISO code or a state's code, as admin1.py makes them).
scripts/build_dist.py cuts them into small files. The rings are separated by spaces, after the number of units
to a degree; each is an encoded polyline (Google's scheme, latitude first) in those units. The shapes are simplified for a picture of about 350 pixels: do not
measure or test points with them. Needs shapely. Takes about a minute.
"""

from __future__ import annotations

import collections
import json
import math
import struct
import sys
import zipfile
from pathlib import Path

import shapely
from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

from admin1 import STATE_KEY, read_dbf

DATA = Path(__file__).resolve().parents[1] / "src/frontend/data"
REGIONS = ("af", "ar", "as", "au", "eu", "gr", "na", "sa", "si")
PIXELS = {"basin": 170, "country": 340}  # the shape's longer side in the picture, about: finer detail is left out


def encode(ring, units: int) -> str:
    """A ring as an encoded polyline: differences from point to point, in parts of a degree."""
    out, was = [], (0, 0)
    for lon, lat in ring:
        at = (round(lat * units), round(lon * units))
        if at == was:
            continue
        for v, w in zip(at, was):
            d = v - w
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20:
                out.append(chr((0x20 | (d & 0x1F)) + 63))
                d >>= 5
            out.append(chr(d + 63))
        was = at
    return "".join(out)


def rings_of(geom, kind: str, least=0.0004, most=60) -> str:
    """The outer rings worth drawing, the largest first. Holes are left out unless they would show."""
    parts = [g for g in shapely.get_parts(geom) if g.geom_type == "Polygon" and g.area > 0]
    if not parts:
        return ""
    parts.sort(key=lambda g: -g.area)
    # the size of the main mass, so that a far island does not make the mainland coarse
    x0, y0, x1, y1 = parts[0].bounds
    step = max((x1 - x0) * math.cos(math.radians((y0 + y1) / 2)), y1 - y0) / PIXELS[kind]
    units = max(10, math.ceil(1.6 / step))
    out = [str(units)]
    for g in parts[:most]:
        if g.area < parts[0].area * least:
            break
        s = g.simplify(step)
        rings = [s.exterior, *(h for h in s.interiors if Polygon(h).area > parts[0].area * 0.002)]
        out += [encode(r.coords[:-1], units) for r in rings if len(r.coords) > 3]
    return " ".join(out)


def shapefile(path: Path):
    """(attributes, geometry) of a zipped polygon shapefile; an even-odd reading of its rings."""
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.endswith(".shp"))
        data, rows = z.read(name), read_dbf(z.read(name[:-4] + ".dbf"))
    pos, i = 100, 0
    while pos < len(data):
        size = struct.unpack(">i", data[pos + 4:pos + 8])[0] * 2
        rec = data[pos + 8:pos + 8 + size]
        pos += 8 + size
        n_parts, n_points = struct.unpack("<2i", rec[36:44])
        starts = [*struct.unpack(f"<{n_parts}i", rec[44:44 + 4 * n_parts]), n_points]
        flat = struct.unpack(f"<{2 * n_points}d", rec[44 + 4 * n_parts:44 + 4 * n_parts + 16 * n_points])
        pts = list(zip(flat[::2], flat[1::2]))
        outer, holes = [], []
        for a, b in zip(starts, starts[1:]):
            ring = pts[a:b]
            turn = sum((x2 - x1) * (y2 + y1) for (x1, y1), (x2, y2) in zip(ring, ring[1:]))
            (outer if turn > 0 else holes).append(ring)  # clockwise rings are outer ones
        geom = unary_union([shapely.make_valid(Polygon(r)) for r in outer if len(r) > 3])
        if holes:
            geom = geom.difference(unary_union([shapely.make_valid(Polygon(r)) for r in holes if len(r) > 3]))
        yield rows[i], geom
        i += 1


def basins(work: Path) -> dict:
    out = {}
    for level in ("03", "06"):
        for r in REGIONS:
            for row, geom in shapefile(work / f"dl/hybas_{r}_lev{level}_v1c.zip"):
                rings = rings_of(geom, "basin", 0.01, 12)
                if rings:
                    out[f"{row['PFAF_ID'].split('.')[0]} {row['HYBAS_ID'].split('.')[0]}"] = rings
    return out


def features(path: Path):
    for f in json.loads(path.read_text(encoding="utf-8"))["features"]:
        if f["geometry"]:
            yield {k.lower(): v for k, v in f["properties"].items()}, shapely.make_valid(shape(f["geometry"]))


def countries(work: Path) -> dict:
    """Countries by ISO code. Overseas parts with a code of their own (French Guiana, Svalbard) are taken out of theirs."""
    whole, apart = collections.defaultdict(list), collections.defaultdict(list)
    for p, g in features(work / "dl/ne_10m_admin_0_countries.geojson"):
        if len(str(p.get("iso_a2_eh"))) == 2:
            whole[p["iso_a2_eh"]].append(g)
    states, seen = {}, collections.Counter()
    rows = list(features(work / "dl/ne_10m_admin_1_states_provinces.geojson"))
    for p, _ in rows:
        seen[str(p.get("iso_3166_2") or "").strip()] += 1
    for p, g in rows:
        iso = str(p.get("iso_3166_2") or "").strip()
        key = iso if seen[iso] == 1 and STATE_KEY.match(iso) else str(p.get("adm1_code") or "")
        if STATE_KEY.match(key):
            states[key] = g
    for p, g in features(work / "dl/ne_10m_admin_0_map_units.geojson"):
        code = str(p.get("iso_a2_eh"))
        if len(code) == 2 and code not in whole:
            apart[code].append(g)
    taken = unary_union([g for gs in apart.values() for g in gs]).buffer(0.01)
    out = {}
    for code, gs in whole.items():
        g = unary_union(gs)
        out[code] = rings_of(g.difference(taken) if g.intersects(taken) else g, "country")
    for code, gs in apart.items():
        out[code] = rings_of(unary_union(gs), "country")
    for key, g in states.items():
        out[key] = rings_of(g, "country", 0.002, 25)
    return {k: v for k, v in out.items() if v}


def write(name: str, shapes: dict) -> None:
    path = DATA / name
    path.write_text("".join(f"{k}\t{v}\n" for k, v in sorted(shapes.items())), encoding="utf-8")
    print(f"{name}: {len(shapes):,} shapes, {path.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    write("country-shapes.txt", countries(Path(sys.argv[1])))
    write("basin-shapes.txt", basins(Path(sys.argv[1])))
