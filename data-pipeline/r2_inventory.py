#!/usr/bin/env python3
"""Read-only inventory of the basinmap R2 buckets (large-maps plan, stage 0; docs/large-maps-plan.md).

Lists every object through the Cloudflare REST API (GET only: nothing is written, moved or deleted), reads the
map manifests, and reports how the space is used:

* per map release version (``releases/<version>/...``): objects, bytes, and whether a manifest points to it as
  the current or the previous version, or not at all;
* per map: current, previous and older versions;
* everything outside the release folders by top-level prefix (media/, packs/, vendor/, releases/previews/ ...).

Listing costs about one read (Class B operation) per 1,000 objects: about 3,000 for both buckets in December 2026,
well inside the 10 million included each month.

    CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \\
      python3 data-pipeline/r2_inventory.py --bucket basinmap-public-data --out r2-production.json --markdown r2-production.md

"Older" versions are only candidates for the plan's stage 7: that stage decides, with a dry-run report the owner
approves, whether anything is deleted. This script never deletes.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from typing import Any, Callable, Dict, Iterable, Iterator, List, Optional, Tuple

API = "https://api.cloudflare.com/client/v4"
VERSION_RE = re.compile(r"^v\d+(\.\d+)*(-[a-z0-9][a-z0-9-]*)?$")
DATASET_MANIFEST_RE = re.compile(r"^releases/datasets/([a-z0-9][a-z0-9-]{0,40})/manifest\.json$")


# --- listing (network) --------------------------------------------------------------------------------------------

def _request(url: str, token: str, tries: int = 5) -> bytes:
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "User-Agent": "basinmap-r2-inventory"})
    delay = 2.0
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.read()
        except urllib.error.HTTPError as err:
            if err.code in (429, 500, 502, 503, 504) and attempt < tries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            raise
        except urllib.error.URLError:
            if attempt < tries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            raise
    raise RuntimeError("unreachable")


def list_objects(account: str, bucket: str, token: str, prefix: str = "") -> Iterator[Dict[str, Any]]:
    """Every object in the bucket (key, size, last_modified), 1,000 per request."""
    cursor = ""
    while True:
        q = {"per_page": "1000"}
        if cursor:
            q["cursor"] = cursor
        if prefix:
            q["prefix"] = prefix
        url = f"{API}/accounts/{account}/r2/buckets/{bucket}/objects?{urllib.parse.urlencode(q)}"
        doc = json.loads(_request(url, token).decode("utf-8"))
        if not doc.get("success", False):
            raise RuntimeError(f"listing {bucket} failed: {doc.get('errors')}")
        for obj in doc.get("result") or []:
            yield {"key": obj.get("key", ""), "size": int(obj.get("size") or 0), "last_modified": obj.get("last_modified", "")}
        info = doc.get("result_info") or {}
        cursor = info.get("cursor") or ""
        if not info.get("is_truncated") or not cursor:
            return


def get_object(account: str, bucket: str, token: str, key: str) -> Optional[bytes]:
    url = f"{API}/accounts/{account}/r2/buckets/{bucket}/objects/{urllib.parse.quote(key, safe='/')}"
    try:
        return _request(url, token)
    except urllib.error.HTTPError as err:
        if err.code == 404:
            return None
        raise


# --- summary (pure, tested) ---------------------------------------------------------------------------------------

def group_of(key: str) -> Tuple[str, str]:
    """("version", "v0.1.0-siluriformes") for release files, else ("prefix", "media/") style groups."""
    parts = key.split("/")
    if len(parts) >= 3 and parts[0] == "releases" and VERSION_RE.match(parts[1]):
        return "version", parts[1]
    if parts[0] == "releases" and len(parts) >= 3:
        return "prefix", f"releases/{parts[1]}/"
    if len(parts) >= 2:
        return "prefix", f"{parts[0]}/"
    return "prefix", "(top level files)"


def dataset_of_version(version: str) -> str:
    """The map a version belongs to by its name: "v0.1.0-siluriformes" -> "siluriformes"; "v0.14.3" -> "default"."""
    m = VERSION_RE.match(version)
    suffix = (m.group(2) or "") if m else ""
    return suffix[1:] if suffix else "default"


def summarize(objects: Iterable[Dict[str, Any]], manifests: Dict[str, Dict[str, Any]], bucket: str = "") -> Dict[str, Any]:
    """Totals per version and prefix, and each version's status from the manifests.

    ``manifests`` maps a map id ("default" for releases/manifest.json) to its manifest (current_version and
    previous_version are read)."""
    versions: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"objects": 0, "bytes": 0, "last_modified": ""})
    prefixes: Dict[str, Dict[str, int]] = defaultdict(lambda: {"objects": 0, "bytes": 0})
    total_objects = total_bytes = 0
    for obj in objects:
        size = int(obj.get("size") or 0)
        total_objects += 1
        total_bytes += size
        kind, name = group_of(str(obj.get("key", "")))
        if kind == "version":
            v = versions[name]
            v["objects"] += 1
            v["bytes"] += size
            lm = str(obj.get("last_modified") or "")
            if lm > v["last_modified"]:
                v["last_modified"] = lm
        else:
            prefixes[name]["objects"] += 1
            prefixes[name]["bytes"] += size
    current: Dict[str, str] = {}
    previous: Dict[str, str] = {}
    for ds, man in manifests.items():
        cv = str((man or {}).get("current_version") or "")
        pv = str((man or {}).get("previous_version") or "")
        if cv:
            current[cv] = ds
        if pv:
            previous[pv] = ds
    rows = []
    for name, v in versions.items():
        status = "current" if name in current else "previous" if name in previous else "unreferenced"
        ds = current.get(name) or previous.get(name) or dataset_of_version(name)
        rows.append({"version": name, "map": ds, "status": status, **v})
    rows.sort(key=lambda r: (r["map"], r["status"] != "current", r["status"] != "previous", r["version"]))
    maps: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        m = maps.setdefault(r["map"], {"current": None, "previous": None, "unreferenced_versions": 0,
                                       "unreferenced_bytes": 0, "unreferenced_objects": 0, "bytes": 0, "objects": 0})
        m["bytes"] += r["bytes"]
        m["objects"] += r["objects"]
        if r["status"] in ("current", "previous"):
            m[r["status"]] = {"version": r["version"], "bytes": r["bytes"], "objects": r["objects"]}
        else:
            m["unreferenced_versions"] += 1
            m["unreferenced_bytes"] += r["bytes"]
            m["unreferenced_objects"] += r["objects"]
    missing = sorted(v for v in list(current) + list(previous) if v not in versions)
    by_status = {s: {"versions": 0, "objects": 0, "bytes": 0} for s in ("current", "previous", "unreferenced")}
    for r in rows:
        b = by_status[r["status"]]
        b["versions"] += 1
        b["objects"] += r["objects"]
        b["bytes"] += r["bytes"]
    return {
        "schema": "basinmap-r2-inventory/1",
        "bucket": bucket,
        "totals": {"objects": total_objects, "bytes": total_bytes},
        "release_versions_by_status": by_status,
        "maps": dict(sorted(maps.items())),
        "versions": rows,
        "other_prefixes": dict(sorted(prefixes.items(), key=lambda kv: -kv[1]["bytes"])),
        "manifest_versions_missing_from_bucket": missing,
        "note": "Read-only listing. 'unreferenced' versions are neither the current nor the previous version in any "
                "map manifest: candidates for the plan's stage 7 review only, never deleted by this script.",
    }


def kind_of(rel: str) -> str:
    """2026-12-14: file type inside one folder: "basins/*.json", "localities/*.json", "basins.pmtiles"."""
    parts = rel.split("/")
    ext = parts[-1].rsplit(".", 1)[-1] if "." in parts[-1] else "(none)"
    if len(parts) == 1:
        return parts[0]
    return "/".join(parts[:-1]) + "/*." + ext if len(parts) == 2 else parts[0] + "/**/*." + ext


def breakdown(objects: Iterable[Dict[str, Any]], prefix: str) -> Dict[str, Any]:
    """Objects and bytes per file type under one prefix (for example one map release version)."""
    kinds: Dict[str, Dict[str, int]] = defaultdict(lambda: {"objects": 0, "bytes": 0})
    tot = {"objects": 0, "bytes": 0}
    for obj in objects:
        key = str(obj.get("key", ""))
        rel = key[len(prefix):] if key.startswith(prefix) else key
        size = int(obj.get("size") or 0)
        k = kinds[kind_of(rel)]
        k["objects"] += 1
        k["bytes"] += size
        tot["objects"] += 1
        tot["bytes"] += size
    return {"schema": "basinmap-r2-breakdown/1", "prefix": prefix, "totals": tot,
            "kinds": dict(sorted(kinds.items(), key=lambda kv: -kv[1]["bytes"]))}


def breakdown_markdown(b: Dict[str, Any], bucket: str = "") -> str:
    t = b["totals"]
    lines = [f"## File types under {b['prefix']} ({bucket})", "",
             f"{t['objects']:,} objects, {human(t['bytes'])}.", "",
             "| File type | Objects | Size | Share |", "|---|---:|---:|---:|"]
    for name, k in b["kinds"].items():
        share = 100.0 * k["bytes"] / t["bytes"] if t["bytes"] else 0.0
        lines.append(f"| {name} | {k['objects']:,} | {human(k['bytes'])} | {share:.1f}% |")
    return "\n".join(lines + [""])


def human(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if abs(n) < 1000 or unit == "TB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.2f} {unit}"
        n /= 1000.0
    return str(n)


def markdown(summary: Dict[str, Any]) -> str:
    t = summary["totals"]
    lines = [f"## R2 inventory: {summary.get('bucket') or 'bucket'}", "",
             f"{t['objects']:,} objects, {human(t['bytes'])} in total.", "",
             "### Release versions", "", "| Status | Versions | Objects | Size |", "|---|---:|---:|---:|"]
    for s, b in summary["release_versions_by_status"].items():
        lines.append(f"| {s} | {b['versions']:,} | {b['objects']:,} | {human(b['bytes'])} |")
    lines += ["", "### By map", "", "| Map | Current | Previous | Other versions | Their size | All versions |",
              "|---|---|---|---:|---:|---:|"]
    for name, m in summary["maps"].items():
        cur = f"{m['current']['version']} ({human(m['current']['bytes'])})" if m["current"] else "–"
        prev = f"{m['previous']['version']} ({human(m['previous']['bytes'])})" if m["previous"] else "–"
        lines.append(f"| {name} | {cur} | {prev} | {m['unreferenced_versions']} | {human(m['unreferenced_bytes'])} | {human(m['bytes'])} |")
    lines += ["", "### Outside the release folders", "", "| Prefix | Objects | Size |", "|---|---:|---:|"]
    for p, b in summary["other_prefixes"].items():
        lines.append(f"| {p} | {b['objects']:,} | {human(b['bytes'])} |")
    if summary["manifest_versions_missing_from_bucket"]:
        lines += ["", "Manifests name versions that are not in the bucket: " + ", ".join(summary["manifest_versions_missing_from_bucket"])]
    lines += ["", "_" + summary["note"] + "_", ""]
    return "\n".join(lines)


def read_manifests(account: str, bucket: str, token: str,
                   lister: Callable[..., Iterator[Dict[str, Any]]] = list_objects,
                   getter: Callable[..., Optional[bytes]] = get_object) -> Dict[str, Dict[str, Any]]:
    """releases/manifest.json (the main map, "default") and every releases/datasets/<id>/manifest.json."""
    out: Dict[str, Dict[str, Any]] = {}
    keys = ["releases/manifest.json"] + [o["key"] for o in lister(account, bucket, token, prefix="releases/datasets/")
                                        if DATASET_MANIFEST_RE.match(o["key"])]
    for key in keys:
        raw = getter(account, bucket, token, key)
        if not raw:
            continue
        try:
            doc = json.loads(raw.decode("utf-8"))
        except ValueError:
            continue
        m = DATASET_MANIFEST_RE.match(key)
        out[m.group(1) if m else "default"] = doc
    return out


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bucket", required=True)
    ap.add_argument("--out", required=True, help="JSON report")
    ap.add_argument("--markdown", help="Markdown summary")
    ap.add_argument("--prefix", default="", help="2026-12-14: only this folder (e.g. releases/v0.1.0-galaxiidae/), "
                    "reported by file type instead of by map")
    args = ap.parse_args(argv)
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    if not token or not account:
        print("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are required", file=sys.stderr)
        return 2
    if args.prefix:
        b = breakdown(list_objects(account, args.bucket, token, prefix=args.prefix), args.prefix)
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(b, fh, indent=1)
        md = breakdown_markdown(b, args.bucket)
        if args.markdown:
            with open(args.markdown, "w", encoding="utf-8") as fh:
                fh.write(md)
        print(md)
        return 0
    manifests = read_manifests(account, args.bucket, token)
    seen = [0]

    def counted() -> Iterator[Dict[str, Any]]:
        for obj in list_objects(account, args.bucket, token):
            seen[0] += 1
            if seen[0] % 100000 == 0:
                print(f"  {seen[0]:,} objects listed", flush=True)
            yield obj

    summary = summarize(counted(), manifests, bucket=args.bucket)
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=1)
    md = markdown(summary)
    if args.markdown:
        with open(args.markdown, "w", encoding="utf-8") as fh:
            fh.write(md)
    print(md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
