#!/usr/bin/env python3
"""Old scientific names that a few museum jars still carry and today's lists do not hold as species: src/frontend/oldnames.ts.

    pip install pyarrow
    python3 data-pipeline/old_names.py --data <the site's public data address> --work DIR --out src/frontend/oldnames.ts

"Amblodon lineatus", two jars from 1853, is no fish of its own in the Mississippi. A name is listed here when the
Catalogue of Life marks it as provisional, it was published before 1930, at most 15 records in the world carry it and none
since 1960, the Red List has not assessed it, and (for fishes) FishBase does not hold it as a species. The site shows such
a name as doubtful, with this reason, and does not count it. DIR holds FishBase's tables, as for fish_traits.py.
"""
from __future__ import annotations

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dams import fetch
from fish_traits import SOURCE
from species_lite import SKIP, get

PUBLISHED, SEEN, FEW = 1930, 1960, 15


def is_old(row: dict, fishbase: set) -> bool:
    year = re.search(r"\b(1[789]\d\d|20\d\d)\b", row.get("authorship") or "")
    records = row.get("occurrence_count") or 0
    return bool(row.get("provisional") and year and int(year[1]) < PUBLISHED and 0 < records <= FEW and (row.get("last_year") or 0) < SEEN
                and row.get("iucn") in ("", "NE", None) and row["name"] not in fishbase)


def main() -> None:
    import pyarrow.parquet as pq

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    a.work.mkdir(parents=True, exist_ok=True)
    table = pq.read_table(fetch(f"{SOURCE}/species.parquet", a.work / "species.parquet"), columns=["Genus", "Species"]).to_pylist()
    fishbase = {f"{r['Genus']} {r['Species']}" for r in table}
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]
    found: dict = {}
    with ThreadPoolExecutor(6) as ex:
        for index in ex.map(lambda d: get(a.data, f"/releases/{d['version']}/species_index.json"), maps):
            for s in index["species"]:
                if is_old(s, fishbase):
                    found[s["key"]] = s["name"]
    rows = "\n".join(f"  {json.dumps(k)}: {json.dumps(n)}," for k, n in sorted(found.items(), key=lambda x: x[1]))
    a.out.write_text("// Made by data-pipeline/old_names.py, which says what is listed: scientific names of the past that only a few old\n"
                     "// museum records carry, by Catalogue of Life key. Run it again after new maps.\n"
                     f"export const OLD_NAMES: Record<string, string> = {{\n{rows}\n}};\n", encoding="utf-8")
    print(len(found), "names")


if __name__ == "__main__":
    main()
