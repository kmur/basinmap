#!/usr/bin/env python3
"""Before a deploy: does the address the site will read its map data from answer as the browser needs it to?

    python3 scripts/check_data_address.py staging|production

Reads PUBLIC_DATA_URL from wrangler.jsonc. An address on the site itself ("/api/r2") needs no check. Any other must serve
/releases/datasets.json to other sites (CORS) and answer byte ranges, or the deploy stops and the site stays as it was: a
site deployed before its data address exists would show no map. The address is an R2 custom domain (README, Architecture).
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def data_url(env: str, text: str) -> str:
    cfg = json.loads(re.sub(r"^\s*//.*$", "", text, flags=re.M))
    return str((cfg["env"]["staging"] if env == "staging" else cfg)["vars"]["PUBLIC_DATA_URL"]).rstrip("/")


def problem(base: str, site: str, opener=urllib.request.urlopen) -> str:
    """What is wrong with a data address, or ""."""
    req = urllib.request.Request(base + "/releases/datasets.json", headers={"User-Agent": "Mozilla/5.0 (basinmap deploy check)", "Origin": site, "Range": "bytes=0-99"})
    try:
        with opener(req, timeout=20) as r:
            status, headers = r.status, {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e:
        return f"HTTP {e.code}"
    except OSError as e:
        return f"no answer ({e})"
    if headers.get("access-control-allow-origin") not in ("*", site):
        return "other sites may not read it (no CORS header)"
    if status != 206:
        return f"byte ranges are not answered (HTTP {status})"
    return ""


def main() -> None:
    env = sys.argv[1] if len(sys.argv) > 1 else "staging"
    base = data_url(env, (ROOT / "wrangler.jsonc").read_text(encoding="utf-8"))
    if not base.startswith("https://"):
        print("map data comes through the site itself:", base)
        return
    site = "https://staging.basinmap.org" if env == "staging" else "https://basinmap.org"
    why = ""
    for wait in (0, 10, 20):
        time.sleep(wait)
        why = problem(base, site)
        if not why:
            print("map data address answers:", base)
            return
    raise SystemExit(f"::error::{base}: {why}. Not deployed. Connect the domain to the public data bucket in Cloudflare (R2, the bucket, Settings, Custom Domains) and run this again.")


if __name__ == "__main__":
    main()
