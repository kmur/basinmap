"""Lakes whose shore moves with the season: how far the water reached for how many months of a year.

    python3 data-pipeline/lake_seasons.py WORK [ids]    # WORK/seasons-bl-0010.json, before lake_life.py shapes and build

Ken, 2027-01-01: some lakes "like lake chad should show variable levels and shorelines, especially if the variations are seasonal
and not historic"; "tonle sap is a good example". From JRC Global Surface Water 1.4 (Pekel and others 2016, free with credit):
the months of 2021 in which satellites saw open water on each cell of 30 m. So each shape is the land under water for at least that
many months, and the last one the water's reach that year. `ever`: water seen in at least 2 of 100 looks since 1984, which takes in
the larger lake of wet years. Water under reeds or flooded forest is not seen: the page says so. Only for registry lakes with
`seasons`: a box [west, south, east, north] and how far (km) water may lie from the lake and still be its own.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

SOURCE = "https://storage.googleapis.com/global-surface-water/downloads2021/{0}/{0}_{1}v1_4_2021.tif"
MONTHS = (12, 10, 8, 6, 5, 4, 3, 2, 1)
STEP = 4  # cells of 120 m


def tiles(box) -> list[str]:
    """Names of the 10 degree tiles of a box, by their northwest corners: 100E_20N."""
    w, s, e, n = box
    xs, ys = range(math.floor(w / 10) * 10, math.ceil(e / 10) * 10, 10), range(math.ceil(s / 10 + 1e-9) * 10, math.ceil(n / 10) * 10 + 1, 10)
    return [f"{abs(x)}{'E' if x >= 0 else 'W'}_{abs(y)}{'N' if y >= 0 else 'S'}" for y in ys for x in xs]


def seasons(lake, want: dict) -> dict:
    import numpy as np
    import rasterio
    import shapely
    from lake_life import encode
    from rasterio.features import rasterize, shapes
    from rasterio.merge import merge
    from scipy import ndimage

    def read(kind):
        res = 0.00025 * STEP
        a, at = merge([rasterio.open("/vsicurl/" + SOURCE.format(kind, t)) for t in tiles(want["box"])], bounds=want["box"], res=res)
        a = a[0].astype(int)
        return np.where(a > 100, 0, a), at
    year, at = read("seasonality")
    looks, _ = read("occurrence")
    cell = (at.a * 111.2) ** 2 * math.cos(math.radians((want["box"][1] + want["box"][3]) / 2))
    home = rasterize([lake], year.shape, transform=at).astype(bool)

    def own(wet, seed):  # one water with the lake, over gaps of up to 360 m (reeds, dikes)
        marks, _ = ndimage.label(ndimage.binary_dilation(wet, iterations=2), np.ones((3, 3)))
        keep = np.unique(marks[seed & (marks > 0)])
        return wet & np.isin(marks, keep)

    def drawn(wet):
        calm = ndimage.binary_closing(ndimage.median_filter(wet.astype("uint8"), 3).astype(bool), iterations=1)
        g = shapely.union_all([shapely.geometry.shape(q) for q, _ in shapes(calm.astype("uint8"), mask=calm, transform=at)])
        g = shapely.simplify(g, at.a * 2.5)
        parts = [shapely.Polygon(p.exterior, [r for r in p.interiors if shapely.Polygon(r).area * 12300 > 2]) for p in getattr(g, "geoms", [g]) if p.area * 12300 > want.get("leastKm2", 2)]
        return shapely.make_valid(shapely.MultiPolygon(parts))
    reach = ndimage.distance_transform_edt(~home) * at.a * 111.2 <= want["km"]
    full = own((year >= 1) & reach, home & (year >= 12))
    out, whole = [], None
    for m in MONTHS:
        wet = full & (year >= m)
        g = drawn(wet)
        whole = g if whole is None else shapely.union(whole, g)
        out.append([m, round(float(wet.sum() * cell)), encode([r.coords for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" for r in (p.exterior, *p.interiors)], 1000)])
    ever = own((looks >= 2) & reach, home & (year >= 12))
    g = drawn(ever)
    return {"year": 2021, "months": out, "ever": [round(float(ever.sum() * cell)), encode([p.exterior.coords for p in getattr(g, "geoms", [g]) if p.area * 12300 > 8], 1000)], "reach": shapely.to_wkb(whole, hex=True)}


if __name__ == "__main__":
    import pyogrio
    import shapely
    from lake_life import registry
    work, *ids = sys.argv[1:]
    for lk in registry()["lakes"]:
        if lk.get("seasons") and (not ids or lk["id"] in ids):
            g = pyogrio.read_dataframe(Path(work) / "LakeATLAS_v10.gdb", layer="LakeATLAS_v10_pol", columns=["Hylak_id"], where=f"Hylak_id = {lk['hylak'][0]}").geometry.iloc[0]
            doc = seasons(shapely.make_valid(g), lk["seasons"])
            (Path(work) / f"seasons-{lk['id']}.json").write_text(json.dumps(doc, separators=(",", ":")))
            print(lk["name"], [(m, k, len(t)) for m, k, t in doc["months"]], "ever", doc["ever"][0], len(doc["ever"][1]))
