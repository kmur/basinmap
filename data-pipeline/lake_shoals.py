"""Shoals and banks inside a lake: places well off the shore that are much shallower than the water around them, from measured depths.

    python3 data-pipeline/lake_shoals.py WORK SOUNDINGS.shp bl-0003    # WORK/shoals-bl-0003.json, read by lake_life.py build
    python3 data-pipeline/lake_shoals.py WORK DEPTHS.tif[,MORE.tif] bl-0006 SURFACE    # SURFACE: what the file gives for the lake's surface, in meters

Ken, 2027-01-01: map them where data is available. Only soundings count, never a depth modeled from the land around the lake
(HydroLAKES, GLOBathy), and a shoal needs three of them: between soundings nothing is drawn. Lake Victoria: the 12,679 points of
journal.pone.0151272 (figshare 4017198, CC BY 4.0). Needs geopandas, scipy and the shapes of lake_life.py.

A depth map counts when its makers drew it from soundings (Lake Erie: NOAA, surface 0; Lake Baikal: the surveyed lakes in NOAA's
ETOPO 2022, surface 456). ETOPO is flat, so without depths, in Tanganyika, Malawi and Victoria. On a map the shallows that run on
to a shore are seen, and are no shoals. Depth maps need rasterio besides.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RULES = {"offShoreKm": 3, "shallowerM": 8, "deepestM": 40, "ringKm": [5, 15], "joinKm": 4, "soundings": 3}


def shoal_points(xy, depth, off_shore_km):
    """True for a sounding at least 8 m shallower than the median of those 5 to 15 km from it. xy in metres."""
    import numpy as np
    from scipy.spatial import cKDTree
    tree, near, far = cKDTree(xy), *(1000 * k for k in RULES["ringKm"])
    out, around = np.zeros(len(xy), bool), np.full(len(xy), np.nan)
    for i in np.flatnonzero((off_shore_km >= RULES["offShoreKm"]) & (depth <= RULES["deepestM"])):
        j = np.array(tree.query_ball_point(xy[i], far))
        j = j[np.hypot(*(xy[j] - xy[i]).T) >= near]
        if len(j) >= 8:
            around[i] = np.median(depth[j])
            out[i] = around[i] - depth[i] >= RULES["shallowerM"]
    return out, around


def groups(xy):
    """Points chained by less than 4 km."""
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree
    t = cKDTree(xy)
    return connected_components(t.sparse_distance_matrix(t, RULES["joinKm"] * 1000).tocsr(), directed=False)[1]


def apart(shallow, off_shore_km, cell_km2):
    """The numbered patches of a depth map's shallower cells that lie apart from every shore: never nearer than 1 km, in part 3 km off, 1 km2 or more."""
    import numpy as np
    from scipy import ndimage
    marks, n = ndimage.label(shallow, np.ones((3, 3)))
    return [q for q in (marks == i for i in range(1, n + 1)) if off_shore_km[q].min() >= 1 and off_shore_km[q].max() >= RULES["offShoreKm"] and q.sum() * cell_km2 >= 1]


def from_map(work: Path, files: list[str], lake_id: str, surface: float) -> None:
    import numpy as np
    import rasterio
    import shapely
    from lake_life import encode
    from rasterio.features import geometry_mask, shapes
    from rasterio.merge import merge
    from scipy import ndimage
    from scipy.spatial import cKDTree
    lake = shapely.from_wkb(json.loads((work / "lake-shapes.json").read_text())[lake_id]["lake"])
    high, at = merge([rasterio.open(f) for f in files], bounds=lake.bounds)
    high = high[0].astype(float)
    k = max(1, round(0.45 / (-at.e * 111.2)))  # cells of about 450 m, the median of the finer ones
    rows, cols = (n // k for n in high.shape)
    depth, at = surface - np.median(high[:rows * k, :cols * k].reshape(rows, k, cols, k), axis=(1, 3)), at * at.scale(k)
    dy, dx = -at.e * 111.2, at.a * 111.2 * np.cos(np.radians(lake.centroid.y))
    water = geometry_mask([lake], depth.shape, at, invert=True) & (depth > 0) & (depth < 2000)  # empty cells are far below
    off = ndimage.distance_transform_edt(np.pad(geometry_mask([lake], depth.shape, at, invert=True), 1), sampling=(dy, dx))[1:-1, 1:-1]
    y, x = np.nonzero(water)
    thin = (y % max(1, round(1 / dy)) == 0) & (x % max(1, round(1 / dx)) == 0)  # the water around: a point every km
    xy, deep = np.c_[x[thin] * dx, y[thin] * dy], depth[y[thin], x[thin]]
    tree, around = cKDTree(xy), np.full(depth.shape, np.nan)
    for i, j in zip(*np.nonzero(water & (depth <= RULES["deepestM"]))):
        p = np.array([j * dx, i * dy])
        near = np.array(tree.query_ball_point(p, RULES["ringKm"][1]), int)
        near = near[np.hypot(*(xy[near] - p).T) >= RULES["ringKm"][0]]
        if len(near) >= 8:
            around[i, j] = np.median(deep[near])
    out = []
    for q in apart(around - depth >= RULES["shallowerM"], off, dx * dy):
        ground = shapely.union_all([shapely.geometry.shape(g) for g, _ in shapes(q.astype("uint8"), mask=q, transform=at)])
        ground = shapely.simplify(ground.buffer(at.a).buffer(-at.a), at.a / 2)
        out.append({"shape": encode([p.exterior.coords for p in getattr(ground, "geoms", [ground])], 1000), "min": round(float(depth[q].min()), 1), "max": round(float(depth[q].max()), 1),
                    "around": round(float(np.median(around[q]))), "n": 0, "at": [round(ground.centroid.x, 3), round(ground.centroid.y, 3)], "km2": round(float(q.sum() * dx * dy))})
        print({k: v for k, v in out[-1].items() if k != "shape"})
    out.sort(key=lambda s: -s["km2"])
    (work / f"shoals-{lake_id}.json").write_text(json.dumps({"soundings": 0, "rules": RULES, "list": out}))


def main(work: Path, source: str, lake_id: str) -> None:
    import geopandas as gp
    import numpy as np
    import shapely
    from lake_life import encode
    lake = shapely.from_wkb(json.loads((work / "lake-shapes.json").read_text())[lake_id]["lake"])
    crs = f"+proj=aeqd +lat_0={lake.centroid.y} +lon_0={lake.centroid.x} +units=m"
    flat = gp.GeoSeries([lake], crs=4326).to_crs(crs).iloc[0]
    d = gp.read_file(source).to_crs(crs)
    d = d[shapely.contains_xy(flat, d.geometry.x, d.geometry.y)]
    xy, depth = np.c_[d.geometry.x, d.geometry.y], d.DEPTH.to_numpy(float)
    off = shapely.distance(flat.boundary, d.geometry.values) / 1000
    hit, around = shoal_points(xy, depth, off)
    xy, depth, around = xy[hit], depth[hit], around[hit]
    out = []
    which = groups(xy)
    for g in range(which.max() + 1):
        q = which == g
        if q.sum() < RULES["soundings"]:
            continue
        area = shapely.simplify(shapely.union_all(shapely.buffer(shapely.points(xy[q]), 1500)).buffer(700).buffer(-700), 150).intersection(flat)
        geo = gp.GeoSeries([area], crs=crs).to_crs(4326).iloc[0]
        out.append({"shape": encode([p.exterior.coords for p in getattr(geo, "geoms", [geo])], 1000), "min": round(float(depth[q].min()), 1), "max": round(float(depth[q].max()), 1),
                    "around": round(float(np.median(around[q]))), "n": int(q.sum()), "at": [round(geo.centroid.x, 3), round(geo.centroid.y, 3)], "km2": round(area.area / 1e6)})
        print({k: v for k, v in out[-1].items() if k != "shape"})
    out.sort(key=lambda s: -s["km2"])
    (work / f"shoals-{lake_id}.json").write_text(json.dumps({"soundings": int(len(d)), "rules": RULES, "list": out}))


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    if len(sys.argv) > 4:
        from_map(Path(sys.argv[1]), sys.argv[2].split(","), sys.argv[3], float(sys.argv[4]))
    else:
        main(Path(sys.argv[1]), sys.argv[2], sys.argv[3])
