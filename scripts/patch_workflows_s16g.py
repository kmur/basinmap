#!/usr/bin/env python3
"""Readable release summary (records, outside-basin distances on land and at sea, alerts, checks) on the
run page of Build data release (idempotent)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OLD = """            echo "- GBIF download: https://www.gbif.org/occurrence/download/${{ steps.request.outputs.key }}"
"""
NEW = OLD + """            echo
            python3 data-pipeline/release_summary.py "build-r2/releases/${VERSION}/release_manifest.json" || true
"""
for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "release_summary.py" in s:
        print(f"{rel}: already patched")
        continue
    assert s.count(OLD) == 1, rel
    p.write_text(s.replace(OLD, NEW))
    print(f"{rel}: patched")
