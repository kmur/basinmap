#!/usr/bin/env python3
"""Records every build leaves out (2026-12-11): paleontology.

The GBIF queries already exclude basisOfRecord FOSSIL_SPECIMEN, but the Paleobiology Database publishes its
occurrences as MATERIAL_CITATION, and fossil genus names can match living ones (a fossil plant "Pterophyllum"
in Greenland was matched to the angelfish genus in the cichlid build). So the query also excludes these
fossil-collection datasets, and the build drops any record from them or with basisOfRecord FOSSIL_SPECIMEN
that still arrives (older queries, other download paths). Found by faceting the GBIF records of the
Cichlidae and Cyprinodontiformes by datasetKey and reading the dataset titles.
"""
from __future__ import annotations

import re
from typing import Any, Dict

PALEO_DATASETS: Dict[str, str] = {
    "bb5b30b4-827e-4d5e-a86a-825d65cb6583": "Paleobiology Database",
    "083a4342-39f7-4fe0-a03c-d14ab3b9c5e2": "Condon Fossil Collection - Oregon Museum of Natural and Cultural History",
    "c8681cc2-9d0a-4c5f-b620-5c753abfe2bc": "NMNH Paleobiology Specimen Records (USNM)",
    "210babc8-5723-41ac-bb13-c834590dbb15": "Royal Ontario Museum Palaeobiology - Vertebrate Fossils, Non Mammalia",
    "8ec78bf5-95c6-4848-8547-3ffbe087abde": "UCM Fossil Vertebrate Specimens (Arctos)",
    "43fb301d-0354-45bc-94d2-dd50f3142a50": "Palaeobotanical Collections (PB), Swedish Museum of Natural History",
    "562c507f-dd6c-43a9-9419-c9d9ec794c80": "Plant fossils",
    "5b0cfab4-9145-4fe2-89e3-fcbc294aa5b2": "KUBI Vertebrate Paleontology Collection",
    "ea233ece-c4fb-4fb8-bf98-f16235c4144c": "Naturalis Biodiversity Center (NL) - Paleontology",
}

FOSSIL_BASIS = {"FOSSIL_SPECIMEN"}

# 2027-01-02: animals that died out millions of years ago and that museums recorded as plain specimens. The same list stands in
# src/frontend/riverlife.ts (tests/test_exclusions.py compares them). Not here: animals that people saw alive and that are gone now.
FOSSIL_GENERA = {"Amiopsis", "Solnhofenamia", "Caturus", "Lepidotes", "Vorhisia", "Dastilbe", "Notogoneus", "Erismatopterus", "Percopsiformorum", "Tarsichthys", "Taubateia", "Propotomida"}
FOSSIL_SPECIES = {"Acipenser albertensis", "Alligator hailensis", "Melanosuchus latrubessei", "Crocodylus anthropophagus", "Crocodylus falconensis", "Crocodylus selaslophensis", "Crocodylus solaris", "Crocodilus humilis", "Brachyplatystoma promagdalena"}

# those with records in releases made before 2027-01-02, by Catalogue of Life key (src/frontend/fossils.ts says the same)
FOSSIL_KEYS = {"3SB": "Percopsiformorum enigmaticus", "8HB7S": "Propotomida michaudi", "KTXN8": "Erismatopterus levatus", "L9DH2": "Amiopsis lepidota", "LZQHS": "Brachyplatystoma promagdalena", "M4PWJ": "Acipenser albertensis", "M9RG4": "Caturus furcatus", "Q7DXV": "Lepidotes gigas", "QX67P": "Melanosuchus latrubessei", "RB6CP": "Notogoneus osculus", "SSDVR": "Solnhofenamia elongata", "TCDTW": "Tarsichthys macrurus", "TCVQH": "Taubateia paraiba", "TWB7F": "Vorhisia vulpes", "VPMGB": "Dastilbe moraesi"}


def is_fossil_taxon(name: Any) -> bool:
    words = str(name or "").split(" ")
    return words[0] in FOSSIL_GENERA or " ".join(words[:2]) in FOSSIL_SPECIES


def is_paleontology(rec: Dict[str, Any]) -> bool:
    """True for a record from a fossil collection or recorded as a fossil specimen."""
    return (str(rec.get("datasetKey", "")) in PALEO_DATASETS
            or str(rec.get("basisOfRecord", "")).upper() in FOSSIL_BASIS)


def query_predicate() -> Dict[str, Any]:
    """GBIF download predicate excluding the fossil-collection datasets."""
    return {"type": "not", "predicate": {"type": "in", "key": "DATASET_KEY", "values": sorted(PALEO_DATASETS)}}


# 2027-01-02: points far from the country their own record names. Fishes of the Tapajós in Brazil stood on the Altiplano beside Lake
# Titicaca, by a mistyped longitude. GBIF marks a record whose point and country disagree, but most of those are borders, coasts and
# old names of countries, so only points further off than this are taken for mistakes, and not where the label speaks for the point.
ASTRAY_DEGREES = 2.7  # about 300 km
_SHAPES: Dict[str, Any] = {}


def country_astray(rec: Dict[str, Any]) -> bool:
    """Does a record's point lie some 300 km or more from the country the record gives? GBIF's own mark is asked first."""
    from place_audit import away, countries
    code = str(rec.get("countryCode") or "")
    marks = rec.get("issues") or ()
    marks = re.split(r"[^A-Za-z_]+", marks) if isinstance(marks, str) else marks  # "cm": ISSUE_CODES of ingest_gbif_download.py
    if not {"COUNTRY_COORDINATE_MISMATCH", "cm"} & set(marks) or code in ("", "ZZ"):
        return False
    if not _SHAPES:
        _SHAPES.update(countries())
    return code in _SHAPES and away(float(rec["decimalLongitude"]), float(rec["decimalLatitude"]), _SHAPES[code]) > ASTRAY_DEGREES
