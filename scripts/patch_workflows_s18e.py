#!/usr/bin/env python3
"""GSHHG shoreline from our own R2 copy (idempotent).

Build #35 showed GitHub's runners cannot connect to www.soest.hawaii.edu (curl 28 after 135 s) and NOAA's
old gshhg/latest path is gone (404). The fetch step now reads vendor/gshhg/gshhg-shp-2.3.7.zip from the
staging bucket first (one copy serves staging and production builds), tries SOEST once with a short
connect timeout, and after a SOEST download stores the file in the bucket for later builds. The zip is
accepted only if it holds the GSHHS_h_L1 shapefile. A failed fetch still only skips the land check.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
START = "      - name: Fetch the GSHHG shoreline (about 150 MB; the land check is skipped if this fails)\n"
END = "      - name: Build release\n"
NEW_STEP = """      - name: Fetch the GSHHG shoreline (about 150 MB; the land check is skipped if this fails)
        continue-on-error: true
        run: |
          mkdir -p "$WORK/gshhg"
          ZIP="$WORK/gshhg/gshhg-shp-2.3.7.zip"
          MIRROR="basinmap-public-data-staging/vendor/gshhg/gshhg-shp-2.3.7.zip"
          ok() { python3 -c "import sys,zipfile; sys.exit(0 if 'GSHHS_shp/h/GSHHS_h_L1.shp' in zipfile.ZipFile(sys.argv[1]).namelist() else 1)" "$1" 2>/dev/null; }
          if [ -s "$ZIP" ] && ok "$ZIP"; then
            echo "GSHHG from the Actions cache"
          else
            rm -f "$ZIP"
            if npx wrangler r2 object get "$MIRROR" --remote --file "$ZIP" >/dev/null 2>&1 && ok "$ZIP"; then
              echo "GSHHG from our R2 copy ($MIRROR)"
            else
              rm -f "$ZIP"
              echo "No R2 copy; trying SOEST (GitHub runners often cannot connect)"
              if curl -fL --connect-timeout 30 --max-time 900 --retry 1 -o "$ZIP" \\
                   "https://www.soest.hawaii.edu/pwessel/gshhg/gshhg-shp-2.3.7.zip" && ok "$ZIP"; then
                npx wrangler r2 object put "$MIRROR" --remote --file "$ZIP" --content-type application/zip >/dev/null 2>&1 \\
                  && echo "Stored a copy at $MIRROR for later builds" || echo "::notice::could not store the GSHHG copy in R2"
              else
                rm -f "$ZIP"
                echo "::warning::GSHHG not available (no R2 copy at $MIRROR, SOEST unreachable); building without the land check"
                exit 0
              fi
            fi
          fi
          ls -l "$ZIP"
          sha256sum "$ZIP"

"""
for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
    p = ROOT / rel
    if not p.exists():
        continue
    s = p.read_text()
    if "GSHHG from our R2 copy" in s:
        print(f"{rel}: already patched")
        continue
    i = s.find(START)
    j = s.find(END, i)
    if i < 0 or j < 0:
        raise SystemExit(f"{rel}: GSHHG fetch step not found")
    s = s[:i] + NEW_STEP + s[j:]
    p.write_text(s)
    print(f"{rel}: patched")
