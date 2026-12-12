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
- **Hosting and cost plan:** [hosting-and-gbif-publishing-plan.md](hosting-and-gbif-publishing-plan.md)
- **Data pipeline in depth:** [data-pipeline/README.md](data-pipeline/README.md)

---

## What the site does

**Maps.** Several maps share one site, chosen from the dataset menu (see [Maps](#maps)). Each is a versioned release
built from one GBIF download with its own DOI.

**Basins.** HydroBASINS polygons at three levels (3, 6 and 8) switch automatically as you zoom. They are shaded by
record or species counts, or by BasinATLAS environment values (climate, forest cover, elevation and others). Clicking a
basin opens its species list, climate profile, nearby basins and a printable basin report.

**Records.** Record dots are coloured by family (the default when a map has several), by genus or in one colour, with a
clickable key that shows one group at a time. Zoomed out, dots sit on a real record, not on a grid centre. Each record
shows its GBIF details, a **confidence label** (high, medium or low, with the reasons: location uncertainty, distance
moved into a basin, GBIF quality flags, date) and, when the record has one, a **photo** with its credit and licence.

**Search.** One box finds a species, genus or family, and species names open **species pages**: basins (with names and
countries), countries, photos, a range check and a full printable report. A second box searches the **locality text**
publishers wrote on records (for example "Cap Esterias" or a collector's field number), including records without
coordinates that can then be placed.

**Your localities.** People can upload their own locality lists to see which basin each falls in, fix positions, and
export the result as CSV or a Darwin Core Archive.

**Observations.** Signed-in contributors (ORCID) submit observations with photos. Reviewers approve them, and approved
records are published to GBIF as a Darwin Core Archive (see [Accounts](#accounts-and-spam-protection) and
[Publishing to GBIF](#publishing-to-gbif-and-backups)).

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
- **Photos:** images attached to GBIF records, shown through GBIF's image cache, each under its own licence.

Each build applies the same rules, and every count they produce is in the release information and on the map's
Provenance card ("What this map leaves out"):

| Rule | What it does |
|---|---|
| Records in a basin | A record counts in the basin its coordinates fall in. Rivers, lakes, lagoons and estuaries are all inside basins. |
| On land, just outside | Records on land within 2 km of a basin are counted in it. Farther ones stay on the map as dots outside every basin. |
| Islands | Records on islands HydroBASINS does not cover (Hawaii, Réunion and others) are counted in stand-in basins drawn from the coastline. |
| At sea | Records at sea are never moved into a basin. Those farther from shore than the map's limit are left out: 1 km by default, 10 km for killifish, whose brackish species live in bays and lagoons. |
| Fossils | Records from paleontology collections are left out (`data-pipeline/exclusions.py`). |
| Sensitive species | Threatened and traded species can be shown at basin level only (Stage 18). |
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
| `willamette` | Willamette Basin, all species (the early pilot) | everything in one US basin |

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

Map data is built by GitHub Actions, not on your computer.

1. **Build:** Actions → **Build data release** → Run workflow. Usual settings: use workflow from `staging`; a new
   version (e.g. `v0.1.1-cichlidae`); the map's id in **dataset**; taxonomy `col`; HydroBASINS level `6`, region `all`,
   extra levels `3 8`; BasinATLAS ticked; basin max zoom `7`; target `staging`; publish ticked. A global build takes a
   few hours (GBIF download, then tiling). The run summary shows the counts, what was left out and any record-drop
   warnings.
2. **Check:** `python3 scripts/check_release.py` reads every map on staging the way the site does: tiles, basin files
   against their checksums, species index, locality search, alerts and embedding. It also flags what to look at (too
   many records left out at sea, record drops, features missing until a rebuild) and exits with an error if anything
   failed. Add `--dataset cichlidae` for one map or `--site https://basinmap.org` for production.
3. **Production:** run the same build with use workflow from `main` and target `production`.

Other workflows:

- **Switch live release:** points a map at a release already in the bucket, without rebuilding (also how to roll back).
- **Scheduled GBIF refresh:** checks each map in `data-pipeline/refresh.json` against GBIF monthly and starts a staging
  build when GBIF has changed enough. It never builds or switches production.
- **Nightly D1 backup:** see [Backups](#nightly-d1-backups).

---

## Shipping code changes

Work on the `staging` branch. Two scripts do the git steps:

```bash
bash scripts/ship.sh "Describe the change"   # build, run every test, commit everything, push to staging
python3 scripts/check_release.py             # optional: check staging's maps
bash scripts/promote.sh                      # show what will go live, ask, merge staging into main and push
```

`ship.sh` stages everything (`git add -A`), so check `git status` for stray files first. Pushing to `staging` or `main`
runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests, `tsc`, the front-end build, D1 migrations
and `wrangler deploy`.

Workflow files live in `.github/workflows/`, with copies in `ops/github-workflows/`: keep both the same. Coding tools
may only be able to edit the `ops/` copy, so after such a change copy it across before shipping:
`cp ops/github-workflows/build-release.yml .github/workflows/build-release.yml`.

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
   `scripts/build_dist.py` strips the TypeScript types into plain ES modules in `dist/`, so there is no bundler.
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
├── data-pipeline/              # Python release builder (standard library only; README.md inside)
│   ├── datasets/               # one definition per map
│   ├── queries/                # GBIF download queries
│   ├── ingest_gbif_download.py # GBIF download → basins, tiles, indexes, release information
│   ├── release_tiling.py, pmtiles_writer.py   # vector tiles and PMTiles archives
│   ├── hydrobasins.py, hydroatlas.py, basin_levels.py, landmask.py, coastal.py
│   ├── taxonomy.py, col_taxonomy.py           # species index from the Catalogue of Life
│   ├── locality_index.py, alerts.py, spread.py, network.py, countries.py, sensitive.py, griis.py
│   ├── exclusions.py, record_drops.py, release_summary.py, publish_release.py, refresh_plan.py
│   └── tests/
├── integrations/wordpress/     # the WordPress plugin and its test checklist
├── migrations/                 # D1 schema (0001 to 0004)
├── public-r2/                  # small demo release for local development
├── scripts/
│   ├── ship.sh, promote.sh     # ship to staging; promote to production
│   ├── check_release.py        # check a site's live maps
│   ├── build_dist.py           # front-end build (also zips the WordPress plugin)
│   ├── dev_server.py           # local server with the demo release and a local API
│   ├── backend_engine.py, export_dwca.py, backup_restore_check.py, d1.sh
├── src/
│   ├── frontend/               # app.ts plus one module per feature (dotcolor, photos, locsearch, confidence,
│   │                           #   panels, leftout, embed, fullreport, tour, …), index.html, embed.html, styles.css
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

The front-end build strips types without a compiler, so some TypeScript is not allowed in `src/frontend/`. AGENTS.md
lists the restrictions (for example: no `!` non-null assertions, no classes, no function-typed parameters).

---

## Accounts and spam protection

Contributors and reviewers sign in with **ORCID**; their ORCID iD becomes Darwin Core `recordedByID` (and
`identifiedByID` when a reviewer re-identifies a record). Sessions are stored in D1 and carried in an
`HttpOnly; Secure; SameSite=Lax` cookie. Submissions are protected by **Cloudflare Turnstile**, idempotency keys, a
30-per-hour limit and a cap of 10 photos of 15 MiB each.

One-time setup per environment (these are secrets: never commit them, never paste them into chats):

1. **ORCID client.** Staging uses the ORCID sandbox (<https://sandbox.orcid.org/developer-tools>); production uses
   <https://orcid.org/developer-tools>. Redirect URI: `https://staging.basinmap.org/api/auth/callback` or
   `https://basinmap.org/api/auth/callback`.
2. **Turnstile.** Staging uses Cloudflare's always-pass test key. Production uses a widget for `basinmap.org`, with
   its site key in `wrangler.jsonc` → `vars.TURNSTILE_SITE_KEY` and its secret below.
3. **Secrets** (drop `--env staging` for production):
   ```bash
   npx wrangler secret put ORCID_CLIENT_ID --env staging
   npx wrangler secret put ORCID_CLIENT_SECRET --env staging
   openssl rand -base64 48 | npx wrangler secret put SESSION_SECRET --env staging
   npx wrangler secret put TURNSTILE_SECRET --env staging
   npx wrangler secret put ADMIN_ORCID_IDS --env staging          # comma-separated bare iDs
   npx wrangler secret put DATASET_CONTACT_ORCID --env staging    # dataset contact in the published EML
   ```
4. **Reviewers.** IDs in `ADMIN_ORCID_IDS` become admins at sign-in. Promote others after their first sign-in:
   ```bash
   npx wrangler d1 execute basinmap-db-staging --remote --command \
     "UPDATE users SET role = 'reviewer' WHERE orcid_id = 'https://sandbox.orcid.org/0000-0000-0000-0000'"
   ```

Until these are set, the API fails closed: sign-in returns `503 orcid_not_configured`, submissions are off, and the map
works as usual.

---

## Publishing to GBIF and backups

A daily cron (`17 10 * * *` UTC) runs `src/worker/publication.ts`:

1. Polls pending GBIF Data Validator jobs and stores the verdict.
2. Marks records GBIF has indexed from our dataset (`GBIF_DATASET_KEY`) as `indexed_by_gbif`.
3. Rebuilds the Darwin Core Archive from approved records with a compatible licence (CC BY 4.0 dataset: CC BY 4.0 and
   CC0 records), only when the content changed: `/exports/archive/<export_id>.zip`, `/exports/dwca-latest.zip` and
   `/exports/eml.xml`. Records no longer approved are withdrawn and logged.
4. Sends the new archive to the GBIF Data Validator and asks GBIF to crawl the dataset.
5. Writes `/exports/status.json` and logs the run in `publication_runs`.

Staging targets `api.gbif-uat.org`, production `api.gbif.org`. Admins can start a run (`POST
/api/admin/publication/run`, `{"force": true}` to rebuild anyway). Run history is at `GET
/api/admin/publication/status`.

The GBIF bot account (`GBIF_USER`, `GBIF_PWD`, set with `wrangler secret put`) should be a dedicated account. Without
it, the archive is still built and served, and the validator and crawl steps are skipped. After GBIF registers the
dataset, set `GBIF_DATASET_KEY` in `wrangler.jsonc`. `python3 scripts/export_dwca.py` runs the same steps locally
(`run`, `export`, `validate-gbif --wait`, `reconcile`, `register-uat`).

Cron triggers need the Cloudflare account to have a `workers.dev` subdomain (open **Workers & Pages** once), even
though this Worker keeps `"workers_dev": false`.

### Nightly D1 backups

`.github/workflows/d1-backup.yml` runs at 11:47 UTC. It exports the database, test-restores it
(`scripts/backup_restore_check.py`), compresses and encrypts it with [age](https://age-encryption.org), and keeps it
as a workflow artifact: daily for 7 days, weekly for 28, monthly for 90. It can also copy it to S3-compatible storage.

```bash
age-keygen -o basinmap-backup.key                      # keep the private key offline
gh secret set BACKUP_AGE_RECIPIENT --body "age1..."    # the public key age-keygen printed
# optional off-site copy: BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY
```

To restore:

```bash
age -d -i basinmap-backup.key basinmap-db-<stamp>.sql.gz.age | gunzip > restore.sql
python3 scripts/backup_restore_check.py restore.sql
npx wrangler d1 execute basinmap-db-restore --remote --file restore.sql   # into a NEW database, then rebind
```

---

## Status (December 2026)

- **Live on staging:** all features above and six maps. Killifish, cichlids and the invasive watch list are on the
  current build system. Frogs and rainbowfishes are being rebuilt for the newest features. Willamette still uses the
  pilot build.
- **Production:** waiting for promotion from staging, then a production build of each map.
- **Waiting on account steps:** GBIF publisher endorsement and the bot account, registering the Darwin Core Archive
  with GBIF (then `GBIF_DATASET_KEY`), the `DATASET_CONTACT_ORCID` secret, and the backup key.
