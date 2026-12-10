"""Stage 14 part 4: where and when each species was first recorded, per basin (spread over time).

`species_basins.json` lists, for the primary HydroBASINS level, every basin with records of each
species: [HYBAS_ID, first year, record count, records stated introduced]. The map uses it to
colour basins by the year a selected species (or genus/family) was first recorded there, and to
play that forward year by year. First year means the earliest dated GBIF record in the basin, not
the date the species arrived; undated records give 0.
"""
from __future__ import annotations

from typing import Any, Dict, List

from establishment import introduced_records

SCHEMA = "basinmap-species-basins/1"


def species_basins(version: str, level: int, payloads: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    out: Dict[str, List[List[Any]]] = {}
    for hid, p in payloads.items():
        for sp in p.get("species") or []:
            key = sp.get("taxonKey")
            if key in (None, "", 0):
                continue
            out.setdefault(str(key), []).append([str(hid), int(sp.get("firstYear") or 0), int(sp.get("count") or 0),
                                                 introduced_records(sp.get("est") or {})])
    for rows in out.values():
        rows.sort(key=lambda r: (r[1] or 9999, r[0]))
    return {"schema": SCHEMA, "release_version": version, "level": level,
            "columns": ["hybas_id", "first_year", "records", "stated_introduced_records"],
            "species": dict(sorted(out.items()))}
