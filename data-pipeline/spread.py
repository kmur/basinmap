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
    # 2026-12-11: a label for each basin, once: its name (HydroBASINS names few basins, so this is often
    # "HydroBASINS <Pfafstetter code>", as on the basin panel) and the country with most of its records.
    info: Dict[str, List[str]] = {}
    for hid, p in payloads.items():
        if not p.get("species"):
            continue
        name = str((p.get("basin") or {}).get("basin_name") or "").strip()[:120]
        countries = p.get("countries") or {}
        top = max(countries.items(), key=lambda kv: (kv[1], kv[0]))[0] if countries else ""
        info[str(hid)] = [name, str(top)[:8]]
    return {"schema": SCHEMA, "release_version": version, "level": level,
            "columns": ["hybas_id", "first_year", "records", "stated_introduced_records"],
            "species": dict(sorted(out.items())),
            "basin_info": dict(sorted(info.items())), "basin_info_columns": ["name", "main_country"]}


COOCCURRENCE_SCHEMA = "basinmap-cooccurrence/1"
COOCCURRENCE_TOP = 15


def cooccurrence(version: str, level: int, payloads: Dict[str, Dict[str, Any]], top: int = COOCCURRENCE_TOP) -> Dict[str, Any]:
    """Stage 15 part 3: for each species, the species most often recorded in the same basins.

    {key: {"basins": n, "with": [[other key, shared basins], ...]}}, most shared first. "Recorded in the
    same basin" only: it says nothing about sharing a habitat, and well-surveyed basins weigh more.
    """
    basins_of: Dict[str, int] = {}
    pairs: Dict[str, Dict[str, int]] = {}
    for p in payloads.values():
        keys = sorted({str(sp["taxonKey"]) for sp in p.get("species") or [] if sp.get("taxonKey") not in (None, "", 0)})
        for k in keys:
            basins_of[k] = basins_of.get(k, 0) + 1
        for i, a in enumerate(keys):
            row = pairs.setdefault(a, {})
            for b in keys[i + 1:]:
                row[b] = row.get(b, 0) + 1
                other = pairs.setdefault(b, {})
                other[a] = other.get(a, 0) + 1
    out = {}
    for k, n in sorted(basins_of.items()):
        ranked = sorted((pairs.get(k) or {}).items(), key=lambda kv: (-kv[1], kv[0]))[:top]
        out[k] = {"basins": n, "with": [[o, c] for o, c in ranked]}
    return {"schema": COOCCURRENCE_SCHEMA, "release_version": version, "level": level, "species": out}


PROFILE_SCHEMA = "basinmap-profiles/1"
PROFILE_QUANTILES = (0.0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0)


def _quantile(sorted_vals: List[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    pos = (len(sorted_vals) - 1) * q
    lo = int(pos)
    hi = min(lo + 1, len(sorted_vals) - 1)
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (pos - lo)


def _weighted_median(pairs: List[List[float]]) -> float:
    pairs = sorted(pairs)
    total = sum(w for _, w in pairs)
    acc = 0.0
    for v, w in pairs:
        acc += w
        if acc >= total / 2:
            return v
    return pairs[-1][0] if pairs else 0.0


def profiles(version: str, level: int, payloads: Dict[str, Dict[str, Any]], min_basins: int = 1) -> Dict[str, Any]:
    """Stage 15 part 4: environmental conditions across the basins where each species is recorded.

    For each env_* value on the basin (BasinATLAS, display units) and each species: the minimum, 10th, 25th,
    50th, 75th and 90th percentiles and maximum over its basins (each basin counted once), plus the median
    weighted by records. Monthly air temperature and rainfall (env_tMM, env_pMM) give a median per month.
    "Conditions where it has been recorded", not tolerance limits.
    """
    vals: Dict[str, Dict[str, List[List[float]]]] = {}
    basins_n: Dict[str, int] = {}
    keys_seen: set = set()
    for p in payloads.values():
        b = p.get("basin") or {}
        env = {k: float(v) for k, v in b.items() if k.startswith("env_") and isinstance(v, (int, float))}
        if not env:
            continue
        keys_seen.update(env)
        for sp in p.get("species") or []:
            k = sp.get("taxonKey")
            if k in (None, "", 0):
                continue
            k = str(k)
            basins_n[k] = basins_n.get(k, 0) + 1
            row = vals.setdefault(k, {})
            for ek, ev in env.items():
                row.setdefault(ek, []).append([ev, float(sp.get("count") or 1)])
    scalar_keys = sorted(k for k in keys_seen if not (k[4:5] in ("t", "p") and k[5:].isdigit()))
    month_keys = {"t": [f"env_t{m:02d}" for m in range(1, 13)], "p": [f"env_p{m:02d}" for m in range(1, 13)]}
    out: Dict[str, Any] = {}
    for k, row in sorted(vals.items()):
        if basins_n.get(k, 0) < min_basins:
            continue
        v = {}
        for ek in scalar_keys:
            pairs = row.get(ek)
            if not pairs:
                continue
            sv = sorted(x for x, _ in pairs)
            v[ek[4:]] = [round(_quantile(sv, q), 1) for q in PROFILE_QUANTILES] + [round(_weighted_median(pairs), 1)]
        months = {}
        for tag, mk in month_keys.items():
            meds = []
            for ek in mk:
                pairs = row.get(ek)
                meds.append(round(_quantile(sorted(x for x, _ in pairs), 0.5), 1) if pairs else None)
            if any(m is not None for m in meds):
                months[tag] = meds
        out[k] = {"n": basins_n[k], "v": v, **({"m": months} if months else {})}
    return {"schema": PROFILE_SCHEMA, "release_version": version, "level": level,
            "columns": ["min", "p10", "p25", "median", "p75", "p90", "max", "record_weighted_median"],
            "species": out}
