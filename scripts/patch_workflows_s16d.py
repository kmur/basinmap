#!/usr/bin/env python3
"""Stage 16 part 4: daily schedule with per-dataset refresh days, at most one build per run (idempotent)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EDITS = [
    ('''    - cron: "41 10 3 * *"   # 3rd of each month, 10:41 UTC (2:41 am Pacific)''',
     '''    - cron: "41 10 * * *"   # daily, 10:41 UTC (2:41 am Pacific); each dataset is checked on its refresh_day'''),
    ('''      DRY_RUN: ${{ github.event_name == 'workflow_dispatch' && inputs.dry_run || false }}''',
     '''      DRY_RUN: ${{ github.event_name == 'workflow_dispatch' && inputs.dry_run || false }}
      SCHEDULED: ${{ github.event_name == 'schedule' }}'''),
    ('''          status=0
          for ID in $(python3 data-pipeline/refresh_plan.py datasets --config "$CONFIG" --only "$ONLY"); do''',
     '''          status=0
          started=""
          DAY=0
          [ "$SCHEDULED" = "true" ] && DAY=$(date -u +%-d)   # scheduled runs check only the datasets due today
          for ID in $(python3 data-pipeline/refresh_plan.py datasets --config "$CONFIG" --only "$ONLY" --day "$DAY"); do'''),
    ('''            if [ "$(python3 -c 'import json;print(json.load(open("/tmp/plan.json"))["rebuild"])')" = "True" ] && [ "$DRY_RUN" != "true" ]; then''',
     '''            REBUILD=$(python3 -c 'import json;print(json.load(open("/tmp/plan.json"))["rebuild"])')
            if [ "$REBUILD" = "True" ] && [ "$DRY_RUN" != "true" ] && [ -n "$started" ]; then
              # A newer queued build cancels an older queued one, so one run starts at most one build.
              echo "  Not started: this run already started $started. Run this workflow again for $ID once that build has finished." >> "$GITHUB_STEP_SUMMARY"
            elif [ "$REBUILD" = "True" ] && [ "$DRY_RUN" != "true" ]; then
              started="$ID"'''),
]
for rel in (".github/workflows/scheduled-refresh.yml", "ops/github-workflows/scheduled-refresh.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "refresh_day" in s:
        print(f"{rel}: already patched")
        continue
    for old, new in EDITS:
        assert s.count(old) == 1, (rel, old[:60])
        s = s.replace(old, new)
    p.write_text(s)
    print(f"{rel}: patched")
