#!/usr/bin/env bash
# 2026-12-12: rebuild releases/species-maps.json (which live maps have each species) from the live catalog
# and upload it; 2026-12-13: also releases/species-names.json (scientific names and synonyms -> species keys).
# Called by switch-release.yml and retire-map.yml after they write releases/datasets.json.
# Rebuilt in full each time (one manifest and one species index per map), so it is always in step with
# the catalog and needs no backfill. A failure here warns and leaves the old file; it never fails the switch.
# Usage: scripts/publish_species_maps.sh <bucket> <catalog file>
set -uo pipefail
BUCKET="$1"
CATALOG="$2"
DIR=$(mktemp -d)
python3 data-pipeline/species_maps.py list-manifests --catalog "$CATALOG" > "$DIR/list.tsv" || { echo "::warning::species-maps: bad catalog"; exit 0; }
while IFS=$'\t' read -r id mkey; do
  [ -n "$id" ] || continue
  npx wrangler r2 object get "${BUCKET}/${mkey}" --remote --file "$DIR/${id}.manifest.json" >/dev/null 2>&1 || { echo "species-maps: no manifest for $id"; continue; }
  sik=$(python3 data-pipeline/species_maps.py species-index-key --manifest "$DIR/${id}.manifest.json") || { echo "species-maps: no species index for $id"; continue; }
  npx wrangler r2 object get "${BUCKET}/${sik}" --remote --file "$DIR/${id}.species_index.json" >/dev/null 2>&1 || echo "species-maps: could not fetch $sik"
  if sk=$(python3 data-pipeline/species_maps.py layer-key --manifest "$DIR/${id}.manifest.json" --layer sensitive); then
    npx wrangler r2 object get "${BUCKET}/${sk}" --remote --file "$DIR/${id}.sensitive.json" >/dev/null 2>&1 || true
  fi
  # 2026-12-13: countries, for each species' top countries in species-maps.json
  if ck=$(python3 data-pipeline/species_maps.py layer-key --manifest "$DIR/${id}.manifest.json" --layer countries); then
    npx wrangler r2 object get "${BUCKET}/${ck}" --remote --file "$DIR/${id}.countries.json" >/dev/null 2>&1 || true
  fi
  # 2026-12-13: synonyms, for species-names.json
  if ak=$(python3 data-pipeline/species_maps.py layer-key --manifest "$DIR/${id}.manifest.json" --layer taxonomy_aliases); then
    npx wrangler r2 object get "${BUCKET}/${ak}" --remote --file "$DIR/${id}.taxonomy_aliases.json" >/dev/null 2>&1 || true
  fi
done < "$DIR/list.tsv"
if python3 data-pipeline/species_maps.py build --catalog "$CATALOG" --dir "$DIR" --out "$DIR/species-maps.json" --details-out "$DIR/species-details.json"; then
  npx wrangler r2 object put "${BUCKET}/releases/species-maps.json" --remote --file "$DIR/species-maps.json" \
    --cache-control "public, max-age=300" --content-type application/json \
    && echo "species-maps.json updated" \
    || echo "::warning::species-maps.json could not be uploaded"
  # 2026-12-13: habitat, extent and top countries per species, kept out of species-maps.json to keep it light
  npx wrangler r2 object put "${BUCKET}/releases/species-details.json" --remote --file "$DIR/species-details.json" \
    --cache-control "public, max-age=300" --content-type application/json \
    && echo "species-details.json updated" \
    || echo "::warning::species-details.json could not be uploaded"
  # 2026-12-13: names (accepted names and synonyms) -> species keys, for pasted lists and the extension
  if python3 data-pipeline/species_maps.py build-names --catalog "$CATALOG" --dir "$DIR" --maps "$DIR/species-maps.json" --out "$DIR/species-names.json"; then
    npx wrangler r2 object put "${BUCKET}/releases/species-names.json" --remote --file "$DIR/species-names.json" \
      --cache-control "public, max-age=300" --content-type application/json \
      && echo "species-names.json updated" \
      || echo "::warning::species-names.json could not be uploaded"
  else
    echo "::warning::species-names.json not rebuilt"
  fi
else
  echo "::warning::species-maps.json not rebuilt"
fi
exit 0
