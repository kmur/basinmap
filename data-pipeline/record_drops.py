"""Species whose record count fell sharply since the live release (2026-12-11).

The build fetches the live release's ``species_index.json`` (rows with ``key``, ``name``, ``family`` and
``occurrence_count``) and compares each species' count with this build's. A species is flagged when it lost
more than ``min_share`` of its records and more than ``min_records`` records. Such a drop usually means a
build rule changed (the 1 km offshore rule took a third of Lucania parva's records), a big dataset was
withdrawn or re-published on GBIF, or names moved between species. It is a warning for the person running
the build, shown in the build summary and kept in the release manifest; nothing is left out because of it.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

MIN_SHARE = 0.10
MIN_RECORDS = 100
MAX_LISTED = 50


def load_previous(path: Optional[Path]) -> Optional[Dict[str, Dict[str, Any]]]:
    """{key: row} from a previous species index, or None when there is none or it cannot be read."""
    if path is None or not Path(path).is_file():
        return None
    try:
        doc = json.loads(Path(path).read_text("utf-8"))
    except (OSError, ValueError):
        return None
    rows = doc.get("species") if isinstance(doc, dict) else None
    if not isinstance(rows, list):
        return None
    return {str(r.get("key")): r for r in rows if isinstance(r, dict) and r.get("key") not in (None, "")}


def compare(previous: Dict[str, Dict[str, Any]], current: Dict[str, int], previous_version: Optional[str] = None,
            min_share: float = MIN_SHARE, min_records: int = MIN_RECORDS, max_listed: int = MAX_LISTED) -> Dict[str, Any]:
    """Sharp drops, largest loss first: {"previous_version", "rule", "flagged", "listed": [[name, family, before, after]],
    "records_before", "records_after"} where the record totals cover species in both releases' index."""
    drops: List[List[Any]] = []
    before_total = after_total = 0
    for key, row in previous.items():
        try:
            before = int(row.get("occurrence_count") or 0)
        except (TypeError, ValueError):
            continue
        after = int(current.get(key, 0))
        before_total += before
        after_total += after
        lost = before - after
        if before > 0 and lost > min_records and lost > min_share * before:
            drops.append([str(row.get("name") or key), str(row.get("family") or ""), before, after])
    drops.sort(key=lambda d: (d[3] - d[2], d[0]))
    return {"previous_version": previous_version, "rule": {"min_share": min_share, "min_records": min_records},
            "flagged": len(drops), "listed": drops[:max_listed],
            "records_before": before_total, "records_after": after_total}
