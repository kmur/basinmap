"""Climate table of the shared base (2026-12-15): every level 6 basin's monthly climate in one file.

The site's "Basins with a similar climate" view (frontend ``climatematch.ts``) compares a species' basins with
every basin in the world. The basin tiles already carry the monthly values, but the browser cannot read every
basin from them, so the base gets one small table: per basin its 12 monthly mean air temperatures (tenths of a
degree C) and 12 monthly rainfall totals (mm), from BasinATLAS v1.0 (WorldClim v1.4, 1950-2000 averages).
Basins with any month missing are left out (the island stand-ins have no BasinATLAS values).

A base is immutable: the table is an addition under ``base/<id>/addons/``; existing keys never change. Bases built
from now on include it; an existing base gets it with ``base_build.py climate`` and ``publish-addons``.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from hydroatlas import basin_environment

SCHEMA = "basinmap-climate/1"
LEVEL = 6
ADDON_PATH = "addons/climate_l06.json"
SOURCE = "WorldClim v1.4 (Hijmans et al. 2005), 1950-2000 averages, via BasinATLAS v1.0 (Linke et al. 2019)"


def _months(vals: Any) -> Optional[List[float]]:
    if not isinstance(vals, list) or len(vals) < 12:
        return None
    out = []
    for v in vals[:12]:
        if v is None:
            return None
        out.append(float(v))
    return out


def climate_rows(atlas: Dict[str, Any]) -> List[List[int]]:
    """[HYBAS_ID, t01..t12 (0.1 degC), p01..p12 (mm)] for every basin with all 24 values, by HYBAS_ID."""
    rows: List[List[int]] = []
    for hid in sorted(atlas.get("basins", {}), key=lambda h: int(h)):
        env = basin_environment(atlas, hid)
        if not env:
            continue
        t = _months(env["monthly"].get("air_temp_c"))
        p = _months(env["monthly"].get("precip_mm"))
        if t is None or p is None:
            continue
        rows.append([int(hid)] + [int(round(v * 10)) for v in t] + [max(0, int(round(v))) for v in p])
    return rows


def climate_table(atlas: Dict[str, Any], base_id: str) -> Dict[str, Any]:
    rows = climate_rows(atlas)
    return {
        "schema": SCHEMA, "base_id": base_id, "level": LEVEL, "basins": len(rows),
        "columns": ["hybas_id"] + [f"t{m:02d}" for m in range(1, 13)] + [f"p{m:02d}" for m in range(1, 13)],
        "units": {"t": "tenths of a degree C (monthly mean air temperature)", "p": "mm (monthly rainfall)"},
        "source": SOURCE,
        "note": "Air climate averaged over each basin; not water temperature. Basins with a missing month are left out.",
        "rows": rows,
    }
