#!/usr/bin/env python3
"""Fetches and prepares what basin_names.py reads, into one folder (about 5 GB; no keys or accounts needed).

    pip install numpy scipy shapely
    python3 data-pipeline/basin_names_inputs.py --work DIR
    python3 data-pipeline/basin_names.py --work DIR --out src/frontend/data/basin-names-world.json

Sources: HydroBASINS and HydroRIVERS (HydroSHEDS, CC BY 4.0), Natural Earth (public domain), GeoNames (CC BY 4.0),
Wikidata (CC0). Not OpenStreetMap: its licence asks for share-alike. Files already there are kept, so a run that was
cut off can be started again.
"""
from __future__ import annotations

import argparse
import io
import shutil
import time
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

import numpy as np

import hydrobasins

HYDRO = "https://data.hydrosheds.org/file"
NATURAL_EARTH = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson"
GEONAMES = "https://download.geonames.org/export/dump/allCountries.zip"
WIKIDATA = "https://query.wikidata.org/sparql"
AGENT = {"User-Agent": "river-name-matching/1.0 (generic batch client)"}
NE_FILES = ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_north_america", "ne_10m_rivers_europe", "ne_10m_rivers_australia",
            "ne_10m_admin_0_countries", "ne_10m_geography_marine_polys", "ne_10m_lakes")
# P625 coordinates; P518 "applies to part" = Q1233637 river mouth; P2053 drainage area; P403 flows into; P1566 GeoNames; Q4022 river
QUERIES = {
    "mouth": "SELECT ?r ?c WHERE { ?s pq:P518 wd:Q1233637 ; ps:P625 ?c . ?r p:P625 ?s }",
    "area": "SELECT ?r ?a WHERE { ?r wdt:P2053 ?a . ?r wdt:P625 ?c }",
    "to": "SELECT ?r ?m WHERE { ?r wdt:P31 wd:Q4022; wdt:P403 ?m }",
    "geon": "SELECT ?r ?g WHERE { ?r wdt:P31 wd:Q4022; wdt:P1566 ?g }",
    "sl": "SELECT ?r ?n WHERE { ?r wdt:P31 wd:Q4022; wikibase:sitelinks ?n . FILTER(?n>=3) }",
    "lab1": 'SELECT ?r ?l WHERE { ?s pq:P518 wd:Q1233637 . ?r p:P625 ?s . ?r rdfs:label ?l . FILTER(LANG(?l)="en") }',
    "lab2": 'SELECT ?r ?l WHERE { ?r wdt:P2053 ?a ; rdfs:label ?l . FILTER(LANG(?l)="en") }',
    "lab3": 'SELECT ?r ?l WHERE { ?r wdt:P31 wd:Q4022; wdt:P403 ?m ; rdfs:label ?l . FILTER(LANG(?l)="en") }',
    "coord": "SELECT ?r ?c WHERE { ?r wdt:P2053 ?a ; p:P625/ps:P625 ?c }",
}
GEO_CODES = set("""STM STMI STMX STMD STMM STMA STMH STMS WAD LK LKI LKS LKN LKNI LKSN LGN RSV BAY MTS CAPE PEN ISL ISLS FJD GULF DSRT
    PPLA PPLA2 PPLA3 PPLA4 PPLA5 PPLC PPLCH PPLX""".split())


def fetch(url: str, to: Path) -> None:
    if to.exists():
        return
    part = to.with_suffix(to.suffix + ".part")
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as resp, open(part, "wb") as fh:
        shutil.copyfileobj(resp, fh, 1 << 20)
    part.rename(to)
    print(to.name, to.stat().st_size, flush=True)


def wikidata(work: Path) -> None:
    for name, query in QUERIES.items():
        out = work / f"wd_{name}.csv"
        for attempt in range(5):
            if out.exists():
                break
            try:
                req = urllib.request.Request(WIKIDATA, data=urllib.parse.urlencode({"query": query}).encode(), headers={**AGENT, "Accept": "text/csv"})
                body = urllib.request.urlopen(req, timeout=100).read()
                out.write_bytes(body)  # the largest table may be cut off by the service's time limit; it only adds labels
                print(out.name, body.count(b"\n"), "rows", flush=True)
            except OSError as err:
                print(name, "again:", err, flush=True)
                time.sleep(5 * (attempt + 1))


def geonames(zip_path: Path, out: Path) -> None:
    """Streams, lakes, islands, named shores and places, as: id, name, plain name, other names, lat, lon, code, country, admin 1, people."""
    if out.exists():
        return
    with zipfile.ZipFile(zip_path) as z, z.open("allCountries.txt") as raw, open(out.with_suffix(".part"), "w", encoding="utf-8") as fh:
        for line in io.TextIOWrapper(raw, encoding="utf-8"):
            c = line.rstrip("\n").split("\t")
            code = c[7]
            if code in GEO_CODES or (c[6] == "P" and int(c[14] or 0) >= 300):
                fh.write("\t".join((c[0], c[1], c[2], c[3], c[4], c[5], code, c[8], c[10], c[14])) + "\n")
    out.with_suffix(".part").rename(out)


def rivers(folder: Path, out: Path) -> None:
    """HydroRIVERS as arrays: per reach its id, next reach, land upstream, flow, inland end, and first, middle and last point."""
    if out.exists():
        return
    stem = folder / "HydroRIVERS_v10_shp" / "HydroRIVERS_v10"
    raw = np.memmap(stem.with_suffix(".dbf"), dtype=np.uint8, mode="r")
    count, head, size = int(raw[4:8].view("<u4")[0]), int(raw[8:10].view("<u2")[0]), int(raw[10:12].view("<u2")[0])
    fields, at = {}, 1
    for k in range(32, head - 1, 32):
        name, width = bytes(raw[k:k + 11]).split(b"\0")[0].decode(), int(raw[k + 16])
        fields[name] = (at, width)
        at += width
    table = raw[head:head + count * size].reshape(count, size)

    def column(name, kind):
        a, w = fields[name]
        return np.ascontiguousarray(table[:, a:a + w]).view(f"S{w}")[:, 0].astype(kind)

    shp = np.memmap(stem.with_suffix(".shp"), dtype=np.uint8, mode="r")
    start = np.fromfile(stem.with_suffix(".shx"), dtype=">i4", offset=100).reshape(-1, 2)[:, 0].astype(np.int64) * 2 + 8
    word = lambda pos, kind, width: np.stack([shp[pos + i] for i in range(width)], axis=1).copy().view(kind)[:, 0]
    parts, points = word(start + 36, "<i4", 4).astype(np.int64), word(start + 40, "<i4", 4).astype(np.int64)
    base = start + 44 + 4 * parts
    point = lambda i: np.stack([word(base + 16 * i, "<f8", 8), word(base + 16 * i + 8, "<f8", 8)], axis=1).astype(np.float32)
    np.savez(out, id=column("HYRIV_ID", np.int32), nd=column("NEXT_DOWN", np.int32), up=column("UPLAND_SKM", np.float32),
             dis=column("DIS_AV_CMS", np.float32), endo=column("ENDORHEIC", np.int8),
             first=point(np.zeros(count, dtype=np.int64)), mid=point(points // 2), last=point(points - 1))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--work", required=True, type=Path)
    work = ap.parse_args().work
    dl, x = work / "dl", work / "x"
    dl.mkdir(parents=True, exist_ok=True)
    x.mkdir(exist_ok=True)
    for region in hydrobasins.HYDROBASINS_REGIONS:
        for level in ("03", "06"):
            name = f"hybas_{region}_lev{level}_v1c"
            fetch(f"{HYDRO}/hydrobasins/standard/{name}.zip", dl / f"{name}.zip")
            with zipfile.ZipFile(dl / f"{name}.zip") as z:
                for ext in ("dbf", "shp", "shx"):
                    if not (x / f"{name}.{ext}").exists():
                        z.extract(f"{name}.{ext}", x)
    fetch(f"{HYDRO}/HydroRIVERS/HydroRIVERS_v10_shp.zip", dl / "HydroRIVERS_v10_shp.zip")
    if not (x / "HydroRIVERS_v10_shp").exists():
        with zipfile.ZipFile(dl / "HydroRIVERS_v10_shp.zip") as z:
            z.extractall(x)
    for name in NE_FILES:
        fetch(f"{NATURAL_EARTH}/{name}.geojson", dl / f"{name}.geojson")
    fetch(GEONAMES, dl / "allCountries.zip")
    wikidata(work)
    geonames(dl / "allCountries.zip", work / "gn.tsv")
    rivers(x, work / "riv.npz")
    print("ready")


if __name__ == "__main__":
    main()
