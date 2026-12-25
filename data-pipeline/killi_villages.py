#!/usr/bin/env python3
"""Villages and towns of Africa near killifish records, for /bag: src/frontend/data/killi-villages.txt.

    python3 data-pipeline/killi_villages.py --work /tmp/geonames --out src/frontend/data/killi-villages.txt

A label often names a village that no GBIF record has ("Misaje"). This finds it on the map. From GeoNames (CC BY 4.0), the
settlements within 50 to 100 km of a GBIF record of an African killifish; most labels are African, and America would make
the file three times as large. A line is name, latitude, longitude, country and other names (with |), divided by tabs;
build_dist.py cuts it into one file for each first two letters. Takes a minute.
"""
from __future__ import annotations

import argparse
import re
import unicodedata
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import List, Set, Tuple

from killi_collectors import FAMILIES, ask

CELL = 0.5  # degrees; a place counts if its cell or one beside it holds a record
AFRICA = "AO BF BI BJ BW CD CF CG CI CM ET GA GH GM GN GQ GW KE LR MG ML MW MZ NA NE NG RW SC SD SL SN SO SS SZ TD TG TZ UG ZA ZM ZW".split()


def fold(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()).strip()


def cell(lat: float, lon: float) -> Tuple[int, int]:
    return int(lat // CELL), int(lon // CELL)


def around(cells: Set[Tuple[int, int]]) -> Set[Tuple[int, int]]:
    return {(a + i, b + j) for a, b in cells for i in (-1, 0, 1) for j in (-1, 0, 1)}


def row_of(line: str, near: Set[Tuple[int, int]]) -> List[str]:
    """The row of one GeoNames line, or an empty one if it is no settlement or far from any killifish."""
    f = line.split("\t")
    lat, lon = float(f[4]), float(f[5])
    if f[6] != "P" or cell(lat, lon) not in near or len(fold(f[1])) < 3:
        return []
    seen, others = {fold(f[1])}, []
    for n in f[3].split(","):
        if re.fullmatch(r"[A-Za-zÀ-ÿ' -]{3,40}", n) and fold(n) not in seen and len(others) < 3:
            seen.add(fold(n))
            others.append(n)
    return [f[1], f"{lat:.2f}", f"{lon:.2f}", f[8], "|".join(others)]


def records(country: str) -> Set[Tuple[int, int]]:
    out: Set[Tuple[int, int]] = set()
    offset = 0
    while offset < 99000:
        d = ask("occurrence/search", taxonKey=list(FAMILIES), country=country, hasCoordinate="true", hasGeospatialIssue="false", limit=300, offset=offset)
        out |= {cell(r["decimalLatitude"], r["decimalLongitude"]) for r in d["results"]}
        offset += 300
        if d["endOfRecords"]:
            break
    return out


def places(country: str, work: Path, near: Set[Tuple[int, int]]) -> List[List[str]]:
    path = work / f"{country}.zip"
    if not path.exists():
        urllib.request.urlretrieve(f"https://download.geonames.org/export/dump/{country}.zip", path)
    with zipfile.ZipFile(path).open(f"{country}.txt") as f:
        return [r for r in (row_of(line.decode("utf-8"), near) for line in f) if r]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--work", required=True, type=Path, help="folder for the GeoNames files")
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    a.work.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(8) as ex:
        near = around(set().union(*ex.map(records, AFRICA)))
        rows = [r for part in ex.map(lambda c: places(c, a.work, near), AFRICA) for r in part]
    seen: Set[tuple] = set()
    keep = [r for r in sorted(rows, key=lambda r: (fold(r[0]), r[3], r[1], r[2])) if (k := (fold(r[0]), r[1][:-1], r[2][:-1])) not in seen and not seen.add(k)]
    a.out.write_text("".join("\t".join(r).rstrip("\t") + "\n" for r in keep), encoding="utf-8")
    print(len(near), "cells;", len(keep), "places")


if __name__ == "__main__":
    main()
