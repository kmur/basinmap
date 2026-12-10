#!/usr/bin/env python3
"""Stage 16 part 3b: fetch the GSHHG shoreline (cached) and pass it to the build as a land mask, with
the dataset's land snapping limit (idempotent). A failed download only skips the land check."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STEP_BEFORE = "      - name: Build release\n"
NEW_STEPS = """      - name: Cache the GSHHG shoreline (Stage 16 coastal rule)
        uses: actions/cache@v4
        with:
          path: data-pipeline/work/gshhg
          key: gshhg-shp-2.3.7

      - name: Fetch the GSHHG shoreline (about 150 MB; the land check is skipped if this fails)
        continue-on-error: true
        run: |
          mkdir -p "$WORK/gshhg"
          ZIP="$WORK/gshhg/gshhg-shp-2.3.7.zip"
          if [ ! -s "$ZIP" ]; then
            curl -fL --retry 3 --retry-delay 20 -A "basinmap-release-builder" -o "$ZIP" \\
              "https://www.soest.hawaii.edu/pwessel/gshhg/gshhg-shp-2.3.7.zip" \\
            || curl -fL --retry 3 --retry-delay 20 -A "basinmap-release-builder" -o "$ZIP" \\
              "https://www.ngdc.noaa.gov/mgg/shorelines/data/gshhg/latest/gshhg-shp-2.3.7.zip" \\
            || { rm -f "$ZIP"; echo "::warning::GSHHG download failed; building without the land check"; exit 0; }
          fi
          ls -l "$ZIP"
          sha256sum "$ZIP"
          python3 -c "import sys,zipfile; print([n for n in zipfile.ZipFile(sys.argv[1]).namelist() if n.endswith('_L1.shp')])" "$ZIP"

"""
OLD_ARGS = """            --coastal-snap-km "${COASTAL_SNAP_KM:-0}" \\
"""
NEW_ARGS = """            --coastal-snap-km "${COASTAL_SNAP_KM:-0}" --land-snap-km "${LAND_SNAP_KM:-0}" \\
            --landmask "$WORK/gshhg/gshhg-shp-2.3.7.zip" --landmask-member GSHHS_shp/h/GSHHS_h_L1.shp \\
"""
for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "GSHHG shoreline" in s:
        print(f"{rel}: already patched")
        continue
    assert s.count(STEP_BEFORE) == 1 and s.count(OLD_ARGS) == 1, rel
    s = s.replace(STEP_BEFORE, NEW_STEPS + STEP_BEFORE).replace(OLD_ARGS, NEW_ARGS)
    p.write_text(s)
    print(f"{rel}: patched")
