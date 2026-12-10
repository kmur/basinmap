#!/usr/bin/env python3
"""Stage 16 part 3: pass the dataset's coastal snapping tolerance to the build (idempotent)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OLD = '''            --site-url "$SITE_URL" --data-url "$VERIFY_URL" --dataset-id "$DATASET_ID" \\
'''
NEW = '''            --site-url "$SITE_URL" --data-url "$VERIFY_URL" --dataset-id "$DATASET_ID" \\
            --coastal-snap-km "${COASTAL_SNAP_KM:-0}" \\
'''
for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "--coastal-snap-km" in s:
        print(f"{rel}: already patched")
        continue
    assert s.count(OLD) == 1, rel
    p.write_text(s.replace(OLD, NEW))
    print(f"{rel}: patched")
