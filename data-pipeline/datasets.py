#!/usr/bin/env python3
"""Stage 16: dataset definitions (data-pipeline/datasets/<id>.json).

A dataset is a list of Catalogue of Life XR taxa (any rank) plus a title, a theme for the dataset
selector, a description and defaults. `resolve` turns a definition into what Build data release
needs: a GBIF download query (TAXON_KEY in [...] with GBIF's COL XR checklistKey and the standard
record filters) and environment lines (QUERY, TAXON_KEY = comma-separated roots, DATASET_ID,
DATASET_TITLE, DATASET_THEME, DATASET_DESCRIPTION, MANIFEST_KEY, COASTAL_SNAP_KM, LAND_SNAP_KM,
OFFSHORE_MAX_KM).

Three optional fields (2027-01-01, freshwater mammals) are written down with their reasons and published in the
release manifest under counts.record_rules: `leave_out_datasets` (GBIF datasets kept out of the download),
`no_points` (taxa of the list that stay in the species index but get no point) and `max_uncertainty_km`
({"8": 10}: records with a larger stated error are not counted in basins of that level).

    python3 data-pipeline/datasets.py list
    python3 data-pipeline/datasets.py resolve --id dendrobatidae --github-env "$GITHUB_ENV"
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exclusions import query_predicate as paleo_predicate  # noqa: E402

HERE = Path(__file__).resolve().parent
DEFS = HERE / "datasets"
QUERIES = HERE / "queries"
COL_XR = "7ddf754f-d193-4cc9-b351-99906754a03b"
ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,40}$")
COL_KEY = re.compile(r"^[0-9A-Z]{1,12}$")
DATASET_KEY = re.compile(r"^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")
RANKS = {"kingdom", "phylum", "class", "order", "family", "subfamily", "tribe", "genus", "species", "subspecies"}
THEMES = {"Fishes", "Amphibians", "Reptiles", "Mammals", "Invertebrates", "Invasive species", "Regional", "Other"}
BASIS = ["HUMAN_OBSERVATION", "MACHINE_OBSERVATION", "OBSERVATION", "OCCURRENCE", "PRESERVED_SPECIMEN",
         "MATERIAL_SAMPLE", "MATERIAL_CITATION"]


def load(dataset_id: str, root: Path = DEFS) -> Dict[str, Any]:
    if not ID.match(dataset_id or ""):
        raise ValueError(f"dataset id {dataset_id!r}: lower-case letters, digits and dashes only")
    path = root / f"{dataset_id}.json"
    if not path.is_file():
        raise ValueError(f"no definition {path.name} in {root}")
    d = json.loads(path.read_text("utf-8"))
    validate(d, dataset_id)
    return d


def validate(d: Dict[str, Any], expected_id: Optional[str] = None) -> None:
    if d.get("id") != expected_id and expected_id is not None:
        raise ValueError(f"definition id {d.get('id')!r} does not match its file name {expected_id!r}")
    if not ID.match(str(d.get("id", ""))):
        raise ValueError("bad id")
    if not str(d.get("title", "")).strip() or len(d["title"]) > 120:
        raise ValueError(f"{d['id']}: title is required (up to 120 characters)")
    if d.get("theme") not in THEMES:
        raise ValueError(f"{d['id']}: theme must be one of {sorted(THEMES)}")
    for field in ("coastal_snap_km", "land_snap_km"):
        snap = d.get(field, 0)
        if isinstance(snap, bool) or not isinstance(snap, (int, float)) or not 0 <= snap <= 10:
            raise ValueError(f"{d['id']}: {field} must be a number from 0 to 10 (km; 0 = off)")
    off = d.get("offshore_max_km", 1)  # 2026-12-11: records at sea further than this from the shore are left out
    if isinstance(off, bool) or not isinstance(off, (int, float)) or not 0 <= off <= 50:
        raise ValueError(f"{d['id']}: offshore_max_km must be a number from 0 to 50 (km; 0 = keep every record at sea)")
    if not isinstance(d.get("flag_far_records", True), bool):  # 2026-12-12: far_records.py; false on the watch list
        raise ValueError(f"{d['id']}: flag_far_records must be true or false")
    taxa = d.get("taxa")
    if not isinstance(taxa, list) or not 1 <= len(taxa) <= 50:
        raise ValueError(f"{d['id']}: taxa must list 1 to 50 Catalogue of Life taxa")
    for x in d.get("leave_out_datasets", []):
        if not DATASET_KEY.match(str(x.get("key", ""))) or not x.get("title") or not x.get("reason"):
            raise ValueError(f"{d['id']}: every dataset left out needs its GBIF key, a title and a reason")
    for x in d.get("no_points", []):
        if x.get("key") not in {t.get("key") for t in taxa} or not x.get("reason"):
            raise ValueError(f"{d['id']}: no_points names a taxon of the list, with a reason")
    for lvl, km in d.get("max_uncertainty_km", {}).items():
        if lvl not in ("3", "8") or isinstance(km, bool) or not isinstance(km, (int, float)) or not 1 <= km <= 1000:
            raise ValueError(f"{d['id']}: max_uncertainty_km takes level 3 or 8 and a number of km from 1 to 1000")
    seen = set()
    for t in taxa:
        if not COL_KEY.match(str(t.get("key", ""))):
            raise ValueError(f"{d['id']}: bad Catalogue of Life ID {t.get('key')!r}")
        if t.get("rank") not in RANKS:
            raise ValueError(f"{d['id']}: rank of {t.get('key')} must be one of {sorted(RANKS)}")
        if t["key"] in seen:
            raise ValueError(f"{d['id']}: {t['key']} listed twice")
        seen.add(t["key"])


def query(d: Dict[str, Any]) -> Dict[str, Any]:
    bare = {x["key"] for x in d.get("no_points", [])}
    keys = [t["key"] for t in d["taxa"] if t["key"] not in bare]
    left = sorted(x["key"] for x in d.get("leave_out_datasets", []))
    taxon = ({"type": "equals", "key": "TAXON_KEY", "value": keys[0], "checklistKey": COL_XR} if len(keys) == 1
             else {"type": "in", "key": "TAXON_KEY", "values": keys, "checklistKey": COL_XR})
    names = ", ".join(t["name"] for t in d["taxa"])
    return {
        "description": f"Stage 16 dataset '{d['id']}' ({d['title']}): {names}. Generated from data-pipeline/datasets/{d['id']}.json; "
                       "same filters as the main map (georeferenced, present, no geospatial issues, no fossils or living specimens, "
                       "no paleontology datasets).",
        "request": {"format": "SIMPLE_CSV", "checklistKey": COL_XR, "predicate": {"type": "and", "predicates": [
            taxon,
            {"type": "equals", "key": "HAS_COORDINATE", "value": "true"},
            {"type": "equals", "key": "HAS_GEOSPATIAL_ISSUE", "value": "false"},
            {"type": "equals", "key": "OCCURRENCE_STATUS", "value": "PRESENT"},
            {"type": "in", "key": "BASIS_OF_RECORD", "values": BASIS},
            paleo_predicate(),
            *([{"type": "not", "predicate": {"type": "in", "key": "DATASET_KEY", "values": left}}] if left else []),
        ]}},
    }


def manifest_key(dataset_id: str) -> str:
    return "releases/manifest.json" if dataset_id == "default" else f"releases/datasets/{dataset_id}/manifest.json"


def _env_value(v: str) -> str:
    return " ".join(str(v).split()).replace("\r", "")


def resolve(dataset_id: str, root: Path = DEFS, queries: Path = QUERIES) -> Dict[str, str]:
    d = load(dataset_id, root)
    name = f"_dataset_{d['id']}.json"
    (queries / name).write_text(json.dumps(query(d), indent=2) + "\n", "utf-8")
    return {
        "QUERY": name,
        "TAXON_KEY": ",".join(t["key"] for t in d["taxa"]),
        "DATASET_ID": d["id"],
        "DATASET_TITLE": _env_value(d["title"]),
        "DATASET_THEME": _env_value(d["theme"]),
        "DATASET_DESCRIPTION": _env_value(d.get("description", ""))[:300],
        "MANIFEST_KEY": manifest_key(d["id"]),
        "COASTAL_SNAP_KM": f"{float(d.get('coastal_snap_km', 0)):g}",
        "LAND_SNAP_KM": f"{float(d.get('land_snap_km', 0)):g}",
        "OFFSHORE_MAX_KM": f"{float(d.get('offshore_max_km', 1)):g}",
        "FLAG_FAR_RECORDS": "true" if d.get("flag_far_records", True) else "false",
    }


def all_definitions(root: Path = DEFS) -> List[Dict[str, Any]]:
    return [load(p.stem, root) for p in sorted(root.glob("*.json"))]


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list", help="Validate and list every definition")
    r = sub.add_parser("resolve", help="Write the query file and print the build environment")
    r.add_argument("--id", required=True)
    r.add_argument("--github-env", type=Path, default=None, help="Append KEY=VALUE lines to this file")
    args = ap.parse_args(argv)
    if args.cmd == "list":
        for d in all_definitions():
            print(f"{d['id']:18} {d['theme']:18} {d['title']}  [{', '.join(t['key'] for t in d['taxa'])}]")
        return 0
    env = resolve(args.id)
    lines = "".join(f"{k}={v}\n" for k, v in env.items())
    if args.github_env:
        with args.github_env.open("a", encoding="utf-8") as fh:
            fh.write(lines)
    print(lines, end="")
    return 0


if __name__ == "__main__":
    sys.exit(main())
