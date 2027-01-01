"""Shoals and banks inside a lake: places well off the shore that are much shallower than the water around them, from measured depths.

    python3 data-pipeline/lake_shoals.py WORK SOUNDINGS.shp bl-0003    # WORK/shoals-bl-0003.json, read by lake_life.py build

Ken, 2027-01-01: map them where data is available. Only soundings count, never a depth modeled from the land around the lake
(HydroLAKES, GLOBathy), and a shoal needs three of them: between soundings nothing is drawn. Lake Victoria: the 12,679 points of
journal.pone.0151272 (figshare 4017198, CC BY 4.0). Needs geopandas, scipy and the shapes of lake_life.py.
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
    main(Path(sys.argv[1]), sys.argv[2], sys.argv[3])
