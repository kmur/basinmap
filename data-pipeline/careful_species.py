#!/usr/bin/env python3
"""src/frontend/data/careful-species.json: every species whose places the people's pages keep back.

    python3 data-pipeline/careful_species.py https://staging.basinmap.org/api/r2/releases/species-maps.json https://data.basinmap.org/releases/species-maps.json

A person's records are read once, with the maps of that day, and a map made later can have species that count as threatened or traded.
scripts/build_dist.py therefore goes over all of them again with this list whenever the site is built (`keep_back`). Run it after every
new map or release, with the species-maps.json of both sites (addresses or files): a species that is sensitive on either is in the list.
"""
from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path
from typing import Any, Dict, Iterable

from sensitive import load_list

OUT = Path(__file__).parents[1] / "src/frontend/data/careful-species.json"


def read(source: str) -> Dict[str, Any]:
    if not source.startswith("https://"):
        return json.loads(Path(source).read_text("utf-8"))
    with urllib.request.urlopen(urllib.request.Request(source, headers={"User-Agent": "basinmap"}), timeout=120) as r:
        return json.load(r)


def build(docs: Iterable[Dict[str, Any]]) -> Dict[str, Any]:
    species = {k: v[0] for d in docs for k, v in d["species"].items() if len(v) > 2 and v[2].get("sensitive")}
    return {"schema": "basinmap-careful-species/1", "withheld": {t["name"]: t["place"] for t in load_list().get("withheld", [])}, "species": dict(sorted(species.items()))}


def main() -> None:
    doc = build(map(read, sys.argv[1:]))
    if len(doc["species"]) < 1000:
        raise SystemExit(f"only {len(doc['species'])} species: is that the right file?")
    OUT.write_text("{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in doc.items() if k != "species") + ',\n"species": {\n' + ",\n".join(f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in doc["species"].items()) + "\n}}\n", "utf-8")
    print(len(doc["species"]), "species")


if __name__ == "__main__":
    main()
