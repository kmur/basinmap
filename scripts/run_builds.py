#!/usr/bin/env python3
"""Run several "Build data release" builds one after another, unattended (2026-12-12).

Takes the builds production_plan.py would print, smallest map first, and for each one: starts it with
`gh workflow run`, finds its run, waits until it finishes, then starts the next. Stops at the first build that
does not succeed, so nothing is built on top of a problem. Only one build runs at a time, so none is ever
cancelled by the queue (GitHub keeps one running and one waiting per target).

    caffeinate -i python3 scripts/run_builds.py --rebuild           # staging rebuilds of every map
    caffeinate -i python3 scripts/run_builds.py                     # production builds copying staging
    python3 scripts/run_builds.py --rebuild --dry-run               # only list what would run
    python3 scripts/run_builds.py --rebuild --dataset cichlidae --dataset default

Needs the GitHub CLI (`gh`), signed in. Keep the Mac awake and online while it runs (`caffeinate -i` does
that while the lid is open); the builds themselves run on GitHub, so if the script stops, running builds
carry on and you can start the remaining ones by hand.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

sys.path.insert(0, str(Path(__file__).resolve().parent))
import production_plan as pp  # noqa: E402

WORKFLOW = "build-release.yml"
Runner = Callable[[List[str]], str]


def gh(args: List[str]) -> str:
    out = subprocess.run(["gh", *args], capture_output=True, text=True)
    if out.returncode != 0:
        raise RuntimeError(f"gh {' '.join(args[:3])} failed: {out.stderr.strip() or out.stdout.strip()}")
    return out.stdout


def run_title(inputs: Dict[str, str]) -> str:
    """The run name build-release.yml gives a run (its run-name line)."""
    dataset = inputs.get("dataset") or "main map"
    return f"{dataset} {inputs['version']} to {inputs['target']}" + ("" if inputs.get("publish") == "true" else " (not published)")


def dispatch_args(inputs: Dict[str, str]) -> List[str]:
    ref = "staging" if inputs.get("target") == "staging" else "main"
    args = ["workflow", "run", WORKFLOW, "--ref", ref]
    for k, v in inputs.items():
        args += ["-f", f"{k}={v}"]
    return args


def active_builds(run: Runner) -> List[Dict[str, Any]]:
    runs = json.loads(run(["run", "list", "--workflow", WORKFLOW, "--limit", "20",
                           "--json", "databaseId,status,displayTitle"]) or "[]")
    return [r for r in runs if r.get("status") in ("queued", "in_progress", "waiting", "pending", "requested")]


def run_ids(run: Runner) -> set:
    runs = json.loads(run(["run", "list", "--workflow", WORKFLOW, "--limit", "20", "--json", "databaseId"]) or "[]")
    return {int(r["databaseId"]) for r in runs}


def find_run(run: Runner, title: str, before: set, tries: int = 30, wait: Callable[[float], None] = time.sleep) -> int:
    """The id of the new run with this name (one that was not listed before it was started)."""
    for _ in range(tries):
        runs = json.loads(run(["run", "list", "--workflow", WORKFLOW, "--limit", "10",
                               "--json", "databaseId,displayTitle"]) or "[]")
        for r in runs:
            if r.get("displayTitle") == title and int(r["databaseId"]) not in before:
                return int(r["databaseId"])
        wait(5)
    raise RuntimeError(f"started '{title}' but could not find its run on GitHub")


def wait_for(run: Runner, run_id: int, poll: float = 60, wait: Callable[[float], None] = time.sleep,
             say: Callable[[str], None] = print) -> str:
    """Wait until the run finishes; returns its conclusion (success, failure, cancelled, ...)."""
    last = ""
    while True:
        info = json.loads(run(["run", "view", str(run_id), "--json", "status,conclusion,jobs"]))
        if info.get("status") == "completed":
            return str(info.get("conclusion") or "unknown")
        steps = [s for j in info.get("jobs") or [] for s in j.get("steps") or [] if s.get("status") == "in_progress"]
        now = steps[0]["name"] if steps else info.get("status", "")
        if now != last:
            say(f"      {datetime.now().strftime('%H:%M')}  {now}")
            last = now
        wait(poll)


def order(rows: List[Dict[str, Any]], wanted: Optional[List[str]]) -> List[Dict[str, Any]]:
    """The order asked for with --dataset, else smallest map first (a problem shows up sooner)."""
    if wanted:
        by = {r["dataset"]: r for r in rows}
        return [by[d] for d in wanted if d in by]
    return sorted(rows, key=lambda r: int(r.get("records") or 0))


def run_all(rows: List[Dict[str, Any]], run: Runner = gh, poll: float = 60, wait: Callable[[float], None] = time.sleep,
            say: Callable[[str], None] = print) -> int:
    busy = active_builds(run)
    while busy:
        say("  waiting for builds already running: " + ", ".join(str(b.get("displayTitle")) for b in busy))
        wait(poll)
        busy = active_builds(run)
    for n, r in enumerate(rows, 1):
        i = r["inputs"]
        title = run_title(i)
        say(f"\n[{n}/{len(rows)}] {datetime.now().strftime('%H:%M')}  starting {title}")
        before = run_ids(run)
        run(dispatch_args(i))
        run_id = find_run(run, title, before, wait=wait)
        say(f"      run {run_id}: https://github.com/kmur/basinmap/actions/runs/{run_id}")
        conclusion = wait_for(run, run_id, poll, wait, say)
        say(f"      {datetime.now().strftime('%H:%M')}  {title}: {conclusion}")
        if conclusion != "success":
            left = [x["dataset"] for x in rows[n:]]
            say(f"\nSTOPPED: {title} ended '{conclusion}'. Not started: {', '.join(left) or 'none'}.")
            return 1
    say(f"\nAll {len(rows)} builds succeeded.")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rebuild", action="store_true", help="Staging rebuilds (next version, same GBIF download)")
    ap.add_argument("--site", default="https://staging.basinmap.org")
    ap.add_argument("--dataset", action="append", default=None, help="Only these maps, in this order (repeatable)")
    ap.add_argument("--skip", default="", help="Comma-separated map ids to leave out")
    ap.add_argument("--dry-run", action="store_true", help="List the builds and stop")
    ap.add_argument("--poll", type=float, default=60, help="Seconds between status checks")
    args = ap.parse_args(argv)
    rows = order(pp.plan(args.site, args.dataset, [s for s in args.skip.split(",") if s], rebuild=args.rebuild), args.dataset)
    if not rows:
        print("Nothing to build.")
        return 1
    problems = [(r["dataset"], p) for r in rows for p in r["problems"]]
    print(("Staging rebuilds" if args.rebuild else "Production builds") + ", one after another:")
    for r in rows:
        print(f"  {r['dataset']:18} {r['inputs']['version']:26} {int(r['records']):>9,} records  download {r['inputs']['download_key']}")
    for did, p in problems:
        print(f"  PROBLEM {did}: {p}")
    if problems:
        print("Not starting: fix the problems above first.")
        return 1
    if args.dry_run:
        return 0
    return run_all(rows, poll=args.poll)


if __name__ == "__main__":
    sys.exit(main())
