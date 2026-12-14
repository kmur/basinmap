# Design: one shared basin base, thin maps

Large-maps plan, stage 1 (docs/large-maps-plan.md). Status: design for owner review, 2026-12-14. No code yet.

## The problem (measured)

Stage 0's R2 inventory broke down one small map version, `releases/v0.1.0-galaxiidae/` (142 K records):

| What | Size | Files | Specific to this map? |
|---|---|---|---|
| Level 8 per-basin files `basins_l08/*.json` | 274 MB | 16,398 | Mostly no: a file for every level 6 basin in the world, with climate, river data and the level 8 basins inside it |
| Level 8 outline tiles `basins_l08-p0*.pmtiles` | 286 MB | 2 | Mostly no: all ~190,000 level 8 polygons with climate values |
| Level 6 outline tiles `basins.pmtiles` | 55 MB | 1 | Mostly no |
| Level 6 per-basin files `basins/*.json` | 34 MB | 16,400 | Mostly no: one per basin worldwide, most with no records |
| River network `network_l06.json`, `network_l08/*.json`, level 3 tiles and files | 17 MB | about 810 | No |
| Release manifest (lists every file with a checksum) | 4 MB | 1 | Grows with the file count above |
| Record tiles, place names, species and report files | about 46 MB | about 650 | Yes |

The build writes a file for every basin in the world and tiles every polygon whether or not the map has a record
there (`build_level_outputs` in basin_levels.py; the level 6 equivalents in ingest_gbif_download.py). So about
92% of each map's bytes and 98% of its files are the same world data, repeated in every map and every version:
roughly 11 of the 15 GB of current maps, and about 33,000 writes per map per environment.

## The idea

Split what a map publishes into two parts:

1. **A shared base**, built once per HydroBASINS and HydroATLAS version, used by every map:
   - basin polygons for each level (3, 6, 8), with their identity (HYBAS_ID, Pfafstetter, names, areas) and the
     climate and environment values the map colours by (annual and monthly temperature and rainfall, and the
     other HydroATLAS fields shown today);
   - per-basin environment files (the `environment`, `hydrobasins` and `bbox` blocks of today's shards), grouped
     as today (level 6 one per basin, level 8 grouped by parent level 6 basin, or the sqlite form for large
     levels);
   - the river network tables (`network_l03`, `network_l06`, `network_l08/*`);
   - islands added by the land check are map-specific today; the base gets the island polygons the build has made
     so far and a map may add its own (see open questions).
2. **A thin map**, built per taxon group, holding only what depends on its records:
   - per-basin tiles with only the basins that have records, carrying the counts (`occurrence_count`,
     `species_count`, threatened and introduced counts, years) and the geometry needed to draw them;
   - per-basin record files only for basins with records (species lists, year histogram, countries);
   - record tiles, place names, species index and the other small files, as today;
   - a pointer to the base it was built against: `"base": {"id": "hb-v1c-ha-v10-1", "manifest": "/base/hb-v1c-ha-v10-1/base_manifest.json"}`.

Storage: `base/<base id>/...` at the top of each bucket, outside `releases/`, so the release cleanup rules and the
inventory treat it separately. A base is never changed in place; a new HydroBASINS or HydroATLAS version gets a
new base id, and maps move to it when rebuilt.

## How the site draws a map from both

For each basin level:

- **Two tile sources**: the base polygons (all basins) and the map's polygons (basins with records).
- **Climate and environment colouring** (the `m=` metrics such as temperature, rainfall, seasons) reads the base
  source, so it covers every basin as today.
- **Record colouring** (records, species, threatened, introduced, sampling gaps, years) draws the base polygons in
  the "no records" colour and the map's polygons on top in the count colours. The result is what visitors see now,
  since today's tiles already carry zero counts for empty basins.
- **Outlines, highlight and selection** use the base source; clicking a basin opens it from the base and adds the
  map's record file when the basin has records (known from the map tiles; a missing file means no records).
- **Basin panel and reports**: environment, river and area come from the base file, species and records from the
  map file, merged into the same object the code uses now, so reports, comparisons, pinned references,
  checklists and downloads keep working unchanged downstream.
- **Overlays of other maps** (record dots) are unchanged; per-basin merges (`basinmerge.ts`) read each map's record
  files as today.
- **Old maps keep working**: a manifest without `base` is drawn exactly as today. Both kinds can be open in one
  session (overlays, compare, pinned references).

The alternative (draw the base polygons and colour them from a small per-map table of counts with MapLibre
feature state, so maps carry no geometry at all) would be smaller still, but needs per-tile state updates for up
to tens of thousands of level 8 basins and changes more of the drawing code. Kept as a later option.

## Expected effect

| | Today (galaxiids) | With the base (estimate) |
|---|---|---|
| Map size | 717 MB | about 50–70 MB (record tiles 34 MB, map polygons for occupied basins only, small files) |
| Files per map | 34,267 | about 1,000–2,000 (one record file per occupied basin) |
| Writes per map per environment | about 34,000 | about 1,000–2,000 |
| Base | – | about 650 MB once per environment |

Large maps gain less in proportion (more occupied basins and records) but still drop the world-wide files.
For the new fishes (about 25 maps): roughly 4–8 GB per environment instead of about 24 GB, and a full round of
writes well under $1 instead of about $15.

## How it is checked

1. **Unit tests** for the split: base and map outputs from one build recombine to today's shard objects and tile
   properties, basin for basin (fields, values, order).
2. **Equivalence build**: rebuild the catfish map from its published GBIF download both ways, to staging under a
   test version. A script compares, for every basin at every level, the merged base + map object with today's
   shard, and samples tiles at several zooms comparing decoded properties. Any difference is listed.
3. **Visual check**: the local dev server with both versions; screenshots of the same views (records, species,
   temperature, rainfall by month, seasons, level 8, a basin panel, a printable report, an overlay, a pinned
   reference) compared side by side, then the owner's own check on staging.
4. **Old maps**: the full test suite and the browser checks run against an unchanged old manifest to prove the old
   path still works.

## Order of work

1. Base builder (data pipeline) and a "Build shared base" workflow; publish the base to staging. Read-only for
   existing maps.
   Done 2026-12-14: base `hb-v1c-ha-v10-1` on staging (38,469 files, 942 MB; levels 3, 6 and 8; 1,621 islands of
   1 km² or more; built in 47 minutes on a GitHub runner, 10.5 GB peak memory).
2. Map build option `--base <folder>` (the base's `base_manifest.json` and `islands.json`): writes the thin map
   and the `base` pointer. Default off.
   Done 2026-12-14 (`ingest_gbif_download.py --base`, tests in `data-pipeline/tests/test_base_maps.py`):
   - basin files and tiles only for basins with records, at every level; the river network is the base's
     (`layers.network` points at `/base/<id>/`); `layers.base` names the base, its levels and files;
   - islands the base has keep the base's numbers (matched by their GSHHG ring); an island only the map's records
     reach gets `19` + level + its GSHHG ring number (`1906012345`), the same in every map and build, never a
     base id (`199…`);
   - the build workflow gets its `base_id` input with step 4, when the catfish map is rebuilt both ways.
3. Site: read the base when a manifest names one; old manifests unchanged. The site's data proxy must also serve
   `base/` (today it serves `releases/`, `overlays/` and a few others only).
4. Checks above on the catfish rebuild in staging; owner review.
5. Make `--base` the default for new maps; then stage 2 of the plan (small family maps) uses it.
6. Existing maps move to the base only when they are next rebuilt; their old full-size versions become stage 7
   candidates, deleted only with the owner's approval.

## Owner decisions (2026-12-14)

- **Islands go in the shared base.** The base includes every GSHHG island HydroBASINS leaves out, above a
  minimum area chosen when the base is built (measured first with the workflow's islands report, so the base
  stays a sensible size). Correction (2026-12-14): map builds number island stand-ins in the order the build
  first meets them (`landmask.containing_islands`), so the same island can get different numbers in different
  builds. The base therefore numbers its own islands 1..N in GSHHG file order, which is stable for a given base,
  and lists them in `islands.json` (number, GSHHG ring, area). A map built against the base uses the base's
  numbers; a map whose records fall on a smaller island not in the base adds that island itself under a
  separate id prefix, so it can never collide with a base island (decided in step 2); the next base version
  takes it in.
- **Every map offers level 8 (small catchments).** The base carries level 8 for all maps.
- **Production base**: published to production when the first thin map is promoted, not before.
