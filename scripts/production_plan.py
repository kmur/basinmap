#!/usr/bin/env python3
"""Print the production builds that copy what is live on staging (2026-12-11).

For each map in staging's catalogue (except those named with --skip), reads its live release and prints the
"Build data release" settings for production: the same version, dataset and taxonomy release, and the staging
build's GBIF download key, so production is built from exactly the records that were checked on staging (same
DOI, no new GBIF download). Also prints a ready `gh workflow run` command for each.

    python3 scripts/production_plan.py                    # every map in staging's menu
    python3 scripts/production_plan.py --dataset cichlidae
    python3 scripts/production_plan.py --rebuild          # 2026-12-12: staging rebuilds, next version, same download

Read-only; standard library only.
"""
from __future__ import annotations

import argparse
import json
import re
import shlex
import sys
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

UA = "basinmap-production-plan/1"
DEFS = Path(__file__).resolve().parents[1] / "data-pipeline" / "datasets"
# Definition fields a build records in its counts: a difference means the definition changed after the staging build.
BUILD_RULES = {"offshore_max_km": 1.0, "coastal_snap_km": 0.0, "land_snap_km": 0.0}
KEY = re.compile(r"^\d{7}-\d{15}$")
COL_DATE = re.compile(r"(\d{4}-\d{2}-\d{2})")


def fetch_json(url: str) -> Any:
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def download_key(prov: Dict[str, Any]) -> str:
    key = str(prov.get("gbif_download_key") or "")
    if KEY.match(key):
        return key
    m = re.search(r"/(\d{7}-\d{15})\.zip", str(prov.get("gbif_download_url") or ""))
    return m.group(1) if m else ""


def build_inputs(dataset_id: str, manifest: Dict[str, Any]) -> Dict[str, str]:
    """Production inputs that reproduce a staging release."""
    prov = manifest.get("provenance") or {}
    hb = prov.get("hydrobasins") or {}
    tax = prov.get("taxonomy") or {}
    col = COL_DATE.search(str(tax.get("source") or ""))
    levels = sorted({str(k) for k in (manifest.get("layers") or {}).get("basin_levels", {}) or {}} - {f"{int(hb.get('level', 6)):02d}"})
    base_id = str(((manifest.get("layers") or {}).get("base") or {}).get("id") or "")  # 2026-12-14: built on a shared base
    return {
        "version": str(manifest.get("current_version") or ""),
        "dataset": dataset_id,
        "taxonomy": "col",
        **({"col_release": col.group(1)} if col else {}),
        "hydrobasins_level": str(hb.get("level", 6)),
        "hydrobasins_region": "all",
        "extra_levels": " ".join(str(int(x)) for x in levels) if levels else "3 8",
        "basinatlas": "true" if manifest.get("environment") or base_id else "false",
        "basin_max_zoom": "7",
        "download_key": download_key(prov),
        "target": "production",
        "publish": "true",
        **({"base_id": base_id} if base_id else {}),
        **large_map_inputs(manifest),
    }


LARGE_MAP_RECORDS = 1_500_000  # 2026-12-16: above this a build needs the large-map settings (swap, more disk)


def large_map_inputs(manifest: Dict[str, Any]) -> Dict[str, str]:
    """max_records for maps over 1.5 million records: it turns on the build's swap and disk clean-up, without which
    Salmonidae (6.9 M) ran out of memory (docs/large-maps-plan.md). With a download key no new download is asked for."""
    n = int((manifest.get("counts") or {}).get("occurrences") or 0)
    if n <= LARGE_MAP_RECORDS:
        return {}
    return {"max_records": str(max(2_000_000, -(-int(n * 1.2) // 1_000_000) * 1_000_000))}


VERSION = re.compile(r"^(v\d+\.\d+\.)(\d+)(.*)$")


def next_version(version: str) -> str:
    """v0.14.1 -> v0.14.2, v0.1.2-cichlidae -> v0.1.3-cichlidae."""
    m = VERSION.match(version or "")
    if not m:
        raise ValueError(f"cannot bump version {version!r}")
    return f"{m.group(1)}{int(m.group(2)) + 1}{m.group(3)}"


def rebuild_inputs(inputs: Dict[str, str]) -> Dict[str, str]:
    """A staging rebuild of the same records (same GBIF download) under the next version."""
    return {**inputs, "version": next_version(inputs["version"]), "target": "staging"}


def definition_changes(dataset_id: str, counts: Dict[str, Any], defs: Path = DEFS) -> List[str]:
    """Rules in the map's definition file that differ from what its staging release was built with."""
    path = defs / f"{dataset_id}.json"
    if not path.is_file():
        return []
    d = json.loads(path.read_text("utf-8"))
    out = []
    for field, default in BUILD_RULES.items():
        if field not in counts:
            continue  # built before the build recorded this rule
        want, got = float(d.get(field, default)), float(counts.get(field) or 0)
        if abs(want - got) > 1e-9:
            out.append(f"{field} is {want:g} in the definition but the staging release used {got:g}")
    return out


def plan(site: str, only: Optional[List[str]], skip: List[str], get: Optional[Callable[[str], Any]] = None,
         rebuild: bool = False, defs: Path = DEFS, say: Callable[[str], None] = print) -> List[Dict[str, Any]]:
    get = get or fetch_json
    site = site.rstrip("/")
    cfg = get(site + "/api/config")
    pub = str(cfg.get("public_data_url") or "/api/r2").rstrip("/")
    data = pub if pub.startswith("http") else site + pub
    cat = get(data + "/releases/datasets.json")
    out = []
    for d in cat.get("datasets") or []:
        did = str(d.get("id"))
        if (only and did not in only) or (not only and did in skip):
            continue
        if not (defs / f"{did}.json").is_file():  # 2026-12-21: e.g. siluriformes-base (publish_as), which no build can make
            say(f"  leaving out {did}: no map definition {did}.json (a staging-only copy, such as a side-by-side check)")
            continue
        m = get(data + str(d.get("manifest_path")))
        inputs = build_inputs(did, m)
        problems = []
        if not inputs["download_key"]:
            problems.append("no GBIF download key in the staging release: the build would request a new download")
        if rebuild:
            inputs = rebuild_inputs(inputs)  # a rebuild settles the two checks below
        else:
            if "group_bins" not in (m.get("layers") or {}):
                problems.append("built before the current build system: rebuild on staging first")
            for change in definition_changes(did, m.get("counts") or {}):
                problems.append(f"{change}: rebuild on staging first, so production copies a checked release")
        out.append({"dataset": did, "title": d.get("title", ""), "live": str(m.get("current_version") or ""), "doi": (m.get("provenance") or {}).get("gbif_doi", ""),
                    "records": (m.get("counts") or {}).get("occurrences", 0), "inputs": inputs, "problems": problems})
    return out


def gh_command(inputs: Dict[str, str]) -> str:
    ref = "staging" if inputs.get("target") == "staging" else "main"
    parts = ["gh", "workflow", "run", "build-release.yml", "--ref", ref]
    for k, v in inputs.items():
        parts += ["-f", f"{k}={v}"]
    return " ".join(shlex.quote(p) for p in parts)


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--site", default="https://staging.basinmap.org")
    ap.add_argument("--dataset", action="append", default=None, help="Only this dataset id (repeatable)")
    ap.add_argument("--skip", default="", help="Comma-separated ids to leave out")
    ap.add_argument("--rebuild", action="store_true",
                    help="Staging rebuilds instead: the next version of each map from the same GBIF download")
    args = ap.parse_args(argv)
    skip = [s for s in args.skip.split(",") if s]
    rows = plan(args.site, args.dataset, skip, rebuild=args.rebuild)
    where = "staging" if args.rebuild else "main"
    bad = 0
    for r in rows:
        i = r["inputs"]
        print(f"\n## {r['dataset']}: {r['title']}")
        print(f"   staging release {r['live']}, {r['records']:,} records, DOI {r['doi']}")
        for p in r["problems"]:
            bad += 1
            print(f"   PROBLEM: {p}")
        print(f"   Actions > Build data release > Run workflow, use workflow from: {where}, then:")
        for k, v in i.items():
            print(f"     {k:20} {v if v != '' else '(blank)'}")
        print("   or: " + gh_command(i))
    kind = "staging rebuild(s)" if args.rebuild else "production build(s)"
    print(f"\n{len(rows)} {kind}; run them one after another." + (f" {bad} problem(s) above." if bad else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
