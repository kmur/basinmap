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


def is_paleontology(rec: Dict[str, Any]) -> bool:
    """True for a record from a fossil collection or recorded as a fossil specimen."""
    return (str(rec.get("datasetKey", "")) in PALEO_DATASETS
            or str(rec.get("basisOfRecord", "")).upper() in FOSSIL_BASIS)


def query_predicate() -> Dict[str, Any]:
    """GBIF download predicate excluding the fossil-collection datasets."""
    return {"type": "not", "predicate": {"type": "in", "key": "DATASET_KEY", "values": sorted(PALEO_DATASETS)}}
