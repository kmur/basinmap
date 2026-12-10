#!/usr/bin/env python3
"""Fix: the main-map path of "Resolve the dataset" read the literal text ${QUERY} instead of the
query and taxon-key inputs, so a build with the dataset box left blank stopped with "Bad query
file name" (idempotent)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EDITS = [
    ("          QUERY_IN: ${QUERY}\n", "          QUERY_IN: ${{ inputs.query }}\n"),
    ("          TAXON_IN: ${TAXON_KEY}\n", "          TAXON_IN: ${{ inputs.taxon_key }}\n"),
]
for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "QUERY_IN: ${{ inputs.query }}" in s:
        print(f"{rel}: already patched")
        continue
    for old, new in EDITS:
        assert s.count(old) == 1, (rel, old)
        s = s.replace(old, new)
    p.write_text(s)
    print(f"{rel}: patched")
