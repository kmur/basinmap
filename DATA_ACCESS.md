# Using basinmap.org data in scripts and papers

Everything the map shows comes from static files on **https://data.basinmap.org**. No key, sign-in or API is
needed: read them with any HTTP client. This page shows where the files are and how to read the useful ones from
Python or R.

## How the files are organized

1. **`/releases/datasets.json`** lists every map: its `id`, `title`, `theme`, current `version` and `manifest_path`.
2. **`/releases/datasets/<id>/manifest.json`** describes the map's current release: counts, provenance (including
   the GBIF download DOI in `provenance.gbif_doi`), licenses, and under `layers` the path of every file below.
   These two files change when a map is rebuilt (cached for 60 seconds).
3. **`/releases/<version>/...`** holds the release's files. A release folder never changes once published, so a
   script that saves the version it used can always fetch the same data again.

Always take file paths from the manifest's `layers` rather than building them by hand: the set of files grows over
time and large maps split some files into parts.

| File (`layers` key) | What it holds |
|---|---|
| `species_index.json` (`species_index`) | Every species in the map: Catalogue of Life key, name, authorship, family, genus, common names, IUCN category, environment, record and basin counts, first and last year, bounding box |
| `species_basins.json` (`species_basins.path`) | For each species key, every basin (HydroBASINS level 6) it was recorded in: `[hybas_id, first_year, records, stated_introduced_records]`, earliest first; `basin_info` gives each basin's name and main country |
| `basin_species.json` (`basin_species.path`) | The reverse: for each basin, the species keys recorded there |
| `basins/<hybas_id>.json` (`basin_shards_template`) | One basin's report: its species with counts and years, records by year, basis of record, and the GBIF datasets the records come from with their licenses |
| `countries.json` (`countries.path`) | Per country: record and species counts, years, bounding box and the species list |
| `states.json` (`states.path`) | The same per state or province (builds since December 12, 2026) |
| `alerts.json`, `alerts.csv`, `alerts.atom` (`alerts.*`) | Species recorded in a basin for the first time since the previous release, with possible introductions first |
| `cooccurrence.json` (`cooccurrence.path`) | For each species, the species most often recorded in the same basins |
| `occurrences.pmtiles`, `basins*.pmtiles` | Vector tiles of the records and basins, as the map draws them (readable with the `pmtiles` tool or any PMTiles reader) |
| `release_manifest.json` | The full release information, as `manifest.json` at the time of the build |

One more file sits beside `datasets.json`: **`/releases/species-maps.json`** says which live maps have records of
each species, so one request answers "is this species on basinmap.org, and where?". It is rebuilt whenever a map
goes live or is retired:

```json
{"schema": "basinmap-species-maps/1",
 "maps": [{"id": "gouramis-snakeheads", "title": "...", "version": "...", "taxonomy": "Catalogue of Life eXtended Release 2026-10-16 XR", "species": 0}],
 "species": {"<Catalogue of Life ID>": ["<accepted name>", [[<position in maps>, <records>, <basins>], ...], {"iucn": "EN", "sensitive": 1, "family": "Osphronemidae"}]}}
```

For each species, maps are listed most records first, each with its records and the level-6 river basins they fall
in (1 means "only recorded in one basin" of that map: with GBIF data often little sampling, not a narrow range). The
third element appears only when there is a flag: the IUCN category when threatened (CR, EN, VU, as reported by GBIF)
and `sensitive` for threatened, CITES-listed or trade-targeted species, which basinmap.org shows at basin level only;
do the same if you show their records. From files published after December 13, 2026, it also gives `family`. Beside it,
**`/releases/species-details.json`** (`{"schema": "basinmap-species-details/1", "species": {"<key>": {"habitat":
["freshwater"], "extent": [91, 5, 121, 27], "countries": ["TH", "VN", "MY"]}}}`) gives, per species and when known:
`habitat` (Catalogue of Life environment classes: freshwater, brackish, marine, terrestrial), `extent` (west, south,
east, north of the records on all maps, rounded outward to whole degrees; a quick "is it anywhere near here" check,
not a range map) and `countries` (up to three ISO country codes with most records, GBIF countryCode, from the map with
most records of the species). They are kept in their own file so species-maps.json stays light.
`/releases/previews/<id>.png` is each map's link-preview picture (1200 × 630), listed in `/releases/previews/index.json`. Each map also gives `taxonomy_doi` (the Catalogue of Life release's DOI).
Only species with records are included. Keys are Catalogue of
Life IDs from the release named in `taxonomy`; if you use another release, match on the name too. A link to
`https://basinmap.org/?species=<ID>` opens the right map. (2026-12-13) Each species' flags also carry its `family`, from files published after December 13
2026, so `https://basinmap.org/?taxon=family:<Family>` and `?taxon=genus:<Genus>` open the map with most of its
species; `?lat=<lat>&lon=<lon>` opens the river basin at a place. A list of up to 200 species,
`?species=<ID>,<ID>,...` (or after `#`, as `/#species=...`, for long lists), opens the map with most of them and names the
other maps that have the rest, with a link to each. For a narrow side panel, `?embed=1&compact=1` gives the map with its dot key, a link to the full map
and the data credit only (see /embed.html). Pages of basinmap.org carry
`<meta name="basinmap-taxonomy" content="col-xr">`: name-highlighting tools can skip them, as their names are already linked.

Beside it, **`/releases/species-names.json`** turns a scientific name as written (in a paper, on a web page, in an
old field guide) into those keys, so a reader can resolve old names too without fetching every map's taxonomy:

```json
{"schema": "basinmap-species-names/1",
 "names": {"roloffia ogoensis": ["<ID>"], "aphyosemion ogoense": ["<ID>"], "haplochromis nubilus": ["<ID>", "<ID>"]}}
```

Names are accepted names and synonyms from each map's taxonomy, at species level or below (common names are left
out), normalized: accents removed, lower case, single spaces. Look each key up in `species-maps.json` for the
accepted name and the maps; a name equal to the key's accepted name is accepted, any other is a synonym. A name with
more than one key belongs to more than one species (typically one split since); show the choice rather than picking
one. Only species with records are included. This file is rebuilt with `species-maps.json`. The site's "Paste a
species list" (under Search) uses both files and runs in the browser.

**US watersheds (USGS HUC-8).** For US basins, **`/releases/huc8/l06.json`** and **`l08.json`** give each HydroBASINS
basin's estimated share in each USGS 8-digit hydrologic unit, and **`/releases/huc8/units.json`** their names, states
and extents (USGS Watershed Boundary Dataset, public domain). They are a cross-reference only: species counts and
climate values are always for the HydroBASINS basin. `releases/datasets.json` lists them under `shared.huc8` once
they are published.

```json
{"schema": "basinmap-huc8-crosswalk/1", "level": 6, "basins": {"7060041240": [["17090007", 64], ["17090005", 30]]}}
{"schema": "basinmap-huc8-units/1", "columns": ["name", "states", "bbox", "area_km2"],
 "units": {"17090007": ["Middle Willamette", "OR", [-123.3, 44.3, -122.8, 45.0], 2300]}}
```

Threatened and traded species are generalized in the public files: the map shows them at basin level only.

## Python

Standard library only (pandas optional for the CSV):

```python
import json
import urllib.request

BASE = "https://data.basinmap.org"

def get(path):
    with urllib.request.urlopen(BASE + path) as r:
        return json.load(r)

maps = {d["id"]: d for d in get("/releases/datasets.json")["datasets"]}
manifest = get(maps["cichlidae"]["manifest_path"])
layers = manifest["layers"]
print(manifest["current_version"], "GBIF download", manifest["provenance"]["gbif_doi"])

# Where has Nile tilapia been recorded, earliest first?
species = get(layers["species_index"])["species"]
key = next(s["key"] for s in species if s["name"] == "Oreochromis niloticus")
spread = get(layers["species_basins"]["path"])
for hybas_id, first_year, records, introduced in spread["species"][str(key)][:10]:
    name, country = spread["basin_info"].get(hybas_id, ["", ""])
    print(hybas_id, country, first_year or "undated", records, name)

# One basin's report
basin = get(layers["basin_shards_template"].replace("{hybas_id}", hybas_id))
print(len(basin["species"]), "species in", hybas_id)

# New records since the previous release, as a table
import pandas as pd
alerts = pd.read_csv(BASE + layers["alerts"]["csv"])
```

## R

```r
library(jsonlite)

base <- "https://data.basinmap.org"
maps <- fromJSON(paste0(base, "/releases/datasets.json"))$datasets
manifest <- fromJSON(paste0(base, maps$manifest_path[maps$id == "cichlidae"]), simplifyVector = FALSE)
layers <- manifest$layers

species <- fromJSON(paste0(base, layers$species_index))$species      # a data frame
alerts  <- read.csv(paste0(base, layers$alerts$csv))
spread  <- fromJSON(paste0(base, layers$species_basins$path), simplifyVector = FALSE)

key <- species$key[species$name == "Oreochromis niloticus"]
basins <- do.call(rbind, lapply(spread$species[[as.character(key)]], function(r)
  data.frame(hybas_id = r[[1]], first_year = r[[2]], records = r[[3]], stated_introduced = r[[4]])))
```

## Joining to basin polygons

Basin IDs are HydroBASINS v1c `HYBAS_ID` values. To map or analyze them with other data, download HydroBASINS
from [hydrosheds.org](https://www.hydrosheds.org/products/hydrobasins) (level 6 for `species_basins.json`) and join
on `HYBAS_ID`. BasinATLAS v1.0 uses the same IDs, so its environmental attributes join the same way.

## Feeds

The killifish map's new-record feed has a stable address, `https://data.basinmap.org/releases/alerts.atom`, for feed
readers. Every map's feed, CSV and JSON are also in its release folder (`layers.alerts`); those addresses change with
each release, so a script should read them from the manifest.

## Citing data you used

Cite the map release and its GBIF download DOI, plus HydroBASINS and the Catalogue of Life, as in
[How to cite](README.md#how-to-cite). Record licenses are the publishers' own (CC0, CC BY 4.0 or CC BY-NC 4.0); each
basin file lists the GBIF datasets behind its records with their licenses.

## Staging

`https://staging.basinmap.org/api/r2/<path>` serves the staging copies of the same files, with maps that are not
live yet. Use production for anything you publish.
