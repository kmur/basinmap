#!/usr/bin/env python3
"""A readable summary of a built release for the GitHub run page (Build data release > Summary).

    python3 data-pipeline/release_summary.py build-r2/releases/v0.1.0-x/release_manifest.json

Records, species, basins, records outside every basin and how far they lie (land and sea apart when the
build had the GSHHG land check), new-record alerts, and checks that catch known build problems
(for example a download key that is not a GBIF download key).
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List

BANDS = ["<=0.1", "<=0.25", "<=0.5", "<=1", "<=2", "<=5", "<=10", "<=25", "<=50"]


def _n(v: Any) -> str:
    return f"{v:,}" if isinstance(v, (int, float)) and not isinstance(v, bool) else str(v if v is not None else "")


def _cell(v: Any) -> str:
    """Text for a Markdown table cell (names come from GBIF data)."""
    return " ".join(str(v).split()).replace("|", "/").replace("<", "").replace(">", "")[:80]


def _share(part: Any, whole: Any) -> str:
    try:
        return f"{100.0 * float(part) / float(whole):.1f}%" if whole else ""
    except (TypeError, ValueError):
        return ""


def summary_markdown(m: Dict[str, Any]) -> str:
    c = m.get("counts", {}) or {}
    p = m.get("provenance", {}) or {}
    lines: List[str] = []
    occ = c.get("occurrences", 0)
    outside = c.get("unassigned_occurrences", 0)
    lines += ["| | |", "|---|---|",
              f"| Release | {m.get('current_version', '')} |",
              f"| GBIF DOI | {p.get('gbif_doi', '')} |",
              f"| Records | {_n(occ)} |",
              f"| Species | {_n(c.get('species'))} ({_n(c.get('threatened_species'))} threatened) |",
              f"| Basins (level {p.get('hydrobasins', {}).get('level', '')}) | {_n(c.get('basins'))} |",
              f"| Records outside every basin | {_n(outside)} ({_share(outside, occ)}) |",
              f"| Snapped to a basin | {_n(c.get('snapped_occurrences', 0))} (at sea within {c.get('coastal_snap_km', 0)} km, "
              f"on land within {c.get('land_snap_km', 0)} km) |"]
    if "excluded_fossil" in c:
        lines.append(f"| Left out: paleontology | {_n(c.get('excluded_fossil', 0))} |")
    if "dropped_offshore" in c:
        lines.append(f"| Left out: at sea, more than {c.get('offshore_max_km', 1)} km from the shore | "
                     f"{_n(c.get('dropped_offshore', 0))} |")
    st = (m.get("layers") or {}).get("states")  # 2026-12-12: states and provinces
    if isinstance(st, dict):
        how = st.get("assignment") or {}
        none = sum(int(how.get(k, 0) or 0) for k in ("none", "no_divisions", "no_country"))
        lines.append(f"| States and provinces | {_n(st.get('count'))} with records; {_n(how.get('inside', 0))} records inside one, "
                     f"{_n(how.get('near', 0))} within {st.get('near_km', '')} km, {_n(none)} in none |")
    else:
        lines.append("| States and provinces | not in this build (no Natural Earth file) |")
    for key, label in (("dropped_offshore_species", "species"), ("dropped_offshore_countries", "countries"),
                       ("dropped_offshore_squares", "places (0.5 degree squares, by south-west corner)")):
        top = c.get(key) or []
        if top:
            lines += ["", f"**Left out at sea, top {label}** (more than {c.get('offshore_max_km', 1)} km from the shore; "
                          "brackish and estuarine species show up here):", "", "| | Records |", "|---|---|"]
            lines += [f"| {_cell(name)} | {_n(n)} |" for name, n in top[:10]]
    cum = c.get("outside_basin_within_km") or {}
    land = c.get("outside_basin_on_land_within_km")
    sea = c.get("outside_basin_at_sea_within_km")
    if cum:
        lines += ["", "**Records outside every basin, by distance to the nearest basin** (how many a limit would bring in):", ""]
        if land is not None and sea is not None:
            lines += [f"Land check ({(p.get('landmask') or {}).get('file', 'land mask')}): "
                      f"{_n(c.get('outside_basin_on_land'))} on land, {_n(c.get('outside_basin_at_sea'))} at sea.", "",
                      "| Within | All | On land | At sea |", "|---|---|---|---|"]
            lines += [f"| {b[2:]} km | {_n(cum.get(b, 0))} | {_n(land.get(b, 0))} | {_n(sea.get(b, 0))} |" for b in BANDS]
        else:
            lines += ["No land check in this build (GSHHG not available).", "", "| Within | Records |", "|---|---|"]
            lines += [f"| {b[2:]} km | {_n(cum.get(b, 0))} |" for b in BANDS]
    rd = m.get("record_drops")
    if rd:
        rule = rd.get("rule") or {}
        against = rd.get("previous_version") or "the live release"
        if rd.get("flagged"):
            lines += ["", f"**Warning: {_n(rd['flagged'])} species have far fewer records than in {against}** "
                          f"(lost more than {rule.get('min_share', 0.1):.0%} and more than {_n(rule.get('min_records', 100))} records). "
                          "Check for a changed build rule, a withdrawn GBIF dataset or a name change before publishing:", "",
                      "| Species | Family | Before | Now | Change |", "|---|---|---|---|---|"]
            lines += [f"| {_cell(name)} | {_cell(fam)} | {_n(b)} | {_n(a)} | {_share(a - b, b)} |"
                      for name, fam, b, a in (rd.get("listed") or [])[:15]]
        else:
            lines += ["", f"No species lost more than {rule.get('min_share', 0.1):.0%} of its records since {against}."]
    al = (m.get("layers", {}) or {}).get("alerts")
    if al:
        lines += ["", ("New-record alerts: first release of this map (the baseline)." if al.get("baseline") else
                       f"New-record alerts against {al.get('previous_version')}: {_n(al.get('alerts'))} "
                       f"({_n(al.get('possible_introductions', 0))} possible introductions).")]
    checks: List[str] = []
    key = str(p.get("gbif_download_key") or "")
    if not re.fullmatch(r"\d{7}-\d{15}", key):
        checks.append(f"GBIF download key `{key}` is not a download key")
    if occ and outside / max(occ, 1) > 0.15:
        checks.append(f"{_share(outside, occ)} of records fall outside every basin")
    if "landmask" not in p:
        checks.append("no land check (GSHHG download failed or not configured)")
    lines += ["", "Checks: " + ("; ".join(checks) if checks else "all fine") + "."]
    return "\n".join(lines) + "\n"


def main(argv: List[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 2
    path = Path(argv[1])
    if not path.is_file():
        print(f"(no manifest at {path})")
        return 0
    print(summary_markdown(json.loads(path.read_text("utf-8"))), end="")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
