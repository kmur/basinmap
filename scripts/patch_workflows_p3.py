import sys
def patch(p, edits):
    s = open(p).read()
    if "previous-species-index" in s or "releases/alerts.atom" in s:
        print(p, "already"); return
    for a, b in edits:
        assert s.count(a) == 1, (p, a[:60]); s = s.replace(a, b)
    open(p, "w").write(s); print(p, "updated")

build = [
('''            echo "BUCKET=basinmap-public-data" >> "$GITHUB_ENV"
            echo "VERIFY_URL=https://data.basinmap.org" >> "$GITHUB_ENV"''',
'''            echo "BUCKET=basinmap-public-data" >> "$GITHUB_ENV"
            echo "VERIFY_URL=https://data.basinmap.org" >> "$GITHUB_ENV"
            echo "SITE_URL=https://basinmap.org" >> "$GITHUB_ENV"'''),
('''            echo "BUCKET=basinmap-public-data-staging" >> "$GITHUB_ENV"
            echo "VERIFY_URL=https://staging.basinmap.org/api/r2" >> "$GITHUB_ENV"''',
'''            echo "BUCKET=basinmap-public-data-staging" >> "$GITHUB_ENV"
            echo "VERIFY_URL=https://staging.basinmap.org/api/r2" >> "$GITHUB_ENV"
            echo "SITE_URL=https://staging.basinmap.org" >> "$GITHUB_ENV"'''),
('''      - name: Build release
        run: |''',
'''      - name: Fetch the live release's species index (Stage 14 new-record alerts)
        run: |
          mkdir -p "$WORK/previous"
          npx wrangler r2 object get "${BUCKET}/releases/manifest.json" --remote --file "$WORK/previous/manifest.json" >/dev/null 2>&1 || true
          P=$(python3 -c 'import json,sys
          try: print(json.load(open(sys.argv[1]))["layers"]["basin_species"]["path"])
          except Exception: print("")' "$WORK/previous/manifest.json")
          if [[ "$P" =~ ^/releases/v[0-9A-Za-z.-]+/basin_species\\.json$ ]]; then
            npx wrangler r2 object get "${BUCKET}${P}" --remote --file "$WORK/previous/basin_species.json" >/dev/null 2>&1 \\
              || rm -f "$WORK/previous/basin_species.json"
            echo "previous species index: $P"
          else
            echo "No species index in the live release: this build is the baseline for alerts."
          fi

      - name: Build release
        run: |'''),
('''          GRIIS=()''',
'''          PREV=()
          [ -s "$WORK/previous/basin_species.json" ] && PREV=(--previous-species-index "$WORK/previous/basin_species.json")
          GRIIS=()'''),
('''            --keep-unassigned "${CHECKLIST[@]}" "${GRIIS[@]}" "${EXTRA[@]}" "${ATLAS[@]}" \\''',
'''            --keep-unassigned "${CHECKLIST[@]}" "${GRIIS[@]}" "${PREV[@]}" "${EXTRA[@]}" "${ATLAS[@]}" \\
            --site-url "$SITE_URL" --data-url "$VERIFY_URL" \\'''),
]
switch = [
('''          {
            echo "### ${SITE}: dataset '${DATASET:-default}' now serves ${VERSION}"''',
'''          # Stage 14: the main map's new-record feed lives at a stable address
          if [ "${DATASET:-default}" = "default" ] \\
             && npx wrangler r2 object get "${BUCKET}/releases/${VERSION}/alerts.atom" --remote --file /tmp/switch/alerts.atom >/dev/null 2>&1 \\
             && grep -q "<feed" /tmp/switch/alerts.atom; then
            npx wrangler r2 object put "${BUCKET}/releases/alerts.atom" --remote --file /tmp/switch/alerts.atom \\
              --cache-control "public, max-age=300" --content-type "application/atom+xml"
            echo "New-record feed updated: releases/alerts.atom"
          fi
          {
            echo "### ${SITE}: dataset '${DATASET:-default}' now serves ${VERSION}"'''),
]
root = sys.argv[1]
for d in (".github/workflows", "ops/github-workflows"):
    patch(f"{root}/{d}/build-release.yml", build)
    patch(f"{root}/{d}/switch-release.yml", switch)
