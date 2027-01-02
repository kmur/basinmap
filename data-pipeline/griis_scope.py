"""What the GRIIS checklists say beyond "listed in this country" (2027-01-02).

Two things were lost between the checklists and the site:
1. Some say "native|introduced" or "cryptogenic|uncertain". GBIF knows no such value, leaves establishmentMeans empty, and
   we read the empty field as "introduced": the platypus was "possibly introduced" in every Australian river. The words
   stand in GBIF's verbatim copy of the record.
2. GRIIS has checklists of its own for Hawaii, Alaska, the Azores, Madeira, Juan Fernandez, Rapa Nui and Svalbard, all with
   the country's code. A bluegill on Hawaii's list is not introduced to the Mississippi.

Writes src/frontend/data/griis-scope.json: {"means": {species key: {country: words}}, "only": {species key: {country: [places]}}}.
Read by species_lite.py and, in the browser, by griis.ts. New map builds get the same from griis.py directly.

Usage: python3 data-pipeline/griis_scope.py --data http://localhost:8787 --out src/frontend/data/griis-scope.json
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from griis import PARTS, list_checklists, part_of, verbatim_means  # noqa: E402

API = "https://api.gbif.org/v1"


def fetch(url: str):
    for i in range(5):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "basinmap-build"}), timeout=60))
        except Exception:  # noqa: BLE001
            time.sleep(2 + 3 * i)
    raise RuntimeError(url)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    gbif = lambda p: fetch(API + p)  # noqa: E731
    titles = list_checklists(gbif)
    split = {cc for cc, _ in PARTS.values()}
    todo = {}
    for d in fetch(a.data + "/releases/datasets.json")["datasets"]:
        for k, listed in fetch(f"{a.data}/releases/{d['version']}/griis.json").get("species", {}).items():
            for cc, e in listed.items():
                if not e["em"] or cc in split:
                    todo.setdefault((k, cc), (e["em"], set()))[1].update(e["names"])

    def one(item):
        (key, cc), (em, names) = item
        words, where = [], set()
        for n in sorted(names):
            for u in gbif(f"/species?limit=300&name={urllib.parse.quote(n)}")["results"]:
                if u["datasetKey"] not in titles:
                    continue
                part = part_of(titles[u["datasetKey"]])
                for p in verbatim_means(gbif, u["key"]):
                    if (part or [p["country"]])[0] == cc:
                        words.append(p["means"])
                        where.add(part[1] if part else "")
        return key, cc, em, words, where

    means: dict = {}
    only: dict = {}
    with ThreadPoolExecutor(6) as ex:
        for key, cc, em, words, where in ex.map(one, sorted(todo.items())):
            if not em and words:
                means.setdefault(key, {})[cc] = "introduced" if "introduced" in words else words[0]
            if where and "" not in where:
                only.setdefault(key, {})[cc] = sorted(where)
    a.out.write_text(json.dumps({"schema": "basinmap-griis-scope/1", "means": means, "only": only}, ensure_ascii=False, sort_keys=True, separators=(",", ":")).replace('},"', '},\n"') + "\n", "utf-8")
    print(len(means), "with other words,", len(only), "only on the list of a part of the country")


if __name__ == "__main__":
    main()
