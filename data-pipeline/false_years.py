"""The table in src/frontend/falseyears.ts (2027-01-02): what the first years are without two placeholder dates.

The Tasmanian Natural Values Atlas gives 46,616 records the date 1599-12-31 and a Japanese museum collection 26 records
1598-12-31: what a database writes where the date is missing. New builds drop them (ingest_gbif_download.PLACEHOLDER_DATES);
for releases built before, this asks GBIF for the next date and prints the table. Legitimate early records (Spain's surveys
of 1575, the Newfoundland fishery, Gessner's fishes) are left alone: a date is only dropped when it stands in that list.

Usage: python3 data-pipeline/false_years.py --data http://localhost:8787
"""
from __future__ import annotations

import argparse
import json
import urllib.parse
import urllib.request

FALSE = (1598, 1599)
WHERE = {"AU": "stateProvince=Tasmania", "JP": "decimalLatitude=33.5,35.5&decimalLongitude=132,135.5"}


def get(url):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "basinmap-build"}), timeout=90))


def first(name: str, cc: str) -> int:
    f = get(f"https://api.gbif.org/v1/occurrence/search?limit=0&country={cc}&{WHERE[cc]}&year=1700,2100&facet=year&facetLimit=400&scientificName={urllib.parse.quote(name)}")["facets"]
    return min([int(x["name"]) for x in f[0]["counts"]] or [0]) if f else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    a = ap.parse_args()
    basins, world, places, maps = {}, {}, {}, {}
    for d in get(a.data + "/releases/datasets.json")["datasets"]:
        root = f"{a.data}/releases/{d['version']}"
        names = {s["key"]: s["name"] for s in get(root + "/species_index.json")["species"]}
        doc = get(root + "/species_basins.json")
        hit, country, all_ = set(), {}, []
        for k, rows in doc["species"].items():
            years = []
            for r in rows:
                cc, y = (doc["basin_info"].get(str(r[0])) or ["", ""])[1], r[1]
                if y in FALSE:
                    hit.add((str(r[0]), cc))
                    y = basins.setdefault(str(r[0]), {}).get(k) or first(names[k], cc)
                    basins[str(r[0])][k] = y
                    world[k] = 0
                if y:
                    years.append(y)
                    country.setdefault(cc, []).append(y)
            if k in world and years:
                world[k] = min(years)
            all_ += years
        for _, cc in hit:
            places.setdefault(cc, {})[d["id"]] = min(country[cc])
        if hit:
            maps[d["id"]] = min(all_)
    print(json.dumps({"basins": basins, "world": world, "countries": places, "maps": maps}))


if __name__ == "__main__":
    main()
