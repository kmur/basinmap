"""Stage 18 part 1: which species of a release are sensitive, and why.

Sensitive = IUCN Red List EW, CR, EN or VU (the species' own category in the release), or listed by CITES,
or targeted by collectors or the trade (both from ``sensitive_taxa.json``; genus entries cover the whole
genus, matched on the accepted name and on synonyms). Output ``sensitive.json``:
``{"schema": "basinmap-sensitive/1", "species": {key: {"reasons": ["IUCN EN", "CITES II", "trade"], ...}}}``.

Public GBIF records of sensitive species stay mapped (owner's decision, 2026-12-10); the flag drives what
basinmap.org itself publishes: generalised public positions for user submissions, a badge, and rounded
coordinates by default in exports of the user's own lists.

``withheld`` in the list goes further: the authors of these species keep the exact site back, so no record of them becomes a
point on a map (see ``normalize_row`` in ingest_gbif_download.py) and the collectors' pages give the province only.

``blurred`` is for poached or very rare animals whose public points are exact: each point is rounded to 0.1 degree before
anything is written, and its place name, collector, date (but the year), photo and record number are left out (``blur``).
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

SCHEMA = "basinmap-sensitive/1"
SENSITIVE_IUCN = ("EW", "CR", "EN", "VU")  # 2027-01-02: EW too
BLUR_M = 11_100  # 0.1 degree of latitude
DEFAULT_LIST = Path(__file__).resolve().parent / "sensitive_taxa.json"


def load_list(path: Path = DEFAULT_LIST) -> Dict[str, Any]:
    doc = json.loads(Path(path).read_text("utf-8"))
    for group in ("cites", "trade", "withheld", "blurred"):
        for t in doc.get(group, []):
            if not str(t.get("name", "")).strip() or t.get("rank") not in ("genus", "species"):
                raise ValueError(f"{path.name}: every {group} entry needs a name and rank genus or species")
            if group == "cites" and t.get("appendix") not in ("I", "II", "III"):
                raise ValueError(f"{path.name}: CITES entry {t['name']} needs appendix I, II or III")
            if group == "withheld" and not (t["rank"] == "species" and t.get("place") and t.get("source")):
                raise ValueError(f"{path.name}: withheld entry {t['name']} needs rank species, a place (a province) and a source")
            if group == "blurred" and not (t["rank"] == "species" and t.get("reason")):
                raise ValueError(f"{path.name}: blurred entry {t['name']} needs rank species and a reason")
    return doc


@lru_cache(maxsize=1)
def _blurred_list() -> Dict[str, Dict[str, Any]]:
    return {_norm(t["name"]): t for t in load_list().get("blurred", [])}


def blurred(names: Iterable[str]) -> Optional[Dict[str, Any]]:
    """The entry of a species whose points are rounded at the build, by any of the names a record has."""
    found = _blurred_list()
    return next((found[k] for k in (" ".join(str(n or "").lower().split()[:2]) for n in names) if k in found), None)


def blur(rec: Dict[str, Any]) -> Dict[str, Any]:
    """The record on the 0.1 degree grid, without what would lead back to the exact place."""
    return {**rec, "lat": round(round(rec["lat"], 1), 1), "lon": round(round(rec["lon"], 1), 1), "blur": 1,
            "coordinateUncertaintyInMeters": max(BLUR_M, int(rec.get("coordinateUncertaintyInMeters") or 0)),
            "gbifID": 0, "occurrenceID": "", "recordedBy": "", "locality": "", "photo": "", "institutionCode": "",
            "eventDate": str(rec["year"]) if rec.get("year") else ""}


@lru_cache(maxsize=1)
def _withheld_list() -> Dict[str, Dict[str, Any]]:
    return {_norm(t["name"]): t for t in load_list().get("withheld", [])}


def withheld(names: Iterable[str]) -> Optional[Dict[str, Any]]:
    """The entry of a species whose exact site its authors keep back, by any of the names a record has."""
    hidden = _withheld_list()
    return next((hidden[k] for k in (" ".join(str(n or "").lower().split()[:2]) for n in names) if k in hidden), None)


def _norm(name: str) -> str:
    return " ".join(str(name or "").split()).lower()


def _matches(entry: Dict[str, Any], names: Iterable[str]) -> bool:
    want = _norm(entry["name"])
    for n in names:
        n = _norm(n)
        if entry["rank"] == "genus" and n.split(" ")[0] == want:
            return True
        if entry["rank"] == "species" and " ".join(n.split(" ")[:2]) == want:
            return True
    return False


def build(species: Sequence[Tuple[Any, str, str]], synonyms: Optional[Dict[Any, List[str]]] = None,
          taxa: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """species: (key, accepted name, IUCN category). synonyms: key -> other names."""
    taxa = taxa if taxa is not None else load_list()
    synonyms = synonyms or {}
    out: Dict[str, Any] = {}
    counts = {"iucn": 0, "cites": 0, "trade": 0}
    for key, name, iucn in species:
        names = [name, *synonyms.get(key, []), *synonyms.get(str(key), [])]
        reasons: List[str] = []
        entry: Dict[str, Any] = {}
        cat = str(iucn or "").upper()
        if cat in SENSITIVE_IUCN:
            reasons.append(f"IUCN {cat}")
            entry["iucn"] = cat
            counts["iucn"] += 1
        cites = next((t for t in taxa.get("cites", []) if _matches(t, names)), None)
        if cites:
            reasons.append(f"CITES {cites['appendix']}")
            entry["cites"] = cites["appendix"]
            counts["cites"] += 1
        trade = next((t for t in taxa.get("trade", []) if _matches(t, names)), None)
        if trade:
            reasons.append("trade")
            entry["trade"] = trade.get("reason", "")
            counts["trade"] += 1
        hidden = next((t for t in taxa.get("withheld", []) if _matches(t, names)), None)
        if hidden:
            reasons.append("site withheld")
            entry["withheld"] = hidden["place"]
        soft = next((t for t in taxa.get("blurred", []) if _matches(t, names)), None)
        if soft:
            reasons.append("place rounded")
            entry["blurred"] = soft["reason"]
        if reasons:
            out[str(key)] = {"name": name, "reasons": reasons, **entry}
    return {"schema": SCHEMA, "species": out, "counts": {"sensitive": len(out), **counts},
            "sources": {**taxa.get("sources", {}), "iucn": "IUCN Red List category of each species as reported by GBIF"},
            "about": "Sensitive: IUCN EW/CR/EN/VU, CITES-listed or trade-targeted. Public GBIF records stay mapped; "
                     "basinmap.org generalizes its own published positions for these species."}
