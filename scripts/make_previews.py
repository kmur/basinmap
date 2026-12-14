#!/usr/bin/env python3
"""Link-preview pictures for each live map (2026-12-13).

Opens each map the way an embed shows it (headless Chrome, 1200 x 630, the size link cards use), waits for the map
to finish drawing, and saves releases/previews/<id>.png plus an index (releases/previews/index.json) that the
Worker reads to put the picture in the map's link previews (src/worker/linkpreview.ts). Run by the "Make link
preview pictures" workflow, which uploads the files; it needs Playwright (pip install playwright, then
python -m playwright install --with-deps chromium).

    python3 scripts/make_previews.py --site https://staging.basinmap.org --out /tmp/previews
    python3 scripts/make_previews.py --site https://basinmap.org --out /tmp/previews --dataset cichlidae \\
        --index-in /tmp/previews/index.old.json

A map that does not draw in time is skipped with a warning; the others still get their pictures.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
UA = "basinmap-previews/1"
WIDTH, HEIGHT = 1200, 630


def get_json(url: str) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def live_ids(site: str) -> List[str]:
    cfg = get_json(f"{site}/api/config")
    base = str(cfg.get("public_data_url") or f"{site}/api/r2").rstrip("/")
    doc = get_json(f"{base}/releases/datasets.json")
    return [str(d.get("id")) for d in doc.get("datasets", []) if ID.match(str(d.get("id", "")))]


def preview_url(site: str, map_id: str) -> str:
    # The map alone, outlines only, as an embed shows it but without buttons (preview=1): its title, DOI, key to the
    # dots and credits stay in the picture.
    return f"{site}/?dataset={map_id}&embed=1&m=none&preview=1"


def merge_index(old: Optional[Dict[str, Any]], made: List[str], when: str) -> Dict[str, Any]:
    maps = dict((old or {}).get("maps") or {}) if isinstance(old, dict) else {}
    for mid in made:
        maps[mid] = {"updated": when, "width": WIDTH, "height": HEIGHT}
    return {"schema": "basinmap-previews/1", "generated_at": when, "maps": dict(sorted(maps.items()))}


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--site", required=True, help="https://basinmap.org or https://staging.basinmap.org")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--dataset", action="append", default=[], help="Only these maps (default: every live map)")
    ap.add_argument("--index-in", type=Path, help="The current releases/previews/index.json, to keep other maps")
    ap.add_argument("--wait", type=int, default=60, help="Seconds to wait for each map to draw")
    args = ap.parse_args(argv)
    site = args.site.rstrip("/")
    ids = [d for d in args.dataset if ID.match(d)] or live_ids(site)
    args.out.mkdir(parents=True, exist_ok=True)
    from playwright.sync_api import sync_playwright  # only needed here

    made: List[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for mid in ids:
            ctx = browser.new_context(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
            page = ctx.new_page()
            try:
                page.goto(preview_url(site, mid), wait_until="load", timeout=args.wait * 1000)
                try:
                    page.wait_for_selector('html[data-map-ready="1"]', state="attached", timeout=args.wait * 1000)
                    page.wait_for_load_state("networkidle", timeout=args.wait * 1000)
                except Exception:  # noqa: BLE001 - a slow tile server: take the picture if the map is there
                    if not page.query_selector(".maplibregl-canvas"):
                        raise
                    print(f"::warning::{mid}: the map was still loading; picture taken anyway")
                page.wait_for_timeout(2500)  # record dots and the key settle after the first idle
                page.screenshot(path=str(args.out / f"{mid}.png"))
                made.append(mid)
                print(f"{mid}: picture saved")
            except Exception as err:  # noqa: BLE001 - one map's failure must not stop the others
                print(f"::warning::{mid}: no preview picture ({str(err).splitlines()[0][:160]})")
            finally:
                ctx.close()
        browser.close()
    old = None
    if args.index_in and args.index_in.is_file():
        try:
            old = json.loads(args.index_in.read_text("utf-8"))
        except ValueError:
            old = None
    when = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    (args.out / "index.json").write_text(json.dumps(merge_index(old, made, when), indent=1) + "\n", "utf-8")
    print(json.dumps({"made": made, "skipped": [m for m in ids if m not in made]}))
    return 0 if made or not ids else 1


if __name__ == "__main__":
    sys.exit(main())
