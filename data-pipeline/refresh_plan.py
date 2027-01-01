#!/usr/bin/env python3
"""Scheduled GBIF refresh: which map to rebuild today, if any.

Rules (owner, 2027-01-01): every map is rebuilt from a fresh GBIF download before its data is
max_age_days (120) old. A change in GBIF's record count alone does not start a build. A serious
error is handled by hand, with force. Settings: data-pipeline/refresh.json.

The daily workflow (.github/workflows/scheduled-refresh.yml) starts at most one build, on staging.
A staging build of a map that is already in the menu goes live on staging by itself; production is
never built from here.

    python3 data-pipeline/refresh_plan.py choose --runs runs.json          # today's choice, as JSON
    python3 data-pipeline/refresh_plan.py choose --dataset shads --force   # a serious error
    python3 data-pipeline/refresh_plan.py gate --dataset shads --version v0.1.1-shads-r20270410
    python3 data-pipeline/refresh_plan.py forecast                         # when each map's turn comes

Spreading: most maps were first built within two weeks, so they would all fall due together. A build
therefore starts as soon as waiting one more day would leave too few days for the maps behind it
(one a day, each due slack_days before its limit). After the first round they stay a day apart.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence

sys.path.insert(0, str(Path(__file__).resolve().parent))

HERE = Path(__file__).resolve().parent
CONFIG = HERE / "refresh.json"
STAGING = "https://staging.basinmap.org/api/r2"
UA = "basinmap-scheduled-refresh/2"
DATASET_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,40}$")
VERSION = re.compile(r"^v[0-9A-Za-z.-]+$")
REFRESH_SUFFIX = re.compile(r"-r\d{8}$")
UUID = re.compile(r"^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")
LARGE_MAP_RECORDS = 1_500_000  # as in scripts/production_plan.py: above this a build needs swap and more disk


def load_config(path: Path = CONFIG) -> Dict[str, Any]:
    c = json.loads(Path(path).read_text("utf-8"))
    for field in ("max_age_days", "slack_days", "min_age_days", "retry_days"):
        if isinstance(c.get(field), bool) or not isinstance(c.get(field), int) or c[field] < 0:
            raise ValueError(f"{field} must be a whole number of days")
    if not c["min_age_days"] < c["max_age_days"] - c["slack_days"]:
        raise ValueError("min_age_days must be below max_age_days - slack_days")
    if not 0 < float(c.get("max_drop_pct", 0)) <= 100:
        raise ValueError("max_drop_pct must be above 0 and at most 100")
    b = c.get("build") or {}
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(b.get("col_release", ""))):
        raise ValueError("build.col_release must be a date such as 2026-10-16")
    if not re.fullmatch(r"[0-9 ]*", str(b.get("extra_levels", ""))):
        raise ValueError("build.extra_levels must be numbers separated by spaces")
    for did in c.get("skip") or {}:
        if not DATASET_ID.match(did):
            raise ValueError(f"bad map id {did!r} in skip")
    for h in c.get("holds") or []:
        if not UUID.match(str(h.get("dataset_key", ""))) or not h.get("name") or not h.get("why") \
                or not 0 < float(h.get("min_species_share", 0)) <= 1:
            raise ValueError(f"a hold needs dataset_key, name, why and min_species_share: {h}")
    return c


# ---- the maps as they are on staging ---------------------------------------------------------------

def fetch_json(url: str) -> Any:
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def parse_date(value: Any) -> Optional[dt.date]:
    try:
        return dt.date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def map_state(did: str, manifest: Dict[str, Any]) -> Dict[str, Any]:
    prov = manifest.get("provenance") or {}
    return {"id": did, "version": str(manifest.get("current_version") or ""),
            "created": parse_date(prov.get("gbif_download_created")),
            "records": int(prov.get("gbif_total_records") or 0),
            "base_id": str(((manifest.get("layers") or {}).get("base") or {}).get("id") or "")}


def read_maps(config: Dict[str, Any], get: Callable[[str], Any] = fetch_json, data: str = STAGING,
              only: str = "", defs: Path = HERE / "datasets") -> Dict[str, Any]:
    """Every map in staging's menu with a definition. Copies without one (publish_as) cannot be rebuilt."""
    maps, problems = [], []
    for d in get(data + "/releases/datasets.json").get("datasets") or []:
        did = str(d.get("id"))
        if (only and did != only) or not DATASET_ID.match(did) or not (defs / f"{did}.json").is_file():
            continue
        if did in (config.get("skip") or {}) and not only:
            continue
        try:
            m = map_state(did, get(data + str(d["manifest_path"])))
            if not m["created"] or not VERSION.match(m["version"]):
                raise ValueError("its release has no download date or version")
            maps.append(m)
        except Exception as exc:  # one unreadable map must not stop the others
            problems.append(f"{did}: could not be read ({exc})")
    return {"maps": maps, "problems": problems}


# ---- GBIF faults that stop scheduled builds ----------------------------------------------------------

def active_holds(config: Dict[str, Any], get: Optional[Callable[[str], Any]] = None) -> List[str]:
    """The holds still in force, in words. If GBIF cannot be asked, the hold stands."""
    if get is None:
        import ingest_gbif_download as ingest
        get = ingest.client_from_env().get_json
    out = []
    for h in config.get("holds") or []:
        try:
            r = get(f"/occurrence/search?datasetKey={h['dataset_key']}&limit=0&facet=speciesKey&facetLimit=1000")
            named = sum(int(c["count"]) for f in r.get("facets") or [] for c in f.get("counts") or [])
            total = int(r["count"])
            if total and named / total >= float(h["min_species_share"]):
                continue
            out.append(f"{h['name']}: {h['why']} (checked now: {named:,} of {total:,} named to species among its 1,000 commonest)")
        except Exception as exc:
            out.append(f"{h['name']}: GBIF could not be asked whether the fault is over ({exc})")
    return out


# ---- choosing ----------------------------------------------------------------------------------------

def build_needed(maps: List[Dict[str, Any]], config: Dict[str, Any], today: dt.date) -> bool:
    """Would skipping today leave too few days to build every map, one a day, slack_days before its limit?"""
    days = config["max_age_days"] - config["slack_days"]
    left = sorted((m["created"] + dt.timedelta(days=days) - today).days for m in maps)
    return any(d < i for i, d in enumerate(left, 1))


def pick(maps: List[Dict[str, Any]], config: Dict[str, Any], today: dt.date,
         tried: Sequence[str] = ()) -> Optional[Dict[str, Any]]:
    """The oldest map not tried lately, if a build is needed today."""
    if not build_needed(maps, config, today):
        return None
    for m in sorted(maps, key=lambda m: (m["created"], m["id"])):
        if m["id"] not in tried and (today - m["created"]).days >= config["min_age_days"]:
            return m
    return None


def recent_runs(runs: List[Dict[str, Any]], today: dt.date, retry_days: int) -> Dict[str, Any]:
    """From GitHub's list of "Build data release" runs: maps tried lately, and staging builds not finished.

    A run's title is "<map> <version>[ on base] to <site>[ (not published)]"."""
    tried, busy = set(), []
    for r in runs:
        m = re.match(r"^(\S+) (v\S+)(?: on base)? to (staging|production)\b", str(r.get("display_title") or ""))
        if not m or m.group(3) != "staging":
            continue
        if r.get("status") != "completed":
            busy.append(f"{m.group(1)} {m.group(2)}")
        started = parse_date(r.get("created_at"))
        if REFRESH_SUFFIX.search(m.group(2)) and started and (today - started).days < retry_days:
            tried.add(m.group(1))
    return {"tried": sorted(tried), "busy": busy}


def refresh_version(m: Dict[str, Any], today: dt.date) -> str:
    """v0.1.1-shads -> v0.1.1-shads-r20270410; an earlier refresh suffix is replaced. Maps share one
    namespace of versions per bucket, so every map but the main one carries its id."""
    if not VERSION.match(m["version"]):
        raise ValueError(f"bad live version {m['version']!r}")
    v = REFRESH_SUFFIX.sub("", m["version"])
    if m["id"] != "default" and not v.endswith(f"-{m['id']}"):
        v += f"-{m['id']}"
    return f"{v}-r{today.strftime('%Y%m%d')}"


def build_inputs(m: Dict[str, Any], config: Dict[str, Any], today: dt.date, count: int, force: bool) -> Dict[str, str]:
    """Inputs of "Build data release": always staging and a fresh download, on the base the map is on now."""
    b = config["build"]
    size = max(count, m["records"])
    large = {"max_records": str(max(2_000_000, -(-int(size * 1.2) // 1_000_000) * 1_000_000))} if size > LARGE_MAP_RECORDS else {}
    return {"version": refresh_version(m, today), "dataset": m["id"], "taxonomy": "col",
            "col_release": str(b["col_release"]), "hydrobasins_level": str(b["hydrobasins_level"]),
            "hydrobasins_region": str(b["hydrobasins_region"]), "extra_levels": str(b["extra_levels"]),
            "basinatlas": "true" if b["basinatlas"] else "false", "basin_max_zoom": str(b["basin_max_zoom"]),
            "download_key": "", "target": "staging", "publish": "true",
            **({"base_id": m["base_id"]} if m["base_id"] else {}), **large,
            **({"force_refresh": "true"} if force else {})}


def gbif_count(did: str) -> int:
    import datasets as defs
    import ingest_gbif_download as ingest
    return ingest.client_from_env().count_predicate(ingest.public_request(defs.query(defs.load(did))["request"])["predicate"])


def choose(config: Dict[str, Any], state: Dict[str, Any], runs: List[Dict[str, Any]], today: dt.date,
           holds: List[str], count: Callable[[str], int], only: str = "", force: bool = False) -> Dict[str, Any]:
    maps, lines, errors = state["maps"], [], list(state["problems"])
    ages = {m["id"]: (today - m["created"]).days for m in maps}
    late = sorted((i for i, a in ages.items() if a > config["max_age_days"]), key=lambda i: -ages[i])
    if late:
        errors.append(f"past the limit of {config['max_age_days']} days: " + ", ".join(f"{i} ({ages[i]} days)" for i in late))
    if not maps and not errors:
        errors.append(f"no map {only!r} on staging" if only else "no maps found on staging")
    recent = recent_runs(runs, today, config["retry_days"])
    chosen = None
    if force:
        if not only:
            raise ValueError("force needs one map's id")
        chosen = maps[0] if maps else None
        why = "asked for by hand"
    else:
        chosen = pick(maps, config, today, recent["tried"])
        why = f"its data is {ages[chosen['id']]} days old (limit {config['max_age_days']})" if chosen else ""
    for h in holds:
        lines.append(f"- **Hold:** {h}.")
    if chosen and recent["busy"]:
        lines.append(f"- {chosen['id']} is next, but a staging build is not finished ({', '.join(recent['busy'])}). Trying again tomorrow.")
        chosen = None
    elif chosen and holds and not force:
        lines.append(f"- {chosen['id']} is next, but nothing is built while a hold lasts.")
        chosen = None
    elif not chosen and maps:
        oldest = max(ages, key=lambda i: ages[i])
        lines.append(f"- Nothing to build today: the oldest of {len(maps)} map(s) is {oldest}, {ages[oldest]} days old (limit {config['max_age_days']}).")
    inputs = None
    if chosen:
        try:
            n = count(chosen["id"])
            inputs = build_inputs(chosen, config, today, n, force)
            lines.append(f"- **{chosen['id']}** (now {chosen['version']}): building **{inputs['version']}** on staging, because {why}.")
            old = chosen["records"]
            if old and n <= old * (1 - float(config["max_drop_pct"]) / 100):
                lines.append(f"  **Warning: GBIF now has {100 * (old - n) / old:.1f}% fewer records** ({old:,} in the release on staging, "
                             f"{n:,} now). Check GBIF and the build's record-drop table before building production.")
        except Exception as exc:
            errors.append(f"{chosen['id']}: GBIF's record count failed, nothing built ({exc})")
    lines += [f"- **Problem:** {e}." for e in errors]
    return {"dataset": chosen["id"] if inputs else None, "inputs": inputs, "errors": errors, "summary": "\n".join(lines)}


def gate(config: Dict[str, Any], version: str, did: str, forced: bool, today: dt.date,
         maps: Callable[[], Dict[str, Any]], holds: Callable[[], List[str]]) -> Dict[str, Any]:
    """Whether "Build data release" may go on. Only scheduled refreshes (…-rYYYYMMDD) not forced by hand are judged.

    The schedule runs from main and the build from staging, so this also holds back an older schedule on main."""
    if not REFRESH_SUFFIX.search(version) or forced:
        return {"go": True, "why": "not a scheduled refresh" if not forced else "forced by hand"}
    state = maps()
    if state["problems"] or not state["maps"]:
        return {"go": False, "why": "; ".join(state["problems"]) or f"no map {did!r} on staging"}
    age = (today - state["maps"][0]["created"]).days
    if age < config["min_age_days"]:
        return {"go": False, "why": f"{did}'s data is only {age} days old; maps are rebuilt by {config['max_age_days']} days, "
                                    f"and not before {config['min_age_days']} unless forced by hand"}
    h = holds()
    return {"go": not h, "why": "; ".join(h) or f"{did}'s data is {age} days old"}


def forecast(maps: List[Dict[str, Any]], config: Dict[str, Any], today: dt.date, days: int = 240) -> List[Dict[str, Any]]:
    """The builds to come if every one succeeds on the day it starts."""
    maps = [dict(m) for m in maps]
    out = []
    for i in range(days):
        day = today + dt.timedelta(days=i)
        m = pick(maps, config, day)
        if m:
            out.append({"day": day.isoformat(), "id": m["id"], "age": (day - m["created"]).days})
            m["created"] = day
    return out


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["choose", "gate", "forecast"])
    ap.add_argument("--config", type=Path, default=CONFIG)
    ap.add_argument("--dataset", default="", help="Only this map")
    ap.add_argument("--force", action="store_true", help="Build it whatever its age, and despite a hold")
    ap.add_argument("--version", default="", help="gate: the version about to be built")
    ap.add_argument("--runs", type=Path, default=None, help='choose: GitHub\'s list of "Build data release" runs')
    ap.add_argument("--data", default=STAGING)
    ap.add_argument("--today", default="")
    a = ap.parse_args(argv)
    if a.dataset and not DATASET_ID.match(a.dataset):
        raise SystemExit("bad map id")
    config = load_config(a.config)
    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(dt.timezone.utc).date()

    def maps() -> Dict[str, Any]:
        return read_maps(config, data=a.data, only=a.dataset)
    if a.cmd == "gate":
        result = gate(config, a.version, a.dataset, a.force, today, maps, lambda: active_holds(config))
    elif a.cmd == "forecast":
        result = forecast(maps()["maps"], config, today)
    else:
        runs = json.loads(a.runs.read_text("utf-8")).get("workflow_runs") or [] if a.runs else []
        result = choose(config, maps(), runs, today, active_holds(config), gbif_count, a.dataset, a.force)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
