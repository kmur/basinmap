#!/usr/bin/env python3
"""Which fishes of the maps live only in the sea: data-pipeline/environments.json, from the Catalogue of Life's
"environment" of each species (freshwater, brackish, marine). species_lite.py marks those without "freshwater", so that a
sardine caught in a river's mouth is not counted among the river's fishes.

    python3 data-pipeline/environments.py --data https://staging.basinmap.org/api/r2

Asks api.checklistbank.org only for species not in the file yet, and only for maps and families that have sea fishes. Run
it after a new release of one of them, then species_lite.py.
"""
from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import get

OUT = Path(__file__).with_name("environments.json")
API = "https://api.checklistbank.org"
MAPS = {"shads", "gobies", "sculpins", "eleotridae", "latidae", "terapontidae", "moronidae", "percichthyidae", "gonorynchiformes",
        "anguillidae", "osmeridae", "atherinopsidae", "gasterosteidae", "synbranchiformes", "potamotrygonidae",
        "pufferfishes", "ricefishes", "glassfishes", "blue-eyes", "retropinnidae",
        "pipefishes", "mullets", "river-croakers", "snooks-tarpons", "river-soles", "river-flounders", "river-anchovies",
        "hardyheads", "noodlefishes", "river-sharks"}
# The Catalogue of Life says "marine" of a croaker that lives only in the São Francisco, a river of Brazil.
BY_HAND = {"4BW32": "f"}  # Pachyurus squamipennis
FAMILIES = {"Ariidae", "Plotosidae"}  # sea catfishes, on the catfish map


def code(environments) -> str:
    """["brackish", "marine"] -> "bm"; "" when the Catalogue says nothing."""
    return "".join(sorted(e[0] for e in environments or [] if e in ("freshwater", "brackish", "marine")))


def sea_only(c: str) -> bool:
    return "m" in c and "f" not in c


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    a = ap.parse_args()
    known = json.loads(OUT.read_text(encoding="utf-8"))["species"] if OUT.exists() else {}
    need = {}
    for d in get(a.data, "/releases/datasets.json")["datasets"]:
        if d["id"] not in MAPS and d["id"] != "siluriformes":
            continue
        for s in get(a.data, f"/releases/{d['version']}/species_index.json")["species"]:
            if s.get("occurrence_count") and (d["id"] in MAPS or s.get("family") in FAMILIES) and s["key"] not in known:
                need[s["key"]] = s["name"]

    def ask(key: str):
        try:
            return key, code(get(API, f"/dataset/3LXR/taxon/{key}").get("environments"))
        except Exception as e:  # noqa: BLE001 - asked again next time
            print("not read:", key, need[key], e)
            return key, None

    with ThreadPoolExecutor(8) as ex:
        known.update({k: c for k, c in ex.map(ask, need) if c is not None})
    known.update(BY_HAND)
    OUT.write_text(json.dumps({"schema": "basinmap-environments/1", "about": "Catalogue of Life key: f fresh, b brackish, m sea water. Made by data-pipeline/environments.py.",
                               "species": dict(sorted(known.items()))}, separators=(",", ":")).replace('","', '",\n"') + "\n", encoding="utf-8")
    print(len(need), "asked;", len(known), "known;", sum(map(sea_only, known.values())), "only in the sea")


if __name__ == "__main__":
    main()
