#!/usr/bin/env python3
"""Stage 13: scheduled GBIF refresh.

Decides, for each dataset listed in data-pipeline/refresh.json, whether GBIF has changed enough
since the live release to be worth a rebuild, and prints the inputs for a "Build data release"
run. The scheduled workflow (.github/workflows/scheduled-refresh.yml) only ever builds to
staging; switching a refreshed release live stays a manual step.

    python3 data-pipeline/refresh_plan.py datasets --config data-pipeline/refresh.json
    python3 data-pipeline/refresh_plan.py plan --config data-pipeline/refresh.json --dataset default \
        --live-manifest live.json --new-count 512345 [--today 2027-01-02] [--force]

A rebuild is due when the GBIF record count for the query has moved by at least
min_change_pct since the live release's download, or when that download is older than
max_age_days (records are edited even when the count stays put), or when forced.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

DEFAULTS: Dict[str, Any] = {
    "enabled": True,
    "taxonomy": "col",
    "taxon_key": "",
    "col_release": "",
    "hydrobasins_level": "6",
    "hydrobasins_region": "all",
    "extra_levels": "3 8",
    "basinatlas": True,
    "basin_max_zoom": "7",
    "title": "",
    "min_change_pct": 0.5,
    "max_age_days": 90,
    "max_drop_pct": 10,  # 2026-12-11: a fall in GBIF's count at least this large is flagged in the summary
    "refresh_day": 3,  # day of the month the daily schedule checks this dataset (Stage 16 part 4)
}
DATASET_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,40}$")
VERSION = re.compile(r"^v[0-9A-Za-z.-]+$")
REFRESH_SUFFIX = re.compile(r"-r\d{8}$")


def load_config(path: Path) -> List[Dict[str, Any]]:
    """The datasets to refresh, with defaults filled in and every value checked."""
    raw = json.loads(Path(path).read_text())
    out: List[Dict[str, Any]] = []
    seen = set()
    for entry in raw.get("datasets", []):
        d = {**DEFAULTS, **entry}
        if not DATASET_ID.match(str(d.get("id", ""))):
            raise ValueError(f"bad dataset id {d.get('id')!r}")
        # Stage 16: "definition": true builds from data-pipeline/datasets/<id>.json (any dataset);
        # without it only the main map can be refreshed (its query and species-index root are given here).
        if not d.get("definition") and d["id"] != "default":
            raise ValueError(f"{d['id']}: datasets other than the main map need \"definition\": true")
        if d.get("definition"):
            import datasets as _defs  # noqa: E402
            _defs.load(d["id"])
            d["query"] = f"_dataset_{d['id']}.json"
            d["taxonomy"] = "col"
        if d["id"] in seen:
            raise ValueError(f"dataset {d['id']} listed twice")
        seen.add(d["id"])
        if not re.fullmatch(r"[A-Za-z0-9_.-]+\.json", str(d.get("query", ""))):
            raise ValueError(f"{d['id']}: query must be a file name in data-pipeline/queries/")
        if d["taxonomy"] not in ("col", "backbone"):
            raise ValueError(f"{d['id']}: taxonomy must be col or backbone")
        if d["taxonomy"] == "col" and d["taxon_key"] and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(d["col_release"])):
            raise ValueError(f"{d['id']}: col_release must be a date such as 2026-10-16")
        if not re.fullmatch(r"[0-9A-Za-z]*", str(d["taxon_key"])):
            raise ValueError(f"{d['id']}: bad taxon_key")
        if not re.fullmatch(r"[0-9 ]*", str(d["extra_levels"])):
            raise ValueError(f"{d['id']}: extra_levels must be numbers separated by spaces")
        if isinstance(d["refresh_day"], bool) or not isinstance(d["refresh_day"], int) or not 1 <= d["refresh_day"] <= 28:
            raise ValueError(f"{d['id']}: refresh_day must be a day of the month from 1 to 28")
        if float(d["min_change_pct"]) < 0 or int(d["max_age_days"]) < 1:
            raise ValueError(f"{d['id']}: min_change_pct must be >= 0 and max_age_days >= 1")
        if isinstance(d["max_drop_pct"], bool) or not isinstance(d["max_drop_pct"], (int, float)) or not 0 < d["max_drop_pct"] <= 100:
            raise ValueError(f"{d['id']}: max_drop_pct must be a number above 0 and at most 100")
        out.append(d)
    return out


def manifest_path(dataset_id: str) -> str:
    """Where a dataset's live manifest sits in the bucket."""
    return "releases/manifest.json" if dataset_id == "default" else f"releases/datasets/{dataset_id}/manifest.json"


def refresh_version(live_version: str, today: dt.date) -> str:
    """v0.10.0 -> v0.10.0-r20270102 (a refresh of v0.10.0 built on that day); an earlier refresh suffix is replaced."""
    if not VERSION.match(live_version or ""):
        raise ValueError(f"bad live version {live_version!r}")
    return f"{REFRESH_SUFFIX.sub('', live_version)}-r{today.strftime('%Y%m%d')}"


def _parse_date(value: Any) -> Optional[dt.date]:
    try:
        return dt.date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def decide(live_total: Optional[int], new_total: int, live_created: Any, today: dt.date,
           min_change_pct: float, max_age_days: int, force: bool = False,
           max_drop_pct: float = DEFAULTS["max_drop_pct"]) -> Dict[str, Any]:
    """Whether to rebuild, and why, in plain words for the run summary."""
    created = _parse_date(live_created)
    age = (today - created).days if created else None
    change = None
    if live_total:
        change = round(100.0 * (new_total - live_total) / live_total, 2)
    if force:
        reason, rebuild = "forced by hand", True
    elif change is not None and abs(change) >= min_change_pct:
        reason, rebuild = f"GBIF count changed by {change:+.2f}% (threshold {min_change_pct}%)", True
    elif age is not None and age >= max_age_days:
        reason, rebuild = f"the live download is {age} days old (limit {max_age_days})", True
    elif age is None and change is None:
        reason, rebuild = "neither the live download's size nor its date is known", True
    else:
        moved = "the live download's size is unknown" if change is None else f"GBIF count changed by {change:+.2f}% (threshold {min_change_pct}%)"
        reason, rebuild = (f"{moved} and the live download is "
                           f"{'of unknown age' if age is None else f'{age} days old'} (limit {max_age_days})"), False
    # 2026-12-11: a sharp fall usually means a dataset was withdrawn from GBIF, a query or taxonomy change, or a
    # GBIF problem, not fewer fish. The staging build still runs; the summary says to check before switching live.
    drop = change is not None and change <= -float(max_drop_pct)
    return {"rebuild": rebuild, "reason": reason, "change_pct": change, "age_days": age,
            "live_total": live_total, "new_total": new_total, "drop_warning": drop}


def build_inputs(d: Dict[str, Any], version: str) -> Dict[str, str]:
    """Inputs for the "Build data release" workflow. Always staging, always a fresh GBIF download."""
    if d.get("definition"):
        return {"version": version, "dataset": d["id"], "taxonomy": "col", "col_release": str(d["col_release"]),
                "hydrobasins_level": str(d["hydrobasins_level"]), "hydrobasins_region": str(d["hydrobasins_region"]),
                "extra_levels": str(d["extra_levels"]), "basinatlas": "true" if d["basinatlas"] else "false",
                "basin_max_zoom": str(d["basin_max_zoom"]), "download_key": "", "target": "staging", "publish": "true"}
    inputs = {
        "version": version,
        "query": d["query"],
        "taxonomy": d["taxonomy"],
        "taxon_key": str(d["taxon_key"]),
        "hydrobasins_level": str(d["hydrobasins_level"]),
        "hydrobasins_region": str(d["hydrobasins_region"]),
        "extra_levels": str(d["extra_levels"]),
        "basinatlas": "true" if d["basinatlas"] else "false",
        "basin_max_zoom": str(d["basin_max_zoom"]),
        "download_key": "",
        "dataset_title": str(d["title"]),
        "target": "staging",
        "publish": "true",
    }
    if d["taxonomy"] == "col" and d["col_release"]:
        inputs["col_release"] = str(d["col_release"])
    return inputs


def plan(d: Dict[str, Any], live: Optional[Dict[str, Any]], new_count: int, live_total: Optional[int],
         today: dt.date, force: bool = False) -> Dict[str, Any]:
    prov = (live or {}).get("provenance", {})
    live_version = (live or {}).get("current_version") or "v0.0.0"
    if live is None:
        verdict = {"rebuild": force, "reason": "forced by hand with no live release to compare with" if force else
                   "the live release could not be read (none yet, or the bucket was unreachable); run by hand with force to build anyway",
                   "change_pct": None, "age_days": None,
                   "live_total": live_total, "new_total": new_count}
    else:
        verdict = decide(live_total, new_count, prov.get("gbif_download_created"), today,
                         float(d["min_change_pct"]), int(d["max_age_days"]), force, float(d["max_drop_pct"]))
    if d["id"] != "default" and not REFRESH_SUFFIX.sub("", live_version).endswith(f"-{d['id']}"):
        # Release versions share one namespace per bucket: a group's versions always carry its id.
        live_version = f"{'v0.1.0' if live_version == 'v0.0.0' else live_version}-{d['id']}"
    version = refresh_version(live_version, today)
    return {"dataset": d["id"], "live_version": (live or {}).get("current_version"),
            "live_download_key": download_key(prov) or None, "version": version, **verdict,
            "inputs": build_inputs(d, version) if verdict["rebuild"] else None}


DOWNLOAD_KEY = re.compile(r"^\d{7}-\d{15}$")


def download_key(prov: Dict[str, Any]) -> str:
    """The live release's GBIF download key. Releases built before 2026-12-10 stored a species ID in
    gbif_download_key (a build bug), so fall back to the key in gbif_download_url."""
    key = str((prov or {}).get("gbif_download_key") or "")
    if DOWNLOAD_KEY.match(key):
        return key
    m = re.search(r"/(\d{7}-\d{15})\.zip", str((prov or {}).get("gbif_download_url") or ""))
    return m.group(1) if m else ""


def manifest_total(manifest: Optional[Dict[str, Any]]) -> int:
    """Records in the live release's download: the manifest's own count, else asked of GBIF; 0 if unknown."""
    prov = (manifest or {}).get("provenance") or {}
    try:
        n = int(prov.get("gbif_total_records") or 0)
    except (TypeError, ValueError):
        n = 0
    return n if n > 0 else live_total(download_key(prov))


def live_total(key: str) -> int:
    """totalRecords of the live release's GBIF download (public API, no sign-in); 0 when unknown."""
    if not re.fullmatch(r"\d{7}-\d{15}", key or ""):
        return 0
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import ingest_gbif_download as ingest  # noqa: E402

    try:
        return int(ingest.client_from_env().get_json(f"/occurrence/download/{key}").get("totalRecords") or 0)
    except Exception as exc:  # a GBIF hiccup must not stop the other datasets
        print(f"warning: could not read GBIF download {key}: {exc}", file=sys.stderr)
        return 0


def summary_line(p: Dict[str, Any]) -> str:
    head = f"**{p['dataset']}** (live {p['live_version'] or 'none'})"
    if p["rebuild"]:
        line = f"- {head}: building **{p['version']}** on staging, because {p['reason']}."
    else:
        line = f"- {head}: no rebuild, {p['reason']}."
    if p.get("drop_warning"):
        line += (f"\n  **Warning: GBIF now has {abs(p['change_pct']):.1f}% fewer records** ({p['live_total']:,} in the live "
                 f"release, {p['new_total']:,} now). Usually a dataset withdrawn from GBIF, or a query or taxonomy change. "
                 "Check GBIF and the staging build's record-drop table before switching anything live.")
    return line


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("datasets", help="Print the enabled dataset ids, one per line")
    s.add_argument("--config", type=Path, required=True)
    s.add_argument("--only", default="", help="Limit to this dataset id")
    s.add_argument("--day", type=int, default=0, help="Only datasets whose refresh_day is this day (0 = any)")
    s = sub.add_parser("manifest-path", help="Print a dataset's live manifest path in the bucket")
    s.add_argument("--dataset", required=True)
    s = sub.add_parser("query-file", help="Print the dataset's query file name (writing it for a definition)")
    s.add_argument("--config", type=Path, required=True)
    s.add_argument("--dataset", required=True)
    s = sub.add_parser("live-total", help="Records in a GBIF download (0 if unknown)")
    s.add_argument("--key", default="")
    s.add_argument("--manifest", type=Path, default=None, help="Read the count (or the key) from this live manifest")
    s = sub.add_parser("plan", help="Decide on one dataset; prints JSON with the build inputs")
    s.add_argument("--config", type=Path, required=True)
    s.add_argument("--dataset", required=True)
    s.add_argument("--live-manifest", type=Path, help="The dataset's live manifest (missing = no live release)")
    s.add_argument("--live-total", type=int, default=0, help="Records in the live release's GBIF download (0 = unknown)")
    s.add_argument("--new-count", type=int, required=True, help="GBIF record count for the query today")
    s.add_argument("--today", default="")
    s.add_argument("--force", action="store_true")
    args = ap.parse_args(argv)

    if args.cmd == "manifest-path":
        if not DATASET_ID.match(args.dataset):
            raise SystemExit("bad dataset id")
        print(manifest_path(args.dataset))
        return 0
    if args.cmd == "live-total":
        if args.manifest is not None:
            m = json.loads(args.manifest.read_text()) if args.manifest.is_file() and args.manifest.stat().st_size else None
            print(manifest_total(m))
        else:
            print(live_total(args.key))
        return 0
    datasets = load_config(args.config)
    if args.cmd == "query-file":
        d = next((x for x in datasets if x["id"] == args.dataset), None)
        if d is None:
            raise SystemExit(f"dataset {args.dataset} is not in {args.config}")
        if d.get("definition"):
            import datasets as _defs  # noqa: E402
            print(_defs.resolve(d["id"])["QUERY"])
        else:
            print(d["query"])
        return 0
    if args.cmd == "datasets":
        for d in datasets:
            if d["enabled"] and (not args.only or d["id"] == args.only) and (not args.day or d["refresh_day"] == args.day):
                print(d["id"])
        return 0
    d = next((x for x in datasets if x["id"] == args.dataset), None)
    if d is None:
        raise SystemExit(f"dataset {args.dataset} is not in {args.config}")
    live = None
    if args.live_manifest and args.live_manifest.is_file() and args.live_manifest.stat().st_size:
        live = json.loads(args.live_manifest.read_text())
    today = dt.date.fromisoformat(args.today) if args.today else dt.datetime.now(dt.timezone.utc).date()
    result = plan(d, live, args.new_count, args.live_total or None, today, args.force)
    result["summary"] = summary_line(result)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
