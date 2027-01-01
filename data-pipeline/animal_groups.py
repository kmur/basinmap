"""The maps of animals that are no fishes, read from the definitions themselves: every map whose `theme` is not "Fishes".

2027-01-01: each script had a list of its own, and a group one of them lacked was counted as fishes there. The site's side of it
is src/frontend/animals.ts; tests/animals.test.mts compares the two. A watch list (theme "Invasive species") holds both.
"""
from __future__ import annotations

import json
from pathlib import Path

DEFS = Path(__file__).resolve().parent / "datasets"
MIXED = {"Invasive species", "Regional", "Other"}


def themes() -> dict:
    return {f.stem: json.loads(f.read_text(encoding="utf-8")).get("theme", "Fishes") for f in DEFS.glob("*.json")}


NOT_FISH = {k for k, theme in themes().items() if theme != "Fishes" and theme not in MIXED}
MAMMALS = {k for k, theme in themes().items() if theme == "Mammals"}
INVERTEBRATES = {k for k, theme in themes().items() if theme == "Invertebrates"}
# Families of other animals, for a species that stands on a mixed map or without one. The first lines are of the watch list.
NOT_FISH_FAMILIES = {"Dreissenidae", "Corbiculidae", "Cyrenidae", "Ampullariidae", "Potamidae", "Varunidae",
                     "Cambaridae", "Astacidae", "Cambaroididae", "Parastacidae", "Atyidae", "Unionidae", "Margaritiferidae",
                     "Crocodylidae", "Alligatoridae", "Gavialidae",
                     "Iniidae", "Platanistidae", "Lipotidae", "Delphinidae", "Trichechidae", "Mustelidae", "Ornithorhynchidae", "Muridae", "Caviidae", "Echimyidae", "Myocastoridae",
                     "Castoridae", "Cricetidae", "Hippopotamidae", "Talpidae", "Potamogalidae", "Tenrecidae"}
