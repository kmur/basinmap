#!/usr/bin/env python3
"""Put changed map descriptions (data-pipeline/datasets/<id>.json) on a site without rebuilding any map (2026-12-23).

    python3 scripts/refresh_descriptions.py              staging
    python3 scripts/refresh_descriptions.py --production basinmap.org (after the change has been promoted)
    add --dry-run to list the maps and stop

A map's description is copied into the site's menu when the map is built or switched. This runs "Switch live release"
with the version each map already serves, one map after another, for the maps whose text on the site differs from the
file here. No data changes. Needs the GitHub CLI (`gh`), signed in.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

sys.path.insert(0, str(Path(__file__).resolve().parent))
import production_plan as pp  # noqa: E402
import run_builds as rb  # noqa: E402

SITES = {"staging": "https://staging.basinmap.org", "production": "https://basinmap.org"}


def changed(site: str, get: Callable[[str], Any] = pp.fetch_json, defs: Path = rb.DATASETS) -> List[Dict[str, str]]:
    root = rb.data_root(site, get)
    out = []
    for d in get(root + "/releases/datasets.json").get("datasets") or []:
        path = defs / f"{d.get('id')}.json"
        if not path.exists():
            continue
        want = str(json.loads(path.read_text(encoding="utf-8")).get("description") or "")
        if want and want != str(d.get("description") or ""):
            live = str(get(root + str(d["manifest_path"])).get("current_version") or "")
            if live:
                out.append({"dataset": str(d["id"]), "version": live})
    return out


def refresh(rows: List[Dict[str, str]], target: str, run: rb.Runner = rb.gh, poll: float = 15,
            wait: Callable[[float], None] = time.sleep, say: Callable[[str], None] = print) -> int:
    for r in rows:
        say(f"{r['dataset']} ({r['version']})")
        result = rb.switch_live(run, {"dataset": r["dataset"], "version": r["version"], "target": target}, poll, wait, say)
        if result != "success":
            say(f"Stopped: {r['dataset']} ended with {result}.")
            return 1
    say("Done: the menu shows the new text within a few minutes.")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--production", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args(argv)
    target = "production" if args.production else "staging"
    rows = changed(SITES[target])
    if not rows:
        print(f"Every description on {target} is up to date.")
        return 0
    print(f"Descriptions to update on {target}: " + ", ".join(r["dataset"] for r in rows))
    if args.dry_run:
        return 0
    building = rb.active_builds(rb.gh, target)
    if building:
        print("A map is being built for this site: run this again when it has finished.")
        return 1
    return refresh(rows, target)


if __name__ == "__main__":
    sys.exit(main())
