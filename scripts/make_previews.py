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

2026-12-14: --stories also takes a picture of each story on the Stories page (its own place, colouring and group, as
it opens, at 1280 x 720 like the page's frames): releases/previews/stories/<story id>.png, listed under "stories" in
the index. The stories come from the site's /stories.json (scripts/build_dist.py). With --dataset, only the stories
on those maps.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
UA = "basinmap-previews/1"
WIDTH, HEIGHT = 1200, 630
STORY_WIDTH, STORY_HEIGHT = 1280, 720
TOUR_PARAMS = ("demo", "embed", "tb", "tt", "preview")


def get_json(url: str) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def live_ids(site: str) -> List[str]:
    cfg = get_json(f"{site}/api/config")
    # 2026-12-14: the data address can be relative to the site (staging gives "/api/r2")
    base = urllib.parse.urljoin(site + "/", str(cfg.get("public_data_url") or "/api/r2")).rstrip("/")
    doc = get_json(f"{base}/releases/datasets.json")
    return [str(d.get("id")) for d in doc.get("datasets", []) if ID.match(str(d.get("id", "")))]


def preview_url(site: str, map_id: str) -> str:
    # The map alone, outlines only, as an embed shows it but without buttons (preview=1): its title, DOI, key to the
    # dots and credits stay in the picture.
    return f"{site}/?dataset={map_id}&embed=1&m=none&preview=1"


def story_list(site: str) -> List[Dict[str, str]]:
    """The stories from the site's /stories.json (a missing file comes back as the site's page: no stories)."""
    try:
        doc = get_json(f"{site}/stories.json")
    except ValueError:
        return []
    out = []
    for s in (doc.get("stories") or []) if isinstance(doc, dict) else []:
        sid, view = str(s.get("id", "")), str(s.get("view", ""))
        if ID.match(sid) and view.startswith("/?"):
            out.append({"id": sid, "view": view})
    return out


def story_map(view: str) -> str:
    """The map a story's view opens (dataset=, else the main map)."""
    m = re.search(r"[?&]dataset=([a-z0-9-]+)", view)
    return m.group(1) if m else "default"


def story_preview_url(site: str, view: str) -> str:
    """The story as it opens, without its tour or buttons."""
    keep = [kv for kv in view[2:].split("&") if kv and kv.split("=", 1)[0] not in TOUR_PARAMS]
    return f"{site}/?{'&'.join(keep + ['embed=1', 'preview=1'])}"


def merge_index(old: Optional[Dict[str, Any]], made: List[str], when: str,
                stories_made: Optional[List[str]] = None) -> Dict[str, Any]:
    maps = dict((old or {}).get("maps") or {}) if isinstance(old, dict) else {}
    stories = dict((old or {}).get("stories") or {}) if isinstance(old, dict) else {}
    for mid in made:
        maps[mid] = {"updated": when, "width": WIDTH, "height": HEIGHT}
    for sid in stories_made or []:
        stories[sid] = {"updated": when, "width": STORY_WIDTH, "height": STORY_HEIGHT}
    doc: Dict[str, Any] = {"schema": "basinmap-previews/1", "generated_at": when, "maps": dict(sorted(maps.items()))}
    if stories:
        doc["stories"] = dict(sorted(stories.items()))
    return doc


def shoot(browser: Any, url: str, path: Path, size: tuple, wait: int, label: str) -> bool:
    """Open ``url``, wait for the map to draw, save the picture; False (with a warning) when it does not draw."""
    ctx = browser.new_context(viewport={"width": size[0], "height": size[1]}, device_scale_factor=1)
    page = ctx.new_page()
    try:
        page.goto(url, wait_until="load", timeout=wait * 1000)
        try:
            page.wait_for_selector('html[data-map-ready="1"]', state="attached", timeout=wait * 1000)
            page.wait_for_load_state("networkidle", timeout=wait * 1000)
        except Exception:  # noqa: BLE001 - a slow tile server: take the picture if the map is there
            if not page.query_selector(".maplibregl-canvas"):
                raise
            print(f"::warning::{label}: the map was still loading; picture taken anyway")
        page.wait_for_timeout(2500)  # record dots and the key settle after the first idle
        # 2026-12-15: a picture never keeps a loading error (a species list that timed out): reload once and wait again
        for _ in range(2):
            if not page.query_selector("text=Unable to load"):
                break
            print(f"::warning::{label}: a part of the page did not load; trying again")
            page.reload(wait_until="load", timeout=wait * 1000)
            try:
                page.wait_for_load_state("networkidle", timeout=wait * 1000)
            except Exception:  # noqa: BLE001
                pass
            page.wait_for_timeout(4000)
        page.screenshot(path=str(path))
        print(f"{label}: picture saved")
        return True
    except Exception as err:  # noqa: BLE001 - one map's failure must not stop the others
        print(f"::warning::{label}: no preview picture ({str(err).splitlines()[0][:160]})")
        return False
    finally:
        ctx.close()


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--site", required=True, help="https://basinmap.org or https://staging.basinmap.org")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--dataset", action="append", default=[], help="Only these maps (default: every live map)")
    ap.add_argument("--index-in", type=Path, help="The current releases/previews/index.json, to keep other maps")
    ap.add_argument("--wait", type=int, default=60, help="Seconds to wait for each map to draw")
    ap.add_argument("--stories", action="store_true", help="Also a picture of each story (releases/previews/stories/)")
    args = ap.parse_args(argv)
    site = args.site.rstrip("/")
    only = [d for d in args.dataset if ID.match(d)]
    ids = only or live_ids(site)
    stories = [s for s in story_list(site) if not only or story_map(s["view"]) in only] if args.stories else []
    args.out.mkdir(parents=True, exist_ok=True)
    from playwright.sync_api import sync_playwright  # only needed here

    made: List[str] = []
    stories_made: List[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for mid in ids:
            if shoot(browser, preview_url(site, mid), args.out / f"{mid}.png", (WIDTH, HEIGHT), args.wait, mid):
                made.append(mid)
        if stories:
            (args.out / "stories").mkdir(exist_ok=True)
        for st in stories:
            if shoot(browser, story_preview_url(site, st["view"]), args.out / "stories" / f"{st['id']}.png",
                     (STORY_WIDTH, STORY_HEIGHT), args.wait, f"story {st['id']}"):
                stories_made.append(st["id"])
        browser.close()
    old = None
    if args.index_in and args.index_in.is_file():
        try:
            old = json.loads(args.index_in.read_text("utf-8"))
        except ValueError:
            old = None
    when = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    (args.out / "index.json").write_text(json.dumps(merge_index(old, made, when, stories_made), indent=1) + "\n", "utf-8")
    print(json.dumps({"made": made, "skipped": [m for m in ids if m not in made], "stories": stories_made,
                      "stories_skipped": [s["id"] for s in stories if s["id"] not in stories_made]}))
    return 0 if made or stories_made or not ids else 1


if __name__ == "__main__":
    sys.exit(main())
