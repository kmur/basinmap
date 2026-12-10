"""Stage 14 part 1: what publishers state about native or introduced status, per basin and species.

Only the occurrence's own `establishmentMeans` is used here (normalised by
`ingest_gbif_download._establishment`). Nothing is inferred: a species with no statements
in a basin stays "not stated". GRIIS country checklists and native-range baselines come later
and are kept separate, because a species can be native in one basin and introduced in another.
"""
from __future__ import annotations

from typing import Any, Dict, Iterable, Tuple

# Statements that mean "not native here".
INTRODUCED_VALUES = ("introduced", "naturalised", "invasive", "managed")
STATED_VALUES = ("native", "uncertain") + INTRODUCED_VALUES


def add_statement(sp: Dict[str, Any], value: str) -> None:
    """Count one record's statement on a per-basin species entry (only stated values are kept)."""
    if value in STATED_VALUES:
        est = sp.setdefault("est", {})
        est[value] = est.get(value, 0) + 1


def add_year(sp: Dict[str, Any], yr: Any) -> None:
    if yr:
        sp["firstYear"] = yr if not sp.get("firstYear") else min(sp["firstYear"], yr)
        sp["lastYear"] = yr if not sp.get("lastYear") else max(sp["lastYear"], yr)


def introduced_records(est: Dict[str, int]) -> int:
    return sum(est.get(v, 0) for v in INTRODUCED_VALUES)


def status(est: Dict[str, int]) -> str:
    """'introduced', 'native', 'mixed' (both stated in this basin), 'uncertain' or '' (nothing stated)."""
    est = est or {}
    intro = introduced_records(est)
    native = est.get("native", 0)
    if intro and native:
        return "mixed"
    if intro:
        return "introduced"
    if native:
        return "native"
    if est.get("uncertain"):
        return "uncertain"
    return ""


def basin_totals(species: Iterable[Dict[str, Any]]) -> Tuple[int, int]:
    """(records stated introduced, species with at least one such record) for one basin."""
    recs, spp = 0, 0
    for sp in species:
        n = introduced_records(sp.get("est") or {})
        if n:
            recs += n
            spp += 1
    return recs, spp


FIELD_DEFINITIONS = {
    "introduced_count": "Records whose publisher states the organism is introduced, naturalised, invasive or managed "
                        "here (GBIF establishmentMeans); most records state nothing",
    "introduced_species": "Species with at least one record stated as introduced, naturalised, invasive or managed here",
}
