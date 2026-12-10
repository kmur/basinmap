"""Stage 16 part 1: Build data release and Switch live release learn dataset definitions."""
import sys

def patch(p, edits, replace_all=()):
    s = open(p).read()
    if "datasets.py resolve" in s or "--definition" in s:
        print(p, "already"); return
    for a, b in edits:
        assert s.count(a) == 1, (p, a[:70]); s = s.replace(a, b)
    for a, b in replace_all:
        s = s.replace(a, b)
    open(p, "w").write(s); print(p, "updated")

build = [
('''      version:
        description: "Release version (e.g. v0.4.0)"
        required: true
        default: "v0.7.0"
''', '''      version:
        description: "Release version (e.g. v0.4.0)"
        required: true
        default: "v0.7.0"
      dataset:
        description: "Stage 16: dataset definition in data-pipeline/datasets/ (e.g. dendrobatidae, cichlidae, invasive-watch, default). Blank = use the query and species-index fields below for the main map."
        default: ""
'''),
('''      - name: Check inputs and secrets
        run: |
          [[ "$VERSION" =~ ^v[0-9A-Za-z.-]+$ ]] || { echo "::error::Bad version '$VERSION'"; exit 1; }
          [ -f "data-pipeline/queries/${{ inputs.query }}" ] || { echo "::error::No such query file"; exit 1; }''',
'''      - name: Resolve the dataset (Stage 16 definitions)
        env:
          DATASET_IN: ${{ inputs.dataset }}
          QUERY_IN: ${{ inputs.query }}
          TAXON_IN: ${{ inputs.taxon_key }}
          TITLE_IN: ${{ inputs.dataset_title }}
        run: |
          if [ -n "$DATASET_IN" ]; then
            [ "${{ inputs.taxonomy }}" = "col" ] || { echo "::error::Dataset definitions use the Catalogue of Life (taxonomy col)"; exit 1; }
            python3 data-pipeline/datasets.py resolve --id "$DATASET_IN" --github-env "$GITHUB_ENV"
            if [ -n "$TITLE_IN" ]; then echo "DATASET_TITLE=$TITLE_IN" >> "$GITHUB_ENV"; fi
          else
            [[ "$QUERY_IN" =~ ^[A-Za-z0-9_.-]+\\.json$ ]] || { echo "::error::Bad query file name"; exit 1; }
            [[ -z "$TAXON_IN" || "$TAXON_IN" =~ ^[0-9A-Za-z]+$ ]] || { echo "::error::Bad taxon key"; exit 1; }
            {
              echo "QUERY=$QUERY_IN"; echo "TAXON_KEY=$TAXON_IN"; echo "DATASET_ID=default"
              echo "DATASET_TITLE=$TITLE_IN"; echo "DATASET_THEME="; echo "DATASET_DESCRIPTION="
              echo "MANIFEST_KEY=releases/manifest.json"
            } >> "$GITHUB_ENV"
          fi

      - name: Check inputs and secrets
        run: |
          [[ "$VERSION" =~ ^v[0-9A-Za-z.-]+$ ]] || { echo "::error::Bad version '$VERSION'"; exit 1; }
          [ -f "data-pipeline/queries/${QUERY}" ] || { echo "::error::No such query file"; exit 1; }
          echo "Dataset: ${DATASET_ID} (${DATASET_TITLE:-title unchanged}); query ${QUERY}; species-index roots: ${TAXON_KEY:-none}"'''),
('''          npx wrangler r2 object get "${BUCKET}/releases/manifest.json" --remote --file build-r2/releases/manifest.json >/dev/null 2>&1 \\''',
 '''          npx wrangler r2 object get "${BUCKET}/${MANIFEST_KEY}" --remote --file build-r2/releases/manifest.json >/dev/null 2>&1 \\'''),
('''          npx wrangler r2 object get "${BUCKET}/releases/manifest.json" --remote --file "$WORK/previous/manifest.json" >/dev/null 2>&1 || true''',
 '''          npx wrangler r2 object get "${BUCKET}/${MANIFEST_KEY}" --remote --file "$WORK/previous/manifest.json" >/dev/null 2>&1 || true'''),
('''            --site-url "$SITE_URL" --data-url "$VERIFY_URL" \\''',
 '''            --site-url "$SITE_URL" --data-url "$VERIFY_URL" --dataset-id "$DATASET_ID" \\'''),
('''        env:
          TITLE: ${{ inputs.dataset_title }}
        run: |
          npx wrangler r2 object get "${BUCKET}/releases/datasets.json" --remote --file /tmp/datasets.json >/dev/null 2>&1 || true
          python3 data-pipeline/publish_release.py catalog --catalog /tmp/datasets.json --dataset-id default \\
            --title "$TITLE" --version "$VERSION" --out /tmp/datasets.new.json''',
'''        run: |
          # A new dataset is listed by Switch live release, once it has a live manifest.
          if [ "$DATASET_ID" != "default" ] && ! npx wrangler r2 object get "${BUCKET}/${MANIFEST_KEY}" --remote --file /tmp/dsman.json >/dev/null 2>&1; then
            echo "Dataset '$DATASET_ID' is not live yet: Switch live release will add it to the selector."; exit 0
          fi
          npx wrangler r2 object get "${BUCKET}/releases/datasets.json" --remote --file /tmp/datasets.json >/dev/null 2>&1 || true
          DEF=()
          [ -f "data-pipeline/datasets/${DATASET_ID}.json" ] && DEF=(--definition "data-pipeline/datasets/${DATASET_ID}.json")
          python3 data-pipeline/publish_release.py catalog --catalog /tmp/datasets.json --dataset-id "$DATASET_ID" \\
            --title "$DATASET_TITLE" "${DEF[@]}" --version "$VERSION" --out /tmp/datasets.new.json'''),
]
build.append(('''            python3 data-pipeline/publish_release.py publish --root build-r2 --version "$VERSION" --mode s3 --bucket "$BUCKET" --jobs 32 --retries 5''',
 '''            python3 data-pipeline/publish_release.py publish --root build-r2 --version "$VERSION" --mode s3 --bucket "$BUCKET" --jobs 32 --retries 5 --manifest-key "$MANIFEST_KEY"'''))
build.append(('''            python3 data-pipeline/publish_release.py publish --root build-r2 --version "$VERSION" --mode wrangler --bucket "$BUCKET" --jobs 12 --retries 5''',
 '''            python3 data-pipeline/publish_release.py publish --root build-r2 --version "$VERSION" --mode wrangler --bucket "$BUCKET" --jobs 12 --retries 5 --manifest-key "$MANIFEST_KEY"'''))
build_all = [
    ('${{ inputs.query }}', '${QUERY}'),
    ("inputs.taxon_key != ''", "env.TAXON_KEY != ''"),
    ('${{ inputs.taxon_key }}', '${TAXON_KEY}'),
]
switch = [
('''          python3 data-pipeline/publish_release.py catalog --catalog /tmp/switch/datasets.json \\
            --dataset-id "${DATASET:-default}" --title "$TITLE" --version "$VERSION" --out /tmp/switch/datasets.new.json''',
'''          DEF=()
          [ -f "data-pipeline/datasets/${DATASET:-default}.json" ] && DEF=(--definition "data-pipeline/datasets/${DATASET:-default}.json")
          python3 data-pipeline/publish_release.py catalog --catalog /tmp/switch/datasets.json \\
            --dataset-id "${DATASET:-default}" --title "$TITLE" "${DEF[@]}" --version "$VERSION" --out /tmp/switch/datasets.new.json'''),
]
refresh = [
('''            QUERY=$(python3 -c 'import json,sys;print([d for d in json.load(open(sys.argv[1]))["datasets"] if d["id"]==sys.argv[2]][0]["query"])' "$CONFIG" "$ID")''',
 '''            QUERY=$(python3 data-pipeline/refresh_plan.py query-file --config "$CONFIG" --dataset "$ID")   # Stage 16: definitions too'''),
]

def patch_refresh(p):
    s = open(p).read()
    if "query-file" in s:
        print(p, "already"); return
    for a, b in refresh:
        assert s.count(a) == 1, (p, a[:60]); s = s.replace(a, b)
    open(p, "w").write(s); print(p, "updated")

root = sys.argv[1]
for d in (".github/workflows", "ops/github-workflows"):
    patch(f"{root}/{d}/build-release.yml", build, build_all)
    patch(f"{root}/{d}/switch-release.yml", switch)
    patch_refresh(f"{root}/{d}/scheduled-refresh.yml")
