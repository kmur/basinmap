#!/usr/bin/env python3
"""The fishes and amphibians no map here covers, for the paper reader: src/frontend/data/fish-names.json.

    python3 data-pipeline/fish_names.py --data <the site's public data address> --out src/frontend/data/fish-names.json

A paper on a river also names drums, soles and other fishes that no map has. This file holds the accepted names and the
synonyms of species rank in the Catalogue of Life (the site's own published pack, packs/col-xr/manifest.json, CC BY 4.0) that
releases/species-names.json does not have, so the reader can say "a species, but on no map here" instead of guessing.
Run it again after a new Catalogue of Life release; after new maps it only holds some names twice, and the maps' own win.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from species_lite import get
from species_maps import normalize_name as normalize

PLAIN = re.compile(r"[a-z-]+ [a-z-]+")
PROVISIONAL, EXTINCT, SEA = 1, 2, 4


def fish_names(pack: dict, known: dict) -> dict:
    """known: normalised name -> keys, from species-names.json."""
    taxa = pack["taxa"]
    families: list = []

    def family(key: str) -> int:
        while key in taxa:
            if taxa[key][1] == "family":
                if taxa[key][2] not in families:
                    families.append(taxa[key][2])
                return families.index(taxa[key][2])
            key = taxa[key][0]
        return -1

    species, names = {}, {}
    for key, (parent, rank, name, _author, flags, env) in sorted(taxa.items(), key=lambda x: x[1][2]):
        n = normalize(name)
        if rank == "species" and PLAIN.fullmatch(n) and n not in known:
            species[key] = [name, family(parent), flags | (SEA if env == 4 else 0)]
    accepted = {normalize(v[0]) for v in species.values()}
    for name, _author, key, rank in pack["synonyms"]:
        n = normalize(name)
        if rank != "species" or not PLAIN.fullmatch(n) or n in known or n in accepted or taxa.get(key, ["", ""])[1] != "species":
            continue
        if key not in names.setdefault(n, []):
            names[n].append(key)
        if key not in species and normalize(taxa[key][2]) not in known:
            species[key] = [taxa[key][2], family(taxa[key][0]), taxa[key][4] | (SEA if taxa[key][5] == 4 else 0)]
    src = pack["source"]
    return {"schema": "basinmap-fish-names/1", "about": "Fishes and amphibians on no map of basinmap.org: key -> [accepted name, family, flags (1 provisional, 2 extinct, 4 sea only)]; "
            "names: other scientific names -> keys", "source": f"{src['title']} {src['version']}, https://doi.org/{src['doi']}, {src['license']}",
            "families": families, "species": species, "names": {n: k[0] if len(k) == 1 else k for n, k in sorted(names.items())}}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    pack = get(a.data, get(a.data, "/packs/col-xr/manifest.json")["download_path"])
    doc = fish_names(pack, get(a.data, "/releases/species-names.json")["names"])
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(doc["species"]), "species,", len(doc["names"]), "other names,", a.out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
