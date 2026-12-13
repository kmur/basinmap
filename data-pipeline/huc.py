#!/usr/bin/env python3
"""USGS HUC-8 watersheds as a cross-reference for US basins (2026-12-13).

The USGS Watershed Boundary Dataset (WBD, public domain) divides the United States into about 2,300 8-digit
hydrologic units (HUC-8, "subbasins"). basinmap.org keeps HydroBASINS as its only analysis unit: species
counts and BasinATLAS values stay on HydroBASINS polygons. This module only says which HUC-8s each
HydroBASINS basin overlaps, and by how much, so US basin cards and reports can name them.

Three steps, run by the "Build HUC-8 cross-reference" workflow, not by map builds (one shared set of files for
every map; HydroBASINS ids are the same in all of them):

    python3 huc.py fetch --out huc8.geojson
        HUC-8 polygons from the USGS WBD map service (layer 4), simplified by the service, in pages.
    python3 huc.py crosswalk --units huc8.geojson --hydrobasins hybas_na_lev06_v1c.zip hybas_ar_lev06_v1c.zip \
        --level 6 --out l06.json
        Each basin's share in each HUC-8, by sampling points inside the basin (about 150 per basin).
    python3 huc.py units --units huc8.geojson --out units.json
        Codes, names, states and extents, for labels and search.
    python3 huc.py tiles --units huc8.geojson --out huc8.pmtiles
        Outlines as vector tiles (layer "huc8": huc8, name), zoom 3-8; the map overzooms beyond.

Overlap shares are estimates from the sample (whole percent); shares under MIN_PCT are left out unless a basin
has nothing else, and at most MAX_UNITS are kept per basin, largest first.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hydrobasins import BasinIndex, geometry_bbox, load_hydrobasins, point_in_geometry  # noqa: E402

SERVICE = "https://hydro.nationalmap.gov/arcgis/rest/services/wbd/MapServer/4/query"
SOURCE = {
    "name": "USGS Watershed Boundary Dataset (WBD), 8-digit hydrologic units",
    "url": "https://www.usgs.gov/national-hydrography/watershed-boundary-dataset",
    "licence": "public domain (U.S. Geological Survey)",
}
UNITS_SCHEMA = "basinmap-huc8-units/1"
CROSSWALK_SCHEMA = "basinmap-huc8-crosswalk/1"
SAMPLES = 150
MIN_PCT = 5
MAX_UNITS = 4


# --- fetch -------------------------------------------------------------------------------------------

def fetch_units(out: Path, page: int = 250, offset_deg: float = 0.002, opener=urllib.request.urlopen,
                pause: float = 0.5, log=print, attempts: int = 6, min_page: int = 25) -> int:
    """All HUC-8 polygons as GeoJSON (huc8, name, states, areasqkm), simplified to about 200 m by the service.

    The service sometimes answers 504 (gateway time-out) on large pages: after ``attempts`` failures the page
    size is halved (down to ``min_page``) and the same offset is tried again; waits grow to 30 s."""
    feats: List[Dict[str, Any]] = []
    start = 0
    size = page
    while True:
        doc = None
        while doc is None:
            q = urllib.parse.urlencode({
                "where": "1=1", "outFields": "huc8,name,states,areasqkm", "returnGeometry": "true", "outSR": "4326",
                "maxAllowableOffset": offset_deg, "geometryPrecision": 5, "orderByFields": "huc8",
                "resultOffset": start, "resultRecordCount": size, "f": "geojson",
            })
            for attempt in range(attempts):
                try:
                    with opener(f"{SERVICE}?{q}", timeout=180) as resp:
                        doc = json.loads(resp.read().decode("utf-8"))
                    break
                except Exception as err:  # 504s and network hiccups: retry with backoff
                    log(f"HUC-8 page at {start} ({size} units): {err} (attempt {attempt + 1})")
                    time.sleep(min(30, 2 ** attempt) if pause else 0)
            if doc is None:
                if size <= min_page:
                    raise RuntimeError(f"could not fetch HUC-8 page at offset {start}")
                size = max(min_page, size // 2)
                log(f"HUC-8: smaller pages ({size}) from offset {start}")
        got = [f for f in doc.get("features", []) if f.get("geometry")]
        feats.extend(got)
        log(f"HUC-8: {len(feats)} units")
        more = doc.get("exceededTransferLimit") or (doc.get("properties") or {}).get("exceededTransferLimit")
        if not doc.get("features") or (len(doc.get("features", [])) < size and not more):
            break
        start += len(doc.get("features", []))
        time.sleep(pause)
    out.write_text(json.dumps({"type": "FeatureCollection", "retrieved": dt.date.today().isoformat(), "features": feats},
                              separators=(",", ":")), "utf-8")
    return len(feats)


def load_units(path: Path) -> List[Dict[str, Any]]:
    """HUC-8 features with a valid 8-digit code, one per code (the first wins)."""
    doc = json.loads(path.read_text("utf-8"))
    seen, out = set(), []
    for f in doc.get("features", []):
        p = f.get("properties") or {}
        code = str(p.get("huc8") or "").strip()
        if len(code) != 8 or not code.isdigit() or code in seen or not f.get("geometry"):
            continue
        seen.add(code)
        out.append({"type": "Feature", "properties": {"huc8": code, "name": str(p.get("name") or "").strip(),
                    "states": str(p.get("states") or "").strip(), "areasqkm": p.get("areasqkm")}, "geometry": f["geometry"]})
    return out


# --- crosswalk ---------------------------------------------------------------------------------------

def sample_points(geometry: Dict[str, Any], n: int = SAMPLES) -> List[Tuple[float, float]]:
    """About ``n`` points on a regular grid inside the polygon (finer grids for thin shapes); at least the bbox
    centre's nearest inside point, so small basins still count."""
    bb = geometry_bbox(geometry)
    w, h = max(bb[2] - bb[0], 1e-6), max(bb[3] - bb[1], 1e-6)
    step = math.sqrt(w * h / max(n, 1))
    pts: List[Tuple[float, float]] = []
    for _ in range(4):
        pts = []
        y = bb[1] + step / 2
        while y < bb[3]:
            x = bb[0] + step / 2
            while x < bb[2]:
                if point_in_geometry(x, y, geometry):
                    pts.append((x, y))
                x += step
            y += step
        if len(pts) >= n // 3:
            break
        step /= 2
    if not pts:
        cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
        pts = [(cx, cy)]
    return pts


def shares(hits: Iterable[Optional[str]], total: int) -> List[List[Any]]:
    """[[huc8, whole percent of the sample], ...] largest first; small ones left out unless nothing else."""
    counts: Dict[str, int] = {}
    for h in hits:
        if h:
            counts[h] = counts.get(h, 0) + 1
    if not counts or total <= 0:
        return []
    rows = sorted(([k, max(1, round(100 * v / total))] for k, v in counts.items()), key=lambda r: (-r[1], r[0]))
    kept = [r for r in rows if r[1] >= MIN_PCT] or rows[:1]
    return kept[:MAX_UNITS]


def crosswalk(basins: Sequence[Dict[str, Any]], units: Sequence[Dict[str, Any]], n: int = SAMPLES, log=print) -> Dict[str, List[List[Any]]]:
    """HYBAS_ID -> HUC-8 shares, for basins with any sample point inside a HUC-8."""
    index = BasinIndex(list(units), cell_deg=0.25)
    out: Dict[str, List[List[Any]]] = {}
    done = 0
    for f in basins:
        bb = geometry_bbox(f["geometry"])
        # quick skip: no HUC-8 near the basin's box (most of Canada, Mexico and the rest of the region)
        c = index.cell
        near = any(index.grid.get((gx, gy)) for gx in range(int(math.floor(bb[0] / c)), int(math.floor(bb[2] / c)) + 1)
                   for gy in range(int(math.floor(bb[1] / c)), int(math.floor(bb[3] / c)) + 1))
        if not near:
            continue
        pts = sample_points(f["geometry"], n)
        hits = []
        for x, y in pts:
            i = index.lookup(x, y)
            hits.append(units[i]["properties"]["huc8"] if i is not None else None)
        rows = shares(hits, len(pts))
        if rows:
            out[str(f["properties"].get("hybas_id"))] = rows
        done += 1
        if done % 500 == 0:
            log(f"crosswalk: {done} basins near HUC-8s, {len(out)} with HUC-8s")
    return out


def units_doc(units: Sequence[Dict[str, Any]], retrieved: str) -> Dict[str, Any]:
    """Codes -> [name, states, [w, s, e, n], km²], for labels and search."""
    table = {}
    for f in units:
        p = f["properties"]
        bb = [round(v, 4) for v in geometry_bbox(f["geometry"])]
        area = p.get("areasqkm")
        table[p["huc8"]] = [p["name"], p["states"], bb, round(float(area)) if isinstance(area, (int, float)) else None]
    return {"schema": UNITS_SCHEMA, "source": {**SOURCE, "retrieved": retrieved}, "columns": ["name", "states", "bbox", "area_km2"],
            "units": dict(sorted(table.items()))}


def crosswalk_doc(level: int, rows: Dict[str, List[List[Any]]], retrieved: str) -> Dict[str, Any]:
    return {"schema": CROSSWALK_SCHEMA, "level": level, "source": {**SOURCE, "retrieved": retrieved},
            "note": f"Share of each HydroBASINS basin in each HUC-8, whole percent, from about {SAMPLES} sample points per basin; "
                    f"shares under {MIN_PCT}% left out unless nothing else, at most {MAX_UNITS} per basin.",
            "basins": dict(sorted(rows.items()))}


def build_tiles(units: Sequence[Dict[str, Any]], out: Path, min_zoom: int = 3, max_zoom: int = 8) -> Dict[str, int]:
    """HUC-8 polygons as a PMTiles archive (MVT layer "huc8", properties huc8 and name), simplified per zoom."""
    import gzip
    from collections import defaultdict
    from hydrobasins import iter_polygons, simplify_geometry
    from pmtiles_writer import DEFAULT_EXTENT, GEOM_POLYGON, encode_mvt_tile, project_polygon_to_tile, write_pmtiles
    from release_tiling import tile_range

    bboxes = [geometry_bbox(f["geometry"]) for f in units]
    tiles: Dict[Tuple[int, int, int], bytes] = {}
    for z in range(min_zoom, max_zoom + 1):
        tol = 1.0 * 360.0 / (512.0 * (1 << z))
        per: Dict[Tuple[int, int], List[Dict[str, Any]]] = defaultdict(list)
        for i, f in enumerate(units):
            geom = simplify_geometry(f["geometry"], tol)
            x0, x1, y0, y1 = tile_range(bboxes[i], z)
            for tx in range(x0, x1 + 1):
                for ty in range(y0, y1 + 1):
                    rings, exterior = [], []
                    for poly in iter_polygons(geom):
                        if not poly:
                            continue
                        outer = project_polygon_to_tile(poly[0], z, tx, ty, DEFAULT_EXTENT)
                        if outer is None:
                            continue
                        rings.append(outer)
                        exterior.append(True)
                        for hole in poly[1:]:
                            ph = project_polygon_to_tile(hole, z, tx, ty, DEFAULT_EXTENT)
                            if ph is not None:
                                rings.append(ph)
                                exterior.append(False)
                    if rings:
                        per[(tx, ty)].append({"id": i + 1, "geom_type": GEOM_POLYGON, "exterior": exterior, "geometry": rings,
                                              "properties": {"huc8": f["properties"]["huc8"], "name": f["properties"]["name"]}})
        for (tx, ty), feats in per.items():
            tiles[(z, tx, ty)] = gzip.compress(encode_mvt_tile({"huc8": feats}), mtime=0)
    xs = [b[0] for b in bboxes] + [b[2] for b in bboxes]
    ys = [b[1] for b in bboxes] + [b[3] for b in bboxes]
    bounds = [max(-180.0, min(xs)), max(-85.0, min(ys)), min(180.0, max(xs)), min(85.0, max(ys))]
    meta = {"name": "USGS HUC-8 outlines", "attribution": SOURCE["name"] + ", " + SOURCE["licence"],
            "vector_layers": [{"id": "huc8", "fields": {"huc8": "String", "name": "String"}, "minzoom": min_zoom, "maxzoom": max_zoom}]}
    return write_pmtiles(out, tiles, meta, min_zoom, max_zoom, bounds, [-98.5, 39.5], center_zoom=min_zoom, tiles_precompressed=True)


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("fetch", help="Download HUC-8 polygons from the USGS WBD service")
    s.add_argument("--out", type=Path, required=True)
    s = sub.add_parser("crosswalk", help="HydroBASINS basin -> HUC-8 shares")
    s.add_argument("--units", type=Path, required=True)
    s.add_argument("--hydrobasins", type=Path, nargs="+", required=True)
    s.add_argument("--level", type=int, required=True)
    s.add_argument("--samples", type=int, default=SAMPLES)
    s.add_argument("--out", type=Path, required=True)
    s = sub.add_parser("tiles", help="HUC-8 outlines as a PMTiles archive")
    s.add_argument("--units", type=Path, required=True)
    s.add_argument("--out", type=Path, required=True)
    s.add_argument("--min-zoom", type=int, default=3)
    s.add_argument("--max-zoom", type=int, default=8)
    s = sub.add_parser("units", help="HUC-8 codes, names, states and extents")
    s.add_argument("--units", type=Path, required=True)
    s.add_argument("--out", type=Path, required=True)
    a = ap.parse_args(argv)
    if a.cmd == "fetch":
        n = fetch_units(a.out)
        print(f"wrote {n} HUC-8 units to {a.out}")
        return 0 if n else 1
    retrieved = json.loads(a.units.read_text("utf-8")).get("retrieved") or dt.date.today().isoformat()
    units = load_units(a.units)
    if a.cmd == "tiles":
        stats = build_tiles(units, a.out, a.min_zoom, a.max_zoom)
        print(f"wrote {a.out}: {stats}")
        return 0
    if a.cmd == "units":
        a.out.write_text(json.dumps(units_doc(units, retrieved), separators=(",", ":")), "utf-8")
        print(f"wrote {len(units)} units to {a.out}")
        return 0
    basins: List[Dict[str, Any]] = []
    for p in a.hydrobasins:
        basins.extend(load_hydrobasins(p))
    rows = crosswalk(basins, units, a.samples)
    a.out.write_text(json.dumps(crosswalk_doc(a.level, rows, retrieved), separators=(",", ":")), "utf-8")
    print(f"wrote {len(rows)} basins with HUC-8s (of {len(basins)}) to {a.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
