#!/usr/bin/env python3
"""Read the dots off the maps of an old atlas: Forbes & Richardson, "Maps Showing Distribution of Illinois Fishes" (1908).

2026-12-26. For the story map-illinois. Each page is fetched from the Biodiversity Heritage Library's open bucket (item
51920, public domain), the county lines of Illinois are fitted to the printed lines (a polyconic projection with a cubic
correction, robust least squares on the distance to the nearest dark pixel), and the printed dots are found by covering the
dark blobs with disks of the printed size. Map N of the atlas is page image 2N + 5.

Check: the book gives 161 places for the common shiner (map 41), 160 for the stoneroller (23) and 94 for the hogsucker (19);
this finds 159, 166 and 94. Map 4, the places searched, has 473 ("more than 450"). Lines fit to about 2 pixels (half a
kilometre); a dot is 6 km wide as printed. Dots printed over each other are partly lost.

    python3 atlas_1908.py --map 49 --out bigeye-chub-1908.json     (needs numpy, scipy, Pillow)
"""
import argparse
import collections
import io
import json
import urllib.request

import numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.optimize import least_squares
from scipy.signal import fftconvolve

PAGE = "https://bhl-open-data.s3.amazonaws.com/web/fishesofillinois00forbe/fishesofillinois00forbe_{:04d}_full.webp"
COUNTIES = "https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json"  # US Census, public domain
LON0, LAT0 = -89.3, 39.8
CORNER = (-90.64, 42.508)  # north-west corner of the state, near pixel (805, 540) on every page
PIXELS_PER_DEGREE = 454


def fetch(url):
    with urllib.request.urlopen(url, timeout=120) as r:
        return r.read()


def project(lon, lat):
    r = np.pi / 180
    return (lon - LON0) * np.cos(lat * r), -(lat - LAT0 + (lon - LON0) ** 2 * np.sin(lat * r) * np.cos(lat * r) * r / 2)


def basis(lon, lat):
    x, y = project(lon, lat)
    x, y = x / 2, y / 2.8
    return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3], 1)


def county_lines(geojson):
    """Points every 0.01 degree along the county borders of Illinois."""
    out = []
    for f in geojson["features"]:
        if f["id"][:2] != "17":
            continue
        g = f["geometry"]
        for polygon in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
            ring = np.array(polygon[0])
            for (x0, y0), (x1, y1) in zip(ring[:-1], ring[1:]):
                n = max(1, int(np.hypot(x1 - x0, y1 - y0) / 0.01))
                out += [(x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n) for t in range(n)]
    return np.array(out)


def fit(dark, lines):
    """Coefficients (x, y) that lay the county lines on the printed ones, and the median distance in pixels."""
    far = ni.distance_transform_edt(~dark).astype(np.float32)
    h, w = far.shape
    b = basis(lines[:, 0], lines[:, 1])
    px, py = project(lines[:, 0], lines[:, 1])
    cx, cy = project(*CORNER)
    best = None
    for dx in range(-90, 91, 15):
        for dy in range(-90, 111, 15):
            for k in (0.97, 1, 1.03):
                x = 805 + dx + PIXELS_PER_DEGREE * k * (px - cx)
                y = 540 + dy + PIXELS_PER_DEGREE * k * (py - cy)
                inside = (x > 0) & (x < w - 1) & (y > 0) & (y < h - 1)
                d = np.where(inside, far[np.clip(y, 0, h - 1).astype(int), np.clip(x, 0, w - 1).astype(int)], 40)
                cost = np.minimum(d, 25).mean()
                if best is None or cost < best[0]:
                    best = (cost, x, y)
    ax, ay = (np.linalg.lstsq(b, v, rcond=None)[0] for v in best[1:])

    def distance(p, n):
        return ni.map_coordinates(far, [b[:, :n] @ p[n:], b[:, :n] @ p[:n]], order=1, mode="nearest")

    for n, scale in ((3, 12), (3, 6), (6, 5), (10, 4), (10, 2.5)):
        r = least_squares(distance, np.r_[ax[:n], ay[:n]], args=(n,), loss="cauchy", f_scale=scale, diff_step=1e-4, max_nfev=25)
        ax, ay = np.zeros(10), np.zeros(10)
        ax[:n], ay[:n] = r.x[:n], r.x[n:]
    return ax, ay, float(np.median(distance(np.r_[ax, ay], 10)))


def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y <= r * r).astype(np.float32)


def find_dots(mask, inner, threshold, radius, spacing, new=0.22):
    """Cover the dark blobs with disks of the printed radius: each new disk must explain a share of what is left."""
    core = fftconvolve(mask.astype(np.float32), disk(inner) / disk(inner).sum(), mode="same") >= threshold
    label, _ = ni.label(ni.binary_dilation(core))
    whole, found = disk(radius), []
    for i, (sy, sx) in enumerate(ni.find_objects(label)):
        y0, x0 = max(0, sy.start - radius - 3), max(0, sx.start - radius - 3)
        cut = np.s_[y0:sy.stop + radius + 3, x0:sx.stop + radius + 3]
        dark = mask[cut].astype(np.float32)
        free = core[cut] & (label[cut] == i + 1)
        left = ni.binary_opening(dark > 0, structure=disk(max(3, inner // 2)) > 0).astype(np.float32)
        yy, xx = np.ogrid[:dark.shape[0], :dark.shape[1]]
        while True:
            gain = fftconvolve(left, whole, mode="same")
            score = np.where(free, gain + 0.3 * fftconvolve(dark, whole, mode="same"), -1)
            y, x = np.unravel_index(np.argmax(score), score.shape)
            if not free[y, x] or gain[y, x] < new * whole.sum():
                break
            found.append((x + x0, y + y0))
            near = (yy - y) ** 2 + (xx - x) ** 2
            left[near <= (radius + 1) ** 2] = 0
            free &= near >= (spacing * 0.6) ** 2
    return np.array(found, float).reshape(-1, 2)


def to_lonlat(points, ax, ay):
    lon, lat = np.full(len(points), LON0), np.full(len(points), LAT0)
    e = 1e-4
    for _ in range(12):  # Newton steps
        b, bx, by = basis(lon, lat), basis(lon + e, lat), basis(lon, lat + e)
        x, y = b @ ax, b @ ay
        xx, xy, yx, yy = (bx @ ax - x) / e, (by @ ax - x) / e, (bx @ ay - y) / e, (by @ ay - y) / e
        rx, ry, det = points[:, 0] - x, points[:, 1] - y, xx * yy - xy * yx
        lon, lat = lon + (yy * rx - xy * ry) / det, lat + (xx * ry - yx * rx) / det
    return lon, lat


def read_map(number, lines):
    page = np.asarray(Image.open(io.BytesIO(fetch(PAGE.format(2 * number + 5)))).convert("RGB")).astype(np.int16)
    red = (page[..., 0] - page[..., 1] > 75) | ((page[..., 0] > 170) & (page[..., 1] < 110) & (page[..., 2] < 100))
    black = page.sum(2) < 330
    ax, ay, off = fit(black & ~red, lines)
    # Map IV has small red dots, the fishes' maps larger black ones
    dots = find_dots(red, 6, 0.86, 8, 10) if number == 4 else find_dots(black, 9, 0.95, 14, 13, 0.3)
    lon, lat = to_lonlat(dots, ax, ay)
    # the title beside the map and the key under it are no dots
    keep = (lon > -91.8) & (lon < -87.2) & (lat > 36.8) & (lat < 42.65) & ~((lon < -90.75) & (lat > 41.9)) & ~((lon < -90.05) & (lat < 37.7))
    return list(zip(lon[keep], lat[keep])), off


def main():
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("--map", type=int, required=True, help="number of the map in the atlas, 4 to 102")
    a.add_argument("--out", required=True)
    args = a.parse_args()
    points, off = read_map(args.map, county_lines(json.loads(fetch(COUNTIES))))
    places = collections.Counter((round(float(x), 3), round(float(y), 3)) for x, y in points)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {"n": n}, "geometry": {"type": "Point", "coordinates": list(k)}}
            for k, n in sorted(places.items())]}, f, separators=(",", ":"))
    print(f"map {args.map}: {len(points)} dots; county lines fit to {off:.1f} pixels")


if __name__ == "__main__":
    main()
