# basinmap.org: freshwater species mapped by river basin

basinmap.org maps where freshwater species have been recorded, river basin by river basin. It joins public GBIF
occurrence records to HydroSHEDS river basins and lets people explore them, compare basins, export maps and data, embed
maps in their own sites, and submit their own observations for publication to GBIF. Built for the **GBIF Ebbe Nielsen
Challenge**.

- **Production:** https://basinmap.org (public data: https://data.basinmap.org)
- **Staging:** https://staging.basinmap.org
- **Source:** https://github.com/kmur/basinmap (code under the MIT licence)
- **For coding agents and maintainers:** [AGENTS.md](AGENTS.md) holds every rule, decision and detail. This README is
  the overview.
- **Deploying and running it:** [DEPLOYMENT.md](DEPLOYMENT.md)
- **Hosting and cost plan:** [hosting-and-gbif-publishing-plan.md](hosting-and-gbif-publishing-plan.md)
- **Data pipeline in depth:** [data-pipeline/README.md](data-pipeline/README.md)

![Cichlid records around Lakes Tanganyika and Malawi on basinmap.org, coloured by genus, with river basins shaded by
record counts](docs/images/cichlids-tanganyika-malawi.jpg)

**See it live:**

- [Cichlids around Lakes Tanganyika and Malawi](https://basinmap.org/?dataset=cichlidae&v=31.5,-6.5,5.2), coloured by
  genus.
- [A basin report](https://basinmap.org/?dataset=cichlidae&report=basin&level=06&basin=1061265730&shard=basins%2F1061265730.json):
  a Lake Tanganyika sub-basin with 88 cichlid species, its climate and habitat.
- [A species page](https://basinmap.org/?dataset=default&report=species&species=FL4M&v=10.5,0,5.5): the killifish
  *Aphyosemion australe* on Gabon's coast, with its basins, countries and photos.
- [Invasive watch list](https://basinmap.org/?dataset=invasive-watch&taxon=genus:Channa): snakeheads (*Channa*), with
  native and introduced statements and new-record alerts.
- [An embedded map](https://basinmap.org/?embed=1&dataset=cichlidae&taxon=genus:Tropheus) as another website shows it,
  and [how to embed one](https://basinmap.org/embed.html).

---

## What the site does

**Maps.** Several maps share one site, chosen from the dataset menu (see [Maps](#maps)). Each is a versioned release
built from one GBIF download with its own DOI.

**Basins.** HydroBASINS polygons at three levels (3, 6 and 8) switch automatically as you zoom. They are shaded by
record or species counts, or by BasinATLAS environment values (climate, forest cover, elevation and others). Clicking a
basin opens its species list, climate profile, nearby basins and a printable basin report.

![Killifish records around the Gulf of Guinea, coloured by family, with river basins shaded by mean annual air
temperature](docs/images/killifish-gulf-of-guinea.jpg)

**Records.** Record dots are coloured by family (the default when a map has several), by genus or in one colour, with a
clickable key that shows one group at a time. Zoomed out, dots sit on a real record, not on a grid centre. Each record
shows its GBIF details, a **confidence label** (high, medium or low, with the reasons: location uncertainty, distance
moved into a basin, GBIF quality flags, date) and, when the record has one, a **photo** with its credit and licence.

**Search.** One box finds a species, genus or family, and species names open **species pages**: basins (with names and
countries), countries, photos, a range check and a full printable report. A second box searches the **locality text**
publishers wrote on records (for example "Cap Esterias" or a collector's field number), including records without
coordinates that can then be placed.

**Countries, states and provinces.** Every map lists its countries, and builds since 12 December 2026 also list states
and provinces. Each place has a species list and report. Several places can be ticked and combined into one list (for
example Texas and Oklahoma, or Panama and Costa Rica), showing which species are in all of them or only one, with a
CSV and a link that reopens the same selection, also in the other maps. **Map a place alone** shows only the records
made in the chosen countries or states (or fades the others), with a link that reopens that map.

**Choosing a map.** The map menu is searchable: type part of a map's name, or a species, genus or family to see
which maps have it. Each map shows its record and species counts and an Overlay switch.

**Basins across maps.** A basin's card and report also list what the other maps have in the same basin, with a link
to it in that map and a button to show that map's records here.

**All maps.** The map picker's "All maps" link lists every map with its counts, release, GBIF download DOI and a
ready-to-copy citation (also as CSV), at `?report=maps`.

**Several maps at once.** Under the map menu, **Also show records from** adds other maps' records as coloured rings on
top of the current map (for example cichlids on the killifish map), with the same year and place filters. Basin colours,
species lists and reports stay with the map chosen in the menu.

**Your localities.** People can upload their own locality lists to see which basin each falls in, fix positions, and
export the result as CSV or a Darwin Core Archive.

**Observations.** Signed-in contributors (ORCID) submit observations with photos. Reviewers approve them, and approved
records are published to GBIF as a Darwin Core Archive (see
[Accounts and publishing to GBIF](#accounts-and-publishing-to-gbif)).

**Alerts.** Each build lists species recorded in a basin for the first time since the previous release, as JSON, CSV
and an Atom feed, with possible introductions first.

**Sharing and embedding.** Every view has a link. Maps embed in any site with an iframe, in WordPress with the plugin,
and anywhere that reads oEmbed (see [Embedding](#embedding-maps-in-other-sites)).

**Layout.** On wide screens the side panels can be resized by dragging their edge or hidden. A one-minute tour
introduces the map.

---

## Data sources and rules

basinmap.org uses **public scientific data only**:

- **Records:** GBIF occurrence downloads, one DOI per release, with the query, the download's SHA-256 and the
  publishers' own licences kept in the release information.
- **Names:** the **Catalogue of Life (via GBIF, COL XR)**, GBIF's current taxonomy, for species lists, synonyms,
  families and genera. The older GBIF Backbone is still supported for legacy builds.
- **Basins and environment:** HydroSHEDS **HydroBASINS v1c** (CC BY 4.0) and **BasinATLAS v1.0** (CC BY 4.0).
- **Coastline:** **GSHHG 2.3.7** full-resolution shoreline, for the at-sea rule below.
- **States and provinces:** **Natural Earth admin-1, 1:10m (v5.1.2)**, public domain. A record's country is GBIF's
  country code; its state or province is the division of that country it lies in, or the nearest one within 10 km
  (coasts and border rivers).
- **Photos:** images attached to GBIF records, shown through GBIF's image cache, each under its own licence.

Each build applies the same rules, and every count they produce is in the release information and on the map's
Provenance card ("What this map leaves out"):

| Rule | What it does |
|---|---|
| Records in a basin | A record counts in the basin its coordinates fall in. Rivers, lakes, lagoons and estuaries are all inside basins. |
| On land, just outside | Records on land within 2 km of a basin are counted in it. Farther ones stay on the map as dots outside every basin. |
| Islands | Records on islands HydroBASINS does not cover (Hawaii, Réunion and others) are counted in stand-in basins drawn from the coastline. |
| At sea | Records at sea are never moved into a basin. Those farther from shore than the map's limit are left out: 10 km for killifish, cichlids and rainbowfishes (brackish and coastal species) and for poison dart frogs (land frogs with rough coastal coordinates), 25 km for invasive fishes (carp in the IJsselmeer, which the coastline data draws as sea); 1 km for a map that sets no limit. |
| Fossils | Records from paleontology collections are left out (`data-pipeline/exclusions.py`). |
| Sensitive species | Threatened and traded species are shown at basin level only. Observations submitted for them are published with coordinates generalised to 0.1°. |
| Record drops | A build warns when a species lost more than 10% (and more than 100) of its records since the live release. |

**Photos and licences.** Photos licensed CC0, public domain, CC BY, CC BY-SA, CC BY-NC or CC BY-NC-SA are shown with
their credit and licence. No-derivatives and unknown licences are only linked. Non-commercial (NC) photos are shown
because basinmap.org is non-commercial. Embedded maps link to NC photos instead of showing them.

---

## Maps

Each map is a definition file in [`data-pipeline/datasets/`](data-pipeline/datasets): the Catalogue of Life taxa to
download, a title, a theme, and its limits.

| Id | Map | Taxa |
|---|---|---|
| `default` | Killifish (Cyprinodontiformes), worldwide | order Cyprinodontiformes |
| `cichlidae` | Cichlids | family Cichlidae |
| `invasive-watch` | Invasive freshwater fishes: watch list | carp, tilapias, snakeheads, mosquitofishes |
| `dendrobatidae` | Poison dart frogs | family Dendrobatidae |
| `melanotaeniidae` | Rainbowfishes | family Melanotaeniidae |

A definition looks like this (fields: `id`, `title`, `theme`, `description`, `taxa`, and optionally `coastal_snap_km`,
`land_snap_km` and `offshore_max_km`):

```json
{
  "id": "cichlidae",
  "title": "Cichlids (Cichlidae)",
  "theme": "Fishes",
  "description": "Cichlids worldwide.",
  "taxa": [{"key": "KV2FP", "name": "Cichlidae", "rank": "family"}],
  "coastal_snap_km": 0,
  "land_snap_km": 2
}
```

`python3 data-pipeline/datasets.py list` checks and lists every definition.

---

## Building and publishing a map

Map data is built by GitHub Actions from one GBIF download per release: **Build data release** downloads the records,
joins them to the basins, and writes and publishes the tiles and indexes. A global build takes a few hours. Its run
summary shows the counts, what was left out and any species whose record count fell sharply.
`scripts/check_release.py` then checks every live map the way the site reads it. Other workflows switch a map to an
existing release (also how to roll back) and check GBIF monthly for changes worth a rebuild.

The settings for each step are in [DEPLOYMENT.md](DEPLOYMENT.md#building-and-publishing-a-map).

---

## Shipping code changes

`bash scripts/ship.sh "message"` checks for stray files and keeps the workflow copies in step, then builds, runs every
test, commits and pushes to staging. `bash scripts/promote.sh` merges staging into production; the launch-day steps are in DEPLOYMENT.md. Details:
[DEPLOYMENT.md](DEPLOYMENT.md#shipping-code-changes).

---

## Embedding maps in other sites

The **Share view** button gives a link and ready-made code for each platform:

- **Any site** (HTML, Wix, Squarespace and others): an iframe, responsive (16:10, at least 400 px high) or a fixed
  height. In the iframe the map runs in a compact mode with a credit line.
- **WordPress:** the **basinmap.org map embeds** plugin (download it from the site's `/downloads/basinmap-embed.zip`;
  source in [`integrations/wordpress/basinmap-embed/`](integrations/wordpress/basinmap-embed)). It offers a
  shortcode, a block, and pasted links that turn into maps:

  ```text
  [basinmap view="https://basinmap.org/?dataset=cichlidae" genus="Tropheus" colour="genus" height="500"]
  ```

  Shortcode options: `view`, `dataset`, `species` / `genus` / `family`, `colour` (`family`, `genus` or `one`),
  `layout` (`responsive` or `fixed`), `height`, `title` and `align`. Test steps in WordPress Playground:
  [integrations/wordpress/TESTING.md](integrations/wordpress/TESTING.md).
- **oEmbed:** `https://basinmap.org/api/oembed?url=<map link>` returns a rich embed, so platforms that read oEmbed
  can turn a pasted link into a map.
- **Talking to the map:** an embedded map posts `basinmap:ready`, `basinmap:basin` and `basinmap:view` messages to
  its host page, and accepts `basinmap:setView` (longitude, latitude, zoom) from it.

The site's [embed help page](src/frontend/embed.html) (`/embed.html`) has the details and privacy notes.

---

## Architecture

1. **Front end:** TypeScript, MapLibre GL JS and PMTiles, served as static files by Cloudflare Workers.
   `scripts/build_dist.py` turns each file into a plain ES module in `dist/` with TypeScript's own transpiler
   (`scripts/transpile_frontend.mjs`, run `npm install` first); there is no bundler.
2. **Worker API** (`/api/*` on the same domain): ORCID sign-in, submissions, review, media, oEmbed, configuration and
   health. It uses Cloudflare D1 (`basinmap-db`), private R2 for uploaded media (`basinmap-intake-media`) and public R2
   for releases (`basinmap-public-data`).
3. **Public data** (`https://data.basinmap.org`, staging through `/api/r2/`):
   - `/releases/<version>/`: immutable PMTiles archives, basin files, species index, locality index, alerts and the
     release information (`release_manifest.json`), cached for a year.
   - `/releases/manifest.json`, `/releases/datasets.json` and `/releases/datasets/<id>/manifest.json`: which release
     each map uses, cached for 60 seconds.
   - `/overlays/approved.geojson`: approved observations waiting for GBIF.
   - `/media/`: published observation photos, with location data (EXIF) removed.
   - `/exports/`: the Darwin Core Archive (`dwca-latest.zip`, `eml.xml`, `status.json`) for GBIF.
4. **Staging** (`staging.basinmap.org`) has its own database and buckets (`-staging`), deployed from the `staging`
   branch.

---

## Repository layout

```text
.
├── .github/workflows/          # deploy, build-release, switch-release, scheduled-refresh, d1-backup
├── ops/github-workflows/       # copies of the workflows (keep them the same)
├── AGENTS.md                   # the maintainer and agent handbook: rules, decisions, details
├── DEPLOYMENT.md               # operator's guide: shipping, builds, secrets, GBIF publishing, backups
├── docs/images/                # README pictures
├── data-pipeline/              # Python release builder (standard library only; README.md inside)
│   ├── datasets/               # one definition per map
│   ├── queries/                # GBIF download queries
│   ├── ingest_gbif_download.py # GBIF download → basins, tiles, indexes, release information
│   ├── release_tiling.py, pmtiles_writer.py   # vector tiles and PMTiles archives
│   ├── hydrobasins.py, hydroatlas.py, basin_levels.py, landmask.py, coastal.py
│   ├── taxonomy.py, col_taxonomy.py           # species index from the Catalogue of Life
│   ├── locality_index.py, alerts.py, spread.py, network.py, countries.py, admin1.py, sensitive.py, griis.py
│   ├── exclusions.py, record_drops.py, release_summary.py, publish_release.py, refresh_plan.py
│   └── tests/
├── integrations/wordpress/     # the WordPress plugin and its test checklist
├── migrations/                 # D1 schema (0001 to 0004)
├── public-r2/                  # small demo release for local development
├── scripts/
│   ├── ship.sh, promote.sh     # ship to staging (with safety checks); promote to production
│   ├── check_release.py        # check a site's live maps
│   ├── production_plan.py      # production build settings copied from staging's checked releases
│   ├── build_dist.py           # front-end build (also zips the WordPress plugin)
│   ├── dev_server.py           # local server with the demo release and a local API
│   ├── backend_engine.py, export_dwca.py, backup_restore_check.py, d1.sh
├── src/
│   ├── frontend/               # app.ts plus one module per feature (dotcolor, photos, locsearch, confidence,
│   │                           #   panels, leftout, embed, fullreport, tour, …), index.html, embed.html, styles.css,
│   │                           #   static/ (icons and the link-preview image, served from the site root)
│   └── worker/                 # index.ts, auth.ts, media.ts, oembed.ts, publication.ts, overlay.ts, sensitive.ts
├── tests/                      # front-end (*.test.mts), back end, Worker harness, release check, browser tests
├── package.json, tsconfig.json, wrangler.jsonc, r2-cors.json
```

---

## Local development and tests

Python 3.9 or later runs the build, the tests and a local server with the demo release. Node.js is needed for the
TypeScript check and the front-end tests.

```bash
npm install                                   # once
python3 scripts/build_dist.py                 # build dist/
python3 scripts/dev_server.py --port 8787     # http://127.0.0.1:8787
python3 -m unittest discover -s data-pipeline/tests
python3 -m unittest discover -s tests         # includes the node tests and the Worker harness
npx tsc --noEmit
```

Locally there is no ORCID: use the **Dev sign-in** menu in the header (pilot contributor or pilot reviewer) to try
submission and review. Turnstile is bypassed in development only.

Front-end modules that the Node tests import must stay within what Node's type stripping runs (no enums, no
parameter properties, no namespaces); AGENTS.md has the details.

---

## Accounts and publishing to GBIF

Contributors and reviewers sign in with **ORCID**; their ORCID iD becomes Darwin Core `recordedByID` (and
`identifiedByID` when a reviewer re-identifies a record). Submissions are protected by Cloudflare Turnstile, a rate
limit and photo limits, and photos have their location data (EXIF) removed. Until the secrets are set, the API fails
closed: sign-in and submissions are off and the map works as usual.

A daily job rebuilds the basinmap.org Darwin Core Archive from approved records with an open licence (CC BY 4.0 or
CC0), validates it with the GBIF Data Validator, asks GBIF to read it, and marks records GBIF has indexed. Until GBIF
has registered the dataset, the archive is still built and served at `/exports/dwca-latest.zip`, and contributors are
told their approved records will be published after registration. The database is backed up nightly, encrypted, with
a test restore.

Setup, secrets, admin endpoints and restore steps: [DEPLOYMENT.md](DEPLOYMENT.md).

---

---

## How to cite

The **Cite this map** button on the map's Provenance card, and the "Sources and citation" section of every printable
report, give a ready-made citation for the exact map, release and view. It has this form:

```text
basinmap.org (2026). Killifish (Cyprinodontiformes): worldwide, release v0.14.0. <link to the view> Accessed <date>.
Occurrence data: GBIF.org (11 December 2026) GBIF Occurrence Download https://doi.org/10.15468/dl.6bu5e6
River basins: Lehner, B. & Grill, G. (2013). Global river hydrography and network routing: baseline data and new
  approaches to study the world's large river systems. Hydrological Processes 27(15): 2171-2186.
  https://doi.org/10.1002/hyp.9740 (HydroBASINS v1c)
Basin environment: Linke, S., Lehner, B., Ouellet Dallaire, C. et al. (2019). Global hydro-environmental sub-basin and
  river reach characteristics at high spatial resolution. Scientific Data 6: 283.
  https://doi.org/10.1038/s41597-019-0300-6 (BasinATLAS v1.0)
Names: Catalogue of Life 2026-10-16 XR. https://doi.org/10.48580/dgzlf
```

Each release has its own GBIF download DOI, so cite the release you used.

---

## Status (December 2026)

- **Live on basinmap.org since 12 December 2026:** all features above and five maps, each built from its own GBIF
  download. The Willamette Basin pilot map was retired from the menu the same day.
- **Done after launch:** several countries at once, states and provinces (each map shows them after its next
  rebuild), cached downloads for faster builds, and TypeScript's own transpiler for the front-end build.
- **Waiting on GBIF:** registering the observations dataset (Darwin Core Archive), then `GBIF_DATASET_KEY` in the
  site settings. Every other account step is done: sign-in, spam protection, dataset contact, the GBIF account the
  site uses, and the backup key (see [DEPLOYMENT.md](DEPLOYMENT.md)).
