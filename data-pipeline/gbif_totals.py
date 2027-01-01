#!/usr/bin/env python3
"""How many records GBIF holds of each species on our maps, mapped or not: src/frontend/data/gbif-totals.json.

    python3 data-pipeline/gbif_totals.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/gbif-totals.json

Run after genera.py, with any new map (about 150 questions, one minute). Owner, 2027-01-01: "does it make sense to also note # of gbif
records per species, not just the ones mapped? ... for older collections they will mostly not be mapped with coordinates".
The genus pages show these numbers in their lists; the map key and the species page ask GBIF live. species: key -> records.
"""
from __future__ import annotations

import argparse
import json
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from coverage import SKIP, by_species
from guessed_places import taxa_of
from species_lite import get


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    sets = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]

    def one(d: dict) -> dict:
        taxa = taxa_of((get(a.data, d.get("manifest_path") or "/releases/manifest.json")["provenance"].get("gbif_query") or {}).get("predicate"))
        assert taxa, d["id"]
        return by_species(taxa, [])

    wanted = {s[0] for g in json.loads((a.out.parent / "genera.json").read_text(encoding="utf-8"))["genera"].values() for s in g.get("s", []) if s[3]}
    totals: dict = {}
    with ThreadPoolExecutor(6) as ex:
        for got in ex.map(one, sets):
            for k, n in got.items():
                if k in wanted:
                    totals[k] = max(totals.get(k, 0), n)
    doc = {"schema": "basinmap-gbif-totals/1", "asked": time.strftime("%Y-%m-%d"), "species": dict(sorted(totals.items()))}
    a.out.write_text(json.dumps(doc, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(totals), "of", len(wanted), "species,", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
