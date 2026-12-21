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
    caffeinate -i python3 scripts/run_builds.py --new siluriformes,characiformes   # 2026-12-12: brand-new maps
    caffeinate -i python3 scripts/run_builds.py --new catostomidae,gasterosteidae --base hb-v1c-ha-v10-1   # 2026-12-14

New maps (--new) are built from their definitions in data-pipeline/datasets/ (a fresh GBIF download, version
v0.1.0-<id>) on staging, and each is then made live there with "Switch live release", which adds it to the menu.
The definitions must already be on the staging branch (ship first). With --base they are built on that shared base
(only basins with records); production builds of such a map (no option) keep the base its staging release names, so
the base must be in production first ("Publish shared base to production").

The script waits while another run_builds.py for the same site (staging or production) is running on this Mac, so a
second queue can be started at any time and begins when that one has finished. Queues for different sites run side by
side, as GitHub runs staging and production builds side by side (each site has its own queue there).

Needs the GitHub CLI (`gh`), signed in. Keep the Mac awake and online while it runs (`caffeinate -i` does
that while the lid is open); the builds themselves run on GitHub, so if the script stops, running builds
carry on and you can start the remaining ones by hand.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence

sys.path.insert(0, str(Path(__file__).resolve().parent))
import production_plan as pp  # noqa: E402

WORKFLOW = "build-release.yml"
SWITCH = "switch-release.yml"
DATASETS = Path(__file__).resolve().parents[1] / "data-pipeline" / "datasets"
Runner = Callable[[List[str]], str]


# 2026-12-20: the queue stopped twice on a passing network drop ("error connecting to api.github.com"). Such errors
# are retried every 30 s for up to 30 minutes. A dispatch ("workflow run") is retried only when the request never
# reached GitHub (could not connect), so a build is never started twice.
NETWORK_ERRORS = ("error connecting", "could not resolve host", "connection reset", "connection refused", "timeout",
                  "timed out", "tls handshake", "502", "503", "504", "eof")
NOT_SENT = ("error connecting", "could not resolve host", "connection refused")


def gh(args: List[str], tries: int = 60, pause: float = 30, sleep: Callable[[float], None] = time.sleep,
       runner: Callable[..., Any] = subprocess.run) -> str:
    dispatch = args[:2] == ["workflow", "run"]
    for attempt in range(tries):
        out = runner(["gh", *args], capture_output=True, text=True)
        if out.returncode == 0:
            return out.stdout
        msg = (out.stderr or out.stdout or "").strip()
        low = msg.lower()
        transient = any(k in low for k in (NOT_SENT if dispatch else NETWORK_ERRORS))
        if not transient or attempt == tries - 1:
            raise RuntimeError(f"gh {' '.join(args[:3])} failed: {msg}")
        print(f"      network problem ({msg.splitlines()[0][:80]}); trying again in {int(pause)} s", flush=True)
        sleep(pause)
    raise RuntimeError(f"gh {' '.join(args[:3])} failed")


def run_title(inputs: Dict[str, str]) -> str:
    """The run name build-release.yml gives a run (its run-name line)."""
    dataset = inputs.get("publish_as") or inputs.get("dataset") or "main map"
    on_base = " on base" if inputs.get("base_id") else ""  # 2026-12-14
    return f"{dataset} {inputs['version']}{on_base} to {inputs['target']}" + ("" if inputs.get("publish") == "true" else " (not published)")


def dispatch_args(inputs: Dict[str, str]) -> List[str]:
    ref = "staging" if inputs.get("target") == "staging" else "main"
    args = ["workflow", "run", WORKFLOW, "--ref", ref]
    for k, v in inputs.items():
        args += ["-f", f"{k}={v}"]
    return args


ACTIVE = ("queued", "in_progress", "waiting", "pending", "requested")


def run_target(title: str) -> str:
    """The site a run is for, from its name ("... to staging", "switch ... on production"); "" when unknown."""
    m = re.search(r"\b(?:to|on) (staging|production)\b", str(title or ""))
    return m.group(1) if m else ""


def active_builds(run: Runner, target: str = "") -> List[Dict[str, Any]]:
    """Builds and switches still running or waiting for ``target`` (both share that site's queue on GitHub).
    Runs whose site cannot be told from their name count as busy for every site."""
    out: List[Dict[str, Any]] = []
    for wf in (WORKFLOW, SWITCH):
        runs = json.loads(run(["run", "list", "--workflow", wf, "--limit", "20",
                               "--json", "databaseId,status,displayTitle"]) or "[]")
        out += [r for r in runs if r.get("status") in ACTIVE
                and (not target or run_target(r.get("displayTitle", "")) in (target, ""))]
    return out


def run_ids(run: Runner, workflow: str = WORKFLOW) -> set:
    runs = json.loads(run(["run", "list", "--workflow", workflow, "--limit", "20", "--json", "databaseId"]) or "[]")
    return {int(r["databaseId"]) for r in runs}


def find_run(run: Runner, title: Optional[str], before: set, tries: int = 120, wait: Callable[[float], None] = time.sleep,
             workflow: str = WORKFLOW) -> int:
    """The id of the new run with this name (any name when None) that was not listed before it was started.
    2026-12-20: up to 10 minutes (was 2.5): GitHub sometimes lists a dispatched run late, and a failed `gh run list`
    (network) is retried instead of stopping the queue."""
    for _ in range(tries):
        try:
            runs = json.loads(run(["run", "list", "--workflow", workflow, "--limit", "10",
                                   "--json", "databaseId,displayTitle"]) or "[]")
        except Exception:  # noqa: BLE001 - a passing network or API error
            runs = []
        for r in runs:
            if (title is None or r.get("displayTitle") == title) and int(r["databaseId"]) not in before:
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


def queue_target(args: str) -> str:
    """The site a run_builds.py command line builds for: --rebuild and --new are staging, otherwise production."""
    return "staging" if re.search(r"(^|\s)--(rebuild|new)\b", args) else "production"


def related_pids(pid: int, run_cmd: Callable[[List[str]], str] = lambda a: subprocess.run(a, capture_output=True, text=True).stdout) -> set:
    """This process with all its ancestors and descendants. On macOS `caffeinate -i python3 x.py` leaves caffeinate as
    a child of python (not its parent), so "this process and its parent" is not enough to recognise this queue's own
    caffeinate (2026-12-12: a queue waited for itself)."""
    parent: Dict[int, int] = {}
    for line in run_cmd(["ps", "-axo", "pid=,ppid="]).splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            parent[int(parts[0])] = int(parts[1])
    ancestors = set()
    p = pid
    while p in parent and parent[p] > 1 and parent[p] not in ancestors:
        p = parent[p]
        ancestors.add(p)
    descendants = {pid}  # only this process's own children, grandchildren, ... (not its shell's other children)
    grew = True
    while grew:
        grew = False
        for child, par in parent.items():
            if par in descendants and child not in descendants:
                descendants.add(child)
                grew = True
    return ancestors | descendants


def other_queues(own: Sequence[int], target: str = "",
                 run_cmd: Callable[[List[str]], str] = lambda a: subprocess.run(a, capture_output=True, text=True).stdout) -> List[int]:
    """Process ids of other run_builds.py queues on this Mac for the same site (``own``: this process and its
    caffeinate parent). `pgrep -lf` prints each process id with its full command line on macOS."""
    pids = []
    for line in run_cmd(["pgrep", "-lf", "scripts/run_builds.py"]).splitlines():
        parts = line.strip().split(None, 1)
        if not parts or not parts[0].isdigit() or int(parts[0]) in own:
            continue
        if target and len(parts) > 1 and queue_target(parts[1]) != target:
            continue  # a queue for the other site
        pids.append(int(parts[0]))
    return pids


def rebase_rows(rows: List[Dict[str, Any]], base_id: str) -> List[Dict[str, Any]]:
    """2026-12-19: the rebuild rows with every map already on a shared base moved to ``base_id``."""
    out = []
    for r in rows:
        inputs = dict(r.get("inputs") or {})
        if inputs.get("base_id"):
            inputs["base_id"] = base_id
        out.append({**r, "inputs": inputs})
    return out


def new_map_rows(ids: List[str], defs: Path = DATASETS, base_id: str = "", version: str = "v0.1.0") -> List[Dict[str, Any]]:
    """Build rows for brand-new maps from their definitions: fresh GBIF download, v0.1.0-<id>, then switch live.
    With ``base_id`` (2026-12-14) each map is built on that shared base: only basins with records.
    ``version`` (2026-12-18): another version for a map whose definition changed (new taxa, so a new download),
    e.g. v0.2.0 when gouramis-snakeheads became the whole order Anabantiformes."""
    sys.path.insert(0, str(defs.parent))
    import datasets as ds  # noqa: E402
    rows = []
    for mid in ids:
        d = ds.load(mid, defs)
        rows.append({"dataset": mid, "title": d["title"], "records": 0, "problems": [], "switch": True,
                     "inputs": {"version": f"{version}-{mid}", "dataset": mid, "download_key": "", "target": "staging", "publish": "true",
                                **({"base_id": base_id} if base_id else {})}})
    return rows


def switch_live(run: Runner, i: Dict[str, str], poll: float, wait: Callable[[float], None], say: Callable[[str], None]) -> str:
    """Run "Switch live release" for a new map so it serves this version and is listed in the menu."""
    before = run_ids(run, SWITCH)
    ref = "staging" if i["target"] == "staging" else "main"
    run(["workflow", "run", SWITCH, "--ref", ref, "-f", f"target={i['target']}", "-f", f"version={i['version']}",
         "-f", f"dataset={i['dataset']}"])
    # Named "switch <dataset> <version> on <target>" (switch-release.yml run-name); any new run before that existed.
    title = f"switch {i['dataset']} {i['version']} on {i['target']}"
    try:
        run_id = find_run(run, title, before, tries=12, wait=wait, workflow=SWITCH)
    except RuntimeError:
        run_id = find_run(run, None, before, wait=wait, workflow=SWITCH)
    say(f"      switching live: run {run_id}")
    return wait_for(run, run_id, poll, wait, say)


def mark_new_on(rows: List[Dict[str, Any]], live_ids: set) -> List[Dict[str, Any]]:
    """Maps the target site does not list yet need "Switch live release" after their build (the build alone
    publishes the files but leaves the menu to the switch)."""
    for r in rows:
        if r["dataset"] != "default" and r["dataset"] not in live_ids:
            r["switch"] = True
    return rows


def site_map_ids(site: str, get: Callable[[str], Any] = pp.fetch_json) -> set:
    site = site.rstrip("/")
    pub = str(get(site + "/api/config").get("public_data_url") or "/api/r2").rstrip("/")
    data = pub if pub.startswith("http") else site + pub
    return {str(d.get("id")) for d in get(data + "/releases/datasets.json").get("datasets") or []}


def site_versions(site: str, get: Callable[[str], Any] = pp.fetch_json) -> Dict[str, str]:
    """The version each map on ``site`` serves now (2026-12-13)."""
    site = site.rstrip("/")
    pub = str(get(site + "/api/config").get("public_data_url") or "/api/r2").rstrip("/")
    data = pub if pub.startswith("http") else site + pub
    out = {}
    for d in get(data + "/releases/datasets.json").get("datasets") or []:
        m = get(data + str(d.get("manifest_path"))) if d.get("manifest_path") else {}
        out[str(d.get("id"))] = str((m or {}).get("current_version") or "")
    return out


def drop_already_there(rows: List[Dict[str, Any]], live: Dict[str, str], say: Callable[[str], None] = print) -> List[Dict[str, Any]]:
    """Production already serving the staging version: nothing to build (releases are immutable, so the build
    would fail). To bring new code to such a map, rebuild it on staging first (--rebuild), then build production."""
    keep = []
    for r in rows:
        if live.get(r["dataset"]) and live[r["dataset"]] == r["inputs"]["version"]:
            say(f"  {r['dataset']:18} {r['inputs']['version']:26} already on basinmap.org: left out (rebuild on staging first for a newer build)")
        else:
            keep.append(r)
    return keep


def data_root(site: str, get: Callable[[str], Any] = pp.fetch_json) -> str:
    site = site.rstrip("/")
    pub = str(get(site + "/api/config").get("public_data_url") or "/api/r2").rstrip("/")
    return pub if pub.startswith("http") else site + pub


def skip_built(rows: List[Dict[str, Any]], live: Dict[str, str], built: Callable[[str], bool],
               say: Callable[[str], None] = print) -> List[Dict[str, Any]]:
    """2026-12-14: a queue run again after it stopped part way: new maps already live at their version are left out;
    one whose release is built but not yet live only gets its Switch live release (a release is immutable, so
    building it again would fail)."""
    keep = []
    for r in rows:
        v = r["inputs"]["version"]
        if live.get(r["dataset"]) == v:
            say(f"  {r['dataset']:20} {v:30} already built and live: left out")
            continue
        if built(v):
            r["skip_build"] = True
            r["switch"] = True
        keep.append(r)
    return keep


def run_all(rows: List[Dict[str, Any]], run: Runner = gh, poll: float = 60, wait: Callable[[float], None] = time.sleep,
            say: Callable[[str], None] = print, queues: Callable[[], List[int]] = lambda: []) -> int:
    target = rows[0]["inputs"]["target"] if rows else ""
    others = queues()
    if others:
        say(f"  waiting for the other {target} build queue on this Mac to finish (process {', '.join(map(str, others))})")
        while queues():
            wait(poll)
    busy = active_builds(run, target)
    while busy:
        say("  waiting for builds already running: " + ", ".join(str(b.get("displayTitle")) for b in busy))
        wait(poll)
        busy = active_builds(run, target)
    for n, r in enumerate(rows, 1):
        i = r["inputs"]
        title = run_title(i)
        if r.get("skip_build"):  # built by an earlier run; only the switch is left
            say(f"\n[{n}/{len(rows)}] {datetime.now().strftime('%H:%M')}  {i['version']} is already built: switching it live")
            conclusion = "success"
        else:
            say(f"\n[{n}/{len(rows)}] {datetime.now().strftime('%H:%M')}  starting {title}")
            before = run_ids(run)
            run(dispatch_args(i))
            run_id = find_run(run, title, before, wait=wait)
            say(f"      run {run_id}: https://github.com/kmur/basinmap/actions/runs/{run_id}")
            conclusion = wait_for(run, run_id, poll, wait, say)
            say(f"      {datetime.now().strftime('%H:%M')}  {title}: {conclusion}")
        if conclusion == "success" and r.get("switch"):
            conclusion = switch_live(run, i, poll, wait, say)
            say(f"      {datetime.now().strftime('%H:%M')}  {r['dataset']} live on {i['target']}: {conclusion}")
        if conclusion != "success":
            left = [x["dataset"] for x in rows[n:]]
            say(f"\nSTOPPED: {title} ended '{conclusion}'. Not started: {', '.join(left) or 'none'}.")
            return 1
    say(f"\nAll {len(rows)} builds succeeded.")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rebuild", action="store_true", help="Staging rebuilds (next version, same GBIF download)")
    ap.add_argument("--new", default="", help="Comma-separated ids of brand-new maps to build on staging and switch live")
    ap.add_argument("--site", default="https://staging.basinmap.org")
    ap.add_argument("--dataset", action="append", default=None, help="Only these maps, in this order (repeatable)")
    ap.add_argument("--skip", default="", help="Comma-separated map ids to leave out")
    ap.add_argument("--dry-run", action="store_true", help="List the builds and stop")
    ap.add_argument("--poll", type=float, default=60, help="Seconds between status checks")
    ap.add_argument("--base", default="", help="With --new: build the new maps on this shared base (e.g. hb-v1c-ha-v10-1). "
                    "With --rebuild (2026-12-19): move the maps already on a shared base to this one")
    ap.add_argument("--new-version", default="v0.1.0", help="With --new: version for these builds, e.g. v0.2.0 for a map whose taxa changed (2026-12-18)")
    args = ap.parse_args(argv)
    if not re.fullmatch(r"v\d+\.\d+\.\d+", args.new_version):
        ap.error("--new-version looks like v0.2.0")
    if args.new_version != "v0.1.0" and not args.new:
        ap.error("--new-version goes with --new")
    if args.base and not (args.new or args.rebuild):
        ap.error("--base goes with --new or --rebuild (production builds take the base from the staging release)")
    if args.new:
        rows = new_map_rows([x.strip() for x in args.new.split(",") if x.strip()], base_id=args.base, version=args.new_version)
        root = data_root(args.site)

        def built(version: str) -> bool:
            try:
                pp.fetch_json(f"{root}/releases/{version}/release_manifest.json")
                return True
            except Exception:
                return False
        rows = skip_built(rows, site_versions(args.site), built)
    else:
        rows = order(pp.plan(args.site, args.dataset, [s for s in args.skip.split(",") if s], rebuild=args.rebuild), args.dataset)
        if args.rebuild and args.base:  # 2026-12-19: maps on a shared base move to the new one; others rebuild as they are
            rows = rebase_rows(rows, args.base)
        if not args.rebuild:  # production: maps new to basinmap.org also need their switch there
            live = site_versions("https://basinmap.org")
            rows = mark_new_on(drop_already_there(rows, live), set(live))
    if not rows:
        print("Nothing to build.")
        return 1
    problems = [(r["dataset"], p) for r in rows for p in r["problems"]]
    kind = "New maps on staging" if args.new else "Staging rebuilds" if args.rebuild else "Production builds"
    print(kind + ", one after another:")
    for r in rows:
        if r.get("skip_build"):
            print(f"  {r['dataset']:20} {r['inputs']['version']:30} already built: Switch live release only")
        elif r.get("switch") and not r["inputs"].get("download_key"):
            on = f" on base {r['inputs']['base_id']}" if r["inputs"].get("base_id") else ""
            print(f"  {r['dataset']:20} {r['inputs']['version']:30} new GBIF download{on}, then Switch live release")
        elif r.get("switch"):
            print(f"  {r['dataset']:18} {r['inputs']['version']:26} {int(r['records']):>9,} records  download {r['inputs']['download_key']}, then Switch live release (new there)")
        else:
            on = f"  on base {r['inputs']['base_id']}" if r["inputs"].get("base_id") else "  own basins"  # 2026-12-19
            print(f"  {r['dataset']:18} {r['inputs']['version']:26} {int(r['records']):>9,} records  download {r['inputs']['download_key']}{on}")
    for did, p in problems:
        print(f"  PROBLEM {did}: {p}")
    if problems:
        print("Not starting: fix the problems above first.")
        return 1
    if args.dry_run:
        return 0
    target = rows[0]["inputs"]["target"]
    return run_all(rows, poll=args.poll, queues=lambda: other_queues(sorted(related_pids(os.getpid())), target))


if __name__ == "__main__":
    sys.exit(main())
