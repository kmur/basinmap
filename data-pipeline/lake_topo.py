"""The crater of a crater lake: contour lines, the edge of the land that drains to the lake, and a cut through both.

    python3 data-pipeline/lake_topo.py WORK [ids]    # WORK/topo-bl-0005.json, read by lake_life.py build

Ken, 2027-01-01: crater lakes are poor examples of rivers in and out; show how cut off they are, as on a topographic map.
Heights: Copernicus DEM GLO-30, a cell of about 30 m, from the open bucket copernicus-dem-30m. It measures the top of the
forest, not the ground, so heights are good to some 10 m and the lines are drawn from slightly smoothed heights. The edge
comes from the unsmoothed ones: each cell drains over the lowest way out, to the lake or off the map (`drains_to`).
Needs lake-shapes.json (lake_life.py shapes), rasterio, scipy, contourpy and shapely.
"""
from __future__ import annotations

import heapq
import json
import math
import sys
from pathlib import Path

TILE = "/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif"


def drains_to(high, lake):
    """True for a cell whose water reaches the lake before the edge of the map (priority flood from both)."""
    rows, cols = len(high), len(high[0])
    mine = [[None] * cols for _ in range(rows)]
    heap = []
    for i in range(rows):
        for j in range(cols):
            if lake[i][j] or i in (0, rows - 1) or j in (0, cols - 1):
                mine[i][j] = bool(lake[i][j])
                heapq.heappush(heap, (float(high[i][j]), not lake[i][j], i, j))
    while heap:
        h, _, i, j = heapq.heappop(heap)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                y, x = i + a, j + b
                if 0 <= y < rows and 0 <= x < cols and mine[y][x] is None:
                    mine[y][x] = mine[i][j]
                    heapq.heappush(heap, (max(h, float(high[y][x])), not mine[i][j], y, x))
    return mine


def topo(lake) -> dict:
    import contourpy
    import numpy as np
    import rasterio
    import shapely
    from lake_life import encode
    from rasterio.features import rasterize, shapes
    from rasterio.merge import merge
    from scipy import ndimage
    w, s, e, n = lake.bounds
    size, lon, lat = max(e - w, n - s), (w + e) / 2, (s + n) / 2
    half = max(0.02, 2 * size)
    box = (lon - half, lat - half, lon + half, lat + half)
    names = [f"Copernicus_DSM_COG_10_{'N' if y >= 0 else 'S'}{abs(y):02d}_00_{'E' if x >= 0 else 'W'}{abs(x):03d}_00_DEM" for y in range(math.floor(box[1]), math.floor(box[3]) + 1) for x in range(math.floor(box[0]), math.floor(box[2]) + 1)]
    high, at = merge([rasterio.open(TILE.format(f)) for f in names], bounds=box)
    high = high[0].astype(float)
    water = rasterize([lake], high.shape, transform=at).astype(bool)
    level = float(np.median(high[water]))
    ky, kx = -at.e * 111.2, at.a * 111.2 * math.cos(math.radians(lat))
    mine = np.array(drains_to(np.where(water, level, high), water))
    smooth = np.where(water, level, ndimage.gaussian_filter(high, 1.2))
    mine = ndimage.binary_opening(mine, iterations=1) | water  # a cell's width of stray slopes is not the crater
    marks, _ = ndimage.label(mine)
    mine = ndimage.binary_fill_holes(marks == marks[water][0])
    g = max((shapely.geometry.shape(q) for q, _ in shapes(mine.astype("uint8"), mask=mine, transform=at)), key=lambda q: q.area)
    rim = np.array(shapely.simplify(shapely.Polygon(g.exterior).buffer(at.a * 1.5).buffer(-at.a * 1.5), at.a * 0.7).exterior.coords)
    along = smooth[tuple(np.clip(((rim[:, 1] - at.f) / at.e).astype(int), 0, high.shape[0] - 1) if k == 0 else np.clip(((rim[:, 0] - at.c) / at.a).astype(int), 0, high.shape[1] - 1) for k in (0, 1))]
    xs, ys = at.c + at.a * (np.arange(high.shape[1]) + 0.5), at.f + at.e * (np.arange(high.shape[0]) + 0.5)
    step, big = 10 if half < 0.03 else 20 if half < 0.2 else 50, half >= 0.2  # a hollow as wide as Taal's: fewer and coarser lines
    soft = np.where(water, level, ndimage.gaussian_filter(high, 4)) if big else smooth
    gen, lines = contourpy.contour_generator(xs, ys, soft), []
    for h in range(math.ceil(soft.min() / step) * step, int(soft.max()) + 1, step):
        keep = [shapely.simplify(shapely.LineString(c), at.a * (2 if big else 0.35)).coords for c in gen.lines(h) if len(c) > (90 if big else 12)]
        if keep:
            lines.append([h, encode(keep, 10000)])
    row = int((lat - at.f) / at.e)
    cut = [round(float(v)) for v in smooth[row]]
    inside = np.flatnonzero(water[row])
    crater = np.flatnonzero(mine[row])
    return {"step": step, "box": [round(v, 4) for v in box], "lines": lines, "rim": encode([rim], 10000), "level": round(level), "low": round(float(along.min())), "high": round(float(along.max())),
            "km2": round(float((mine & ~water).sum() * ky * kx), 1), "water": round(float(water.sum() * ky * kx), 1), "cut": {"km": round(kx, 5), "z": cut, "lake": [int(inside[0]), int(inside[-1])], "rim": [int(crater[0]), int(crater[-1])], "lat": round(lat, 4)}}


if __name__ == "__main__":
    import shapely
    from lake_life import registry
    work, *ids = sys.argv[1:]
    shape = json.loads((Path(work) / "lake-shapes.json").read_text())
    for lk in registry()["lakes"]:
        if lk.get("catchment") == "crater" and (not ids or lk["id"] in ids):
            doc = topo(shapely.from_wkb(shape[lk["id"]]["lake"]))
            (Path(work) / f"topo-{lk['id']}.json").write_text(json.dumps(doc, separators=(",", ":")))
            print(lk["name"], {k: v for k, v in doc.items() if k not in ("lines", "rim", "cut")}, len(doc["lines"]), "heights,", len(json.dumps(doc)) // 1024, "KB", doc["cut"]["lake"], doc["cut"]["rim"])
