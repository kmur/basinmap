#!/usr/bin/env python3
"""Scheduled refresh reads the live record count from the live manifest (gbif_total_records), falling
back to the key in gbif_download_url: releases built before 2026-12-10 stored a wrong download key
(idempotent)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OLD = """            LIVEKEY=$( [ -s /tmp/live.json ] && python3 -c 'import json;print(json.load(open("/tmp/live.json")).get("provenance",{}).get("gbif_download_key") or "")' || true)
            LIVETOTAL=$(python3 data-pipeline/refresh_plan.py live-total --key "$LIVEKEY")
"""
NEW = """            LIVETOTAL=$(python3 data-pipeline/refresh_plan.py live-total --manifest /tmp/live.json)
"""
for rel in (".github/workflows/scheduled-refresh.yml", "ops/github-workflows/scheduled-refresh.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "live-total --manifest" in s:
        print(f"{rel}: already patched")
        continue
    assert s.count(OLD) == 1, rel
    p.write_text(s.replace(OLD, NEW))
    print(f"{rel}: patched")
