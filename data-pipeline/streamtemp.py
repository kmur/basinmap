#!/usr/bin/env python3
"""USGS modelled stream temperatures, reduced to one row per reach (2026-12-18; stream temperature roadmap).

Source: Diaz, J.A. and Oliver, S.K. (2025) Daily predictions of water temperature for streams across the contiguous
United States (1979-2021). U.S. Geological Survey data release, doi:10.5066/P13DG5CA (CC0). Methods: Diaz, Oliver
and Gorski (2025) Environmental Modelling & Software 193: 106655 (reach RMSE under 2 °C). Reaches are the National
Hydrologic Model Geospatial Fabric v1.1 segments (site_id = nsegment_v1_1; Bock et al. 2020, doi:10.5066/P971JAGF).

Run on the owner's Mac (ScienceBase serves the large files only to a signed-in browser, so they are downloaded by
hand): DuckDB reads one region at a time, at low priority, with a memory cap, so the laptop stays usable. Keep the
downloads and the work folder outside iCloud (default ~/basinmap-work/streamtemp).

  python3 data-pipeline/streamtemp.py inspect   --zip ~/basinmap-work/streamtemp/huc2=13.zip
  python3 data-pipeline/streamtemp.py summarise --dir ~/basinmap-work/streamtemp [--from 1991 --to 2021]

`summarise` writes streamtemp_reaches.csv in that folder, kept small (owner, 2026-12-18: just the min-max range):
site_id, tmin (°C, the coldest month's mean daily minimum), tmax (°C, the warmest month's mean daily maximum), both
over the chosen years (default 1991-2021) and to one decimal, and cls, one letter from reach_metadata.csv (r reservoir,
g groundwater, a atmospheric, t thermoelectric, o other; empty for reaches without observations).
"""
from __future__ import annotations

import argparse
import csv
import os
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

DEFAULT_DIR = Path.home() / "basinmap-work" / "streamtemp"
THREADS = 4          # of the Mac's cores; the rest stay free
MEMORY_LIMIT = "4GB"


def _connect():
    try:
        import duckdb  # type: ignore
    except ImportError:
        raise SystemExit("DuckDB is not installed. On a Homebrew Python: python3 -m venv ~/basinmap-work/venv && "
                         "~/basinmap-work/venv/bin/pip install duckdb, then run this with ~/basinmap-work/venv/bin/python")
    con = duckdb.connect()
    con.execute(f"SET threads={THREADS}; SET memory_limit='{MEMORY_LIMIT}'; SET preserve_insertion_order=false")
    return con


def _be_nice() -> None:
    try:
        os.nice(10)  # background priority, so the laptop stays usable
    except (AttributeError, OSError):
        pass


def pick(values: Iterable[str], words: Sequence[str]) -> Optional[str]:
    """The one value that contains any of `words` (case-insensitive); None when none or several do."""
    vals = [v for v in values if v is not None]
    hits = [v for v in vals if any(w in str(v).lower() for w in words)]
    return hits[0] if len(hits) == 1 else None


def choose_names(variables: Sequence[str], parameters: Sequence[str]) -> Tuple[str, str, Optional[str]]:
    """(daily-minimum variable, daily-maximum variable, point-prediction parameter) from the values in the files.
    The data release's metadata names the columns but not their values, so they are read from the first region."""
    vmin = pick(variables, ("min",))
    vmax = pick(variables, ("max",))
    if not vmin or not vmax:
        raise SystemExit(f"cannot tell the daily minimum and maximum apart in variable values {sorted(variables)}; "
                         "pass --min-var and --max-var")
    params = [p for p in parameters if p is not None]
    if len(params) <= 1:
        return vmin, vmax, (params[0] if params else None)
    par = pick(params, ("mean", "median", "point", "pred", "fit", "50"))
    if not par:
        raise SystemExit(f"several prediction parameters {sorted(params)}; pass --param with the central one")
    return vmin, vmax, par


def summary_sql(glob: str, vmin: str, vmax: str, param: Optional[str], year_from: int, year_to: int) -> Tuple[str, list]:
    """Per reach: each calendar month's mean daily minimum and maximum over the years, then the coldest month's
    minimum (tmin) and the warmest month's maximum (tmax), to one decimal."""
    where = ["year(CAST(datetime AS DATE)) BETWEEN ? AND ?", "prediction IS NOT NULL", "variable IN (?, ?)"]
    args: list = [year_from, year_to, vmin, vmax]
    if param is not None:
        where.append("parameter = ?")
        args.append(param)
    sql = (f"WITH m AS (SELECT CAST(site_id AS VARCHAR) AS site_id, month(CAST(datetime AS DATE)) AS mo, "
           f"avg(prediction) FILTER (WHERE variable = ?) AS dmin, avg(prediction) FILTER (WHERE variable = ?) AS dmax "
           f"FROM read_parquet('{glob}', hive_partitioning = true) WHERE {' AND '.join(where)} GROUP BY 1, 2) "
           f"SELECT site_id, round(min(dmin), 1) AS tmin, round(max(dmax), 1) AS tmax FROM m GROUP BY 1")
    return sql, [vmin, vmax] + args


def _unzip(zip_path: Path, into: Path) -> str:
    with zipfile.ZipFile(zip_path) as z:
        z.extractall(into)
    files = list(into.rglob("*.parquet"))
    if not files:
        raise SystemExit(f"{zip_path.name}: no parquet files inside")
    return str(into / "**" / "*.parquet")


def cmd_inspect(zip_path: Path) -> int:
    _be_nice()
    con = _connect()
    with tempfile.TemporaryDirectory(dir=zip_path.parent) as d:
        glob = _unzip(zip_path, Path(d))
        src = f"read_parquet('{glob}', hive_partitioning = true)"
        print(con.sql(f"DESCRIBE SELECT * FROM {src}"))
        print(con.sql(f"SELECT * FROM {src} LIMIT 5"))
        print(con.sql(f"SELECT variable, parameter, count(*) AS n FROM {src} GROUP BY 1, 2 ORDER BY 1, 2"))
        print(con.sql(f"SELECT count(DISTINCT site_id) AS reaches, min(datetime), max(datetime) FROM {src}"))
    return 0


def read_classes(meta: Path) -> Dict[str, str]:
    if not meta.exists():
        return {}
    with meta.open(newline="", encoding="utf-8") as f:
        return {r["site_id"]: r.get("classification_final") or "" for r in csv.DictReader(f)}


CLASS_LETTER = {"reservoir": "r", "groundwater": "g", "atmospheric": "a", "thermoelectric": "t", "other": "o"}


def cmd_summarise(folder: Path, year_from: int, year_to: int, vmin: Optional[str], vmax: Optional[str],
                  param: Optional[str]) -> int:
    _be_nice()
    zips = sorted(folder.glob("huc2=*.zip"))
    if not zips:
        raise SystemExit(f"no huc2=NN.zip files in {folder}")
    classes = read_classes(folder / "reach_metadata.csv")
    con = _connect()
    rows: Dict[str, list] = {}
    for zp in zips:
        with tempfile.TemporaryDirectory(dir=folder) as d:
            glob = _unzip(zp, Path(d))
            if not (vmin and vmax):
                src = f"read_parquet('{glob}', hive_partitioning = true)"
                variables = [r[0] for r in con.execute(f"SELECT DISTINCT variable FROM {src}").fetchall()]
                parameters = [r[0] for r in con.execute(f"SELECT DISTINCT parameter FROM {src}").fetchall()]
                vmin, vmax, param = choose_names(variables, parameters)
                print(f"daily minimum: {vmin!r}, daily maximum: {vmax!r}, prediction parameter: {param!r}")
            sql, args = summary_sql(glob, vmin, vmax, param, year_from, year_to)
            got = con.execute(sql, args).fetchall()
        for site, tmin, tmax in got:
            rows[site] = [site, tmin, tmax, CLASS_LETTER.get(classes.get(site, ""), "")]
        print(f"{zp.name}: {len(got):,} reaches ({len(rows):,} so far)", flush=True)
    out = folder / "streamtemp_reaches.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["site_id", "tmin", "tmax", "cls"])
        for site in sorted(rows, key=lambda s: (len(s), s)):
            w.writerow(rows[site])
    print(f"wrote {out} ({len(rows):,} reaches, {out.stat().st_size / 1e6:.1f} MB)")
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    i = sub.add_parser("inspect")
    i.add_argument("--zip", type=Path, required=True)
    s = sub.add_parser("summarise")
    s.add_argument("--dir", type=Path, default=DEFAULT_DIR)
    s.add_argument("--from", dest="year_from", type=int, default=1991)
    s.add_argument("--to", dest="year_to", type=int, default=2021)
    s.add_argument("--min-var", default=None)
    s.add_argument("--max-var", default=None)
    s.add_argument("--param", default=None)
    a = ap.parse_args(argv)
    if a.cmd == "inspect":
        return cmd_inspect(a.zip.expanduser())
    return cmd_summarise(a.dir.expanduser(), a.year_from, a.year_to, a.min_var, a.max_var, a.param)


if __name__ == "__main__":
    sys.exit(main())
