# Plan: the remaining freshwater fishes, and a laptop build for the largest maps

Agreed with the owner on 2026-12-14. Not started. Nothing here deletes data already uploaded.

## Why

basinmap.org maps about 8 million GBIF records today. Compared with the Catalogue of Life (COL) fish taxonomy,
the groups still missing that live in fresh water (or move between rivers and the sea) hold about 21 million more
records, counted with basinmap's own download filters (December 2026):

| Group | Records | Notes |
|---|---|---|
| Cypriniformes | 9.91 M | Cyprinidae 7.54 M (COL keeps it as one family of 3,708 species), Gobionidae 1.07 M, Nemacheilidae 0.76 M, Catostomidae 0.24 M, Tincidae 0.14 M, Cobitidae 0.14 M |
| Salmonidae | 6.95 M | all of Salmoniformes; an upper bound, since at-sea records are dropped |
| Anguillidae | 1.26 M | freshwater eels |
| Gasterosteidae, Osmeridae, Moronidae, Eleotridae, Atherinopsidae, Percichthyidae | 0.18–0.40 M each | |
| Smaller groups | about 0.17 M | Terapontidae, Latidae, Percopsiformes, Synbranchiformes, Hiodontiformes, Gonorynchiformes, remaining Anabantiformes |
| Mixed families, freshwater species only | about 1–2 M (guess) | Cottidae, Gobiidae, Sciaenidae, Mugilidae, Alosidae, Dorosomatidae, burbot and other freshwater species of mostly marine families |

Truly marine and pelagic groups (cods, herrings, flatfishes, jacks, tunas, lanternfishes) stay out, apart from
their freshwater species through the freshwater-species-only map type.

## Principles

- Taxonomy stays whole: every map is one COL family or order, never split by region or genus group for build
  reasons. Visitors cannot tell how a map was built.
- No deletion of uploaded data until every stage is done and the data is shown to be redundant; then only with a
  dry-run report the owner approves, production and staging separately.
- GitHub Actions for small maps (up to about 1.5 M records, the size proven by the catfish map); the laptop only
  for maps too large for it (Cyprinidae, Salmonidae).
- Staging first; the owner promotes as now.
- The laptop must stay usable while the build runs, and no build data may live in iCloud.

## Limits that matter

- Uploads: Wrangler uploads files up to 300 MiB, so the build caps tile archives at 290 MB and splits them
  (already done). R2 itself takes 5 GiB in one request or more with multipart uploads, which also resume.
- Memory: the build holds every record in memory today; catfish (1.4 M records) is the largest built so far.
- Time: GitHub-hosted jobs stop after 6 hours.
- Cost (December 2026): R2 holds 29 GB (production, 1.17 M objects) and 44 GB (staging, 1.77 M objects). The
  period's bill ($9.00) was for writes (Class A operations, 2.96 M), not storage. Each build uploads one file per
  river basin (about 16,000 for catfish) to each environment. Old map versions are never removed from R2: the
  cleanup in publish_release.py works only on a local folder and no workflow runs it.

## Estimates (revised 2026-12-14 from the stage 0 inventory)

- Today a map costs about 700 MB and 33,000 files plus about 330 bytes per record (catfish: 1.4 M records,
  1.16 GB). Without the shared base, the new fishes (about 25 maps) would add about 24 GB per environment and
  about $15 of writes per full round.
- With the shared base: about 50–70 MB for a small map plus about 330 bytes per record; roughly 4–8 GB per
  environment for all new maps plus the base (about 650 MB) once; writes well under $1 per full round.
- Storage stays far below $2–3 a month either way; the base matters mostly for writes, upload time and build
  memory.

## Stages

### 0. Measure (read-only)

- List R2 by map and version in both buckets: size and object count of each version, which versions the manifests
  point to, which older ones remain.
- Build the catfish map on the laptop to record peak memory, time and disk.
- Output: a short report. Nothing changes on R2.
- Tool (2026-12-14): the "Measure R2 (read-only)" workflow (`ops/github-workflows/measure-r2.yml`) runs
  `data-pipeline/r2_inventory.py` on both buckets: GET requests only. Its summary page and the `r2-inventory`
  artifact (kept 90 days) give size and object counts per map and version, marked current, previous or
  unreferenced (no manifest points to it), and everything outside the release folders by prefix.

### 1. Shared basin base (no deletion) — revised 2026-12-14 after stage 0

- Stage 0 found that each map is about 700 MB and 33,000 files whatever its size, because every build writes the
  whole world's basin polygons, climate values and per-basin files again (galaxiids: 717 MB, of which about 46 MB
  are galaxiid records). Measured: production 28.9 GB, staging 43.7 GB; versions no manifest points to 9.1 GB
  and 21.3 GB (most of it old versions of the main map), kept until stage 7.
- Design: `docs/shared-base-design.md`. One shared base per HydroBASINS/HydroATLAS version (polygons, climate,
  environment files, river network) at `base/<id>/`; each new map carries only basins with records and its own
  record data, and names its base. The site draws both; old maps are drawn exactly as today.
- Also: uploads skip files R2 already has with the same checksum.
- Existing maps are not converted; they move to the base only when next rebuilt.

### 2. Small family maps (GitHub Actions)

- One map definition per family, each up to about 1.5 M records: Gobionidae, Nemacheilidae, Catostomidae,
  Cobitidae with Tincidae, Anguillidae, Gasterosteidae, Osmeridae, Moronidae, Percichthyidae, Eleotridae,
  Atherinopsidae, Terapontidae with Latidae, Percopsiformes, Synbranchiformes, Hiodontiformes, Gonorynchiformes,
  the remaining Anabantiformes families.
- One or two at a time, staging first, owner check before promotion. About 5.4 M records, about 2.3 GB per
  environment.

### 3. Freshwater-species-only maps (GitHub Actions)

- New map type: the species of a family that COL flags as freshwater (the taxonomy pack already stores COL's
  environment flags). The build's offshore cut (10 km) drops at-sea records of fishes that move between rivers and
  the sea.
- First: Cottidae, Gobiidae, Sciaenidae, Mugilidae, Alosidae, Dorosomatidae, and the freshwater species of mostly
  marine families (burbot among them). Each map says it covers freshwater species only.

### 4. Laptop runner (resumable)

- A queue of jobs, one map each, through steps: request the GBIF download (key saved at once), wait, download
  (resumes, checks size and checksum), build in stages, upload (skips files R2 has, multipart for big ones),
  publish to staging only after every file is up.
- Each step counts as done only when its output is fully written (temporary name, then rename). Closing the lid
  or losing the connection at any point is safe; a restart begins at the first unfinished step.
- State in one small file per job, a lock against two copies; a status command and a log.
- Started by macOS launchd at login and hourly; waits while offline.
- Keeps the MacBook usable (MacBook Pro M5, 24 GB):
  - background priority (`taskpolicy -b`, `nice`): efficiency cores, throttled disk;
  - one job at a time, one build process;
  - memory ceiling 8 GB; pauses when macOS reports high memory pressure; a build stage that goes over is stopped
    and retried in smaller pieces;
  - runs only on mains power; optional pause while the owner is using the Mac;
  - keeps the Mac awake only during a step and never stops sleep on lid close;
  - pauses below 30 GB free disk (about 100 GB free today); each map's downloads and working files are removed
    once it is safely on R2 (peak about 25 GB for the largest map).
- Keeps data out of iCloud:
  - work folder `~/basinmap-work`, outside Desktop, Documents and iCloud Drive (the repo moved to
    `~/Projects/Ebbe Nielsen` on 2026-12-14 for the same reason);
  - the runner refuses to start if its work folder is inside Desktop, Documents or iCloud Drive, or if any file
    it needs is an iCloud placeholder, and says which;
  - work folder excluded from Spotlight; optionally from Time Machine.
- R2 credentials: an API token the owner creates in Cloudflare, kept in the macOS Keychain, never in the repo or
  in a chat.
- First test: rebuild the catfish map and compare with the published one.

### 5. Region-by-region build (laptop)

- The build takes one HydroBASINS region at a time (9 regions), saves each region's results to disk, and a merge
  step makes one map: memory follows the largest region, not the whole map.
- Region pieces are sized to stay under the memory ceiling; a region near it is split further.
- First check: a region-by-region catfish build must match the published map.

### 6. Large maps (laptop)

- Salmonidae first (at most about 7 M records, 1.5–2 GB per environment), then Cyprinidae (7.5 M records, about
  2.1 GB per environment). Staging, owner check, promotion.
- 2026-12-15: first, a trial on GitHub Actions, not published: Salmonidae (`data-pipeline/datasets/salmonidae.json`,
  COL FWM, 6.94 M records counted with the build's filters: Europe 4.83 M, North America 1.89 M; 2.1 M machine
  observations). "Build data release" has a `max_records` input for a download over 2 million; with it the run frees
  about 25 GB of runner disk, and every run now ends with "Resources used" (peak memory of the build, wall time,
  memory and free disk every minute). Freshwater eels (1.26 M) took 66 minutes on staging, uploads included. If the
  trial fits (16 GB runner, 340 minutes), Salmonidae can be published from Actions with its GBIF download key and
  the laptop runner waits for Cyprinidae; if not, the summary gives the memory and time the laptop build must plan
  for, and the download (with its DOI) is reused there.
- Trial 1 (2026-12-16, run 49717341117): GBIF prepared download 0004206-261214114630708 (6,934,928 records) in
  18 minutes, fetched in 1.5. The build kept 6,860,454 records (74,474 at sea beyond 10 km left out; 380,350
  outside basins; 8,026 flagged as far from their species' other records) and finished basin assignment (36 min),
  far-record flags (6.5 min), country (13 min) and state counts (2 min); 3 minutes later GitHub lost the runner
  (out of memory, 16 GB), 61 minutes into the build. Trial 2 reuses the download key, adds 24 GB of swap, and logs
  memory and swap every minute in the build step's own log (`[resources]` lines).
- Trial 2 (2026-12-16, run 49821822999, 24 GB of swap): succeeded in 2 h 10 min without publishing (release
  artifact 421 MB). Peak use about 28 GB: all 16 GB of memory plus 12.3 GB of swap. So Salmonidae builds on
  GitHub Actions; the laptop runner is not needed for it. Published to staging by run 49871207494 with the same
  download key.
- Cyprinidae next, the same way: `data-pipeline/datasets/cyprinidae.json` (COL KV2GM, 7,536,678 records counted
  with the build's filters, Europe 5.81 M, North America 1.05 M, Asia 0.48 M; COL keeps the leuciscine minnows in
  Cyprinidae, its Leuciscidae holds no species). Expected peak about 30–31 GB, so swap is now 32 GB (48 GB in
  all). The laptop build (stages 4–5) would need the same 28–31 GB, far over its 8 GB ceiling, so it is parked:
  only needed if a map outgrows GitHub Actions with swap.

### 7. Review, then any cleanup (owner approval only)

- Repeat the stage 0 listing.
- Redundant means: no manifest points to the version, and it is neither the current nor the previous version of
  its map. Everything else stays.
- A dry-run report lists what would go, the space freed and the monthly saving. Nothing is deleted without the
  owner's explicit approval, production and staging separately.

## Roadmap: more basin detail at high zoom (possible, not scheduled)

Added 2026-12-15 at the owner's request. Basin tiles stop adding detail at their last zoom (small catchments,
Level 8: zoom 9; sub-basins, Level 6: zoom 10); zoomed in further, MapLibre stretches the last tiles, so edges
look cut straight. The front end now draws each tile archive only within its own zooms and fades outlines past a
level's last zoom (AGENTS.md, "Basin outlines"), which hides most of it. The real fix is tiles one or two zooms
deeper for Level 8 (and Level 6 where a map has no Level 8), with simplification matched to each zoom.

- Where: in the next shared base version (a new base id; a base is immutable), so every map built on it gets the
  detail without storing it again. Maps move to the new base when they are next rebuilt.
- Cost to measure first: each extra zoom roughly multiplies a level's tile count by four in dense regions; Level 8
  is already about 285 MB per map without the base. Build a test base with Level 8 to zoom 10 and 11, compare size
  and the look at zoom 11 to 13, then decide.
- Nothing already uploaded changes or is deleted.

## Roadmap: nested basin borders from one geometry (owner wants this; with the item above)

Added 2026-12-15. The site now draws the coarser levels' borders darker over the finer level (front-end version),
but each level's tiles are simplified separately, so the same border can sit a few pixels apart in different levels.
The clean version: when the next shared base is built, derive one set of border lines from the Level 8 polygons and
tag each segment with the coarsest level it separates (3, 6 or 8; coastlines and island edges tagged as such), tile
it as one line layer (`borders`), and let the site style it by that tag (Level 3 bold, 6 medium, 8 light). Lines then
always coincide, the parent-outline layers go, and the border tiles are small (each edge stored once). Build and
measure it together with the deeper Level 8 tiles, in a test base first.

## Roadmap: after the fishes (owner, 2026-12-15)

Start once the fish families above are done (small families, freshwater-species-only maps, Salmonidae, Cyprinidae).

### Clawed frogs and Surinam toads (Pipidae)

- One family map, theme Amphibians: Catalogue of Life ID `625NM` (Pipidae Gray, 1825; order Anura), about 40
  species: Pipa in the Amazon, Orinoco, Guiana and coastal Brazilian rivers; Xenopus, Hymenochirus and
  Pseudhymenochirus in sub-Saharan Africa. Fully aquatic frogs that spread along rivers and floodplains, so their
  ranges follow watersheds as fishes' do.
- Definition `data-pipeline/datasets/pipidae.json`, title "Clawed frogs and Surinam toads (Pipidae)", usual
  settings (offshore 10 km, land snap 2 km), built on the shared base. Small and quick.
- Notes from the evaluation: introduced Xenopus laevis records are told apart by their publishers' statements and
  the far-records check, not by GRIIS (country-level only, never marks a basin); public GBIF records stay mapped;
  threatened Xenopus get the Sensitive badge automatically from IUCN; laboratory and pet-trade records are expected
  and are flagged, not removed.

### Story: the African clawed frog (Xenopus laevis)

- Group "Where did it come from?". Draft outline (to write once the Pipidae map is live, checking each fact and
  record against the map and sources first):
  1. Native range: Xenopus laevis across southern Africa's basins, coloured by annual air temperature.
  2. Why it travelled: from the 1930s it was shipped worldwide for pregnancy testing and later as a laboratory
     animal, then through the pet trade; released and escaped frogs founded wild populations.
  3. Established populations: California, central Chile, western France and other places (step to each with
     records stated as introduced).
  4. Climate match from its native region (climatematch.ts): Mediterranean-climate regions score high, which is
     where it established.
  5. Why it matters: a predator and competitor of native amphibians, and a carrier of the chytrid fungus
     (Batrachochytrium dendrobatidis) that has driven amphibian declines worldwide.
  6. Hand over: Downstream basins at risk from the introduced records, and the record filters to show only stated
     introductions.

## Roadmap: warm water in winter (owner, 2026-12-15)

Shared reference layers under `releases/`, like HUC-8 (not the shared base, which holds only basin data that
does not change). Labels stay factual: what was listed, measured or reported, never "refuge" or "refugia".

1. **Hydrothermal springs (built 2026-12-15).** NOAA 1980 Thermal Springs List for the United States (PANGAEA,
   CC BY 4.0) and OpenStreetMap hot springs (ODbL), kept apart. `data-pipeline/springs.py`, workflow "Build
   thermal springs", front end `springs.ts`. Run on staging, check, then production with source=staging.
2. **Springs with measured water temperature (US; built 2026-12-15, a third source in the same file).** USGS spring sites with logged water temperature
   (public domain): the median and coldest recorded month, as a third source in the same file. Fills the gap the
   NOAA list leaves: Barton, San Marcos and Comal (Edwards Aquifer, Texas) and the Floridan Aquifer springs
   (Blue Spring, Silver, Wekiwa, Alexander, Juniper, Salt) are not in it. Confirm USGS's current water-data API
   first (the legacy NWIS services are being retired). Stories once live: the Edwards Aquifer springs (annual
   against January mean air temperature, with the records stated as introduced), and a Nevada warm springs story.
   Skip OSM natural=spring and place-name lists (no temperatures, mostly seeps) and the Springs Stewardship
   Institute database (not openly downloadable as far as checked).
3. **Parked (owner, 2026-12-15): not before the Ebbe Nielsen submission (June 2027).** A power-plant layer is
   US-only infrastructure on a global atlas, needs a yearly refresh, and matters for a handful of reservoirs.
   Meanwhile a story that needs one says it in its caption: one sentence with a source (for example, that Lake
   Braunig near San Antonio is a power-plant cooling reservoir), no new layer. Notes kept for later:
   **Power plants cooled by a lake, river or pond (US).** EIA-860 (public domain), cooling
   equipment table: cooling types OC (once through with cooling pond), ON (once through without), RC
   (recirculating with pond or canal) and HRC (pond hybrid); leave out OS (once through, saline: coastal, warms the
   sea, not a basin) and the tower types (RF, RI, RN). Plant coordinates from the plant table; the receiving water
   as EIA names it; operating status, with recently retired plants in grey and the year they closed; the EIA data
   year on every label. Toggle "Power plants cooled by a lake, river or pond (EIA-860, <year> data)", popup (plant,
   cooling type, receiving water, status, data year), basin-card line ("Power plant warm-water outflow: N
   plants"). Not used: the USGS HUC-12 heat model (modelled, one past year) and Global Energy Monitor (cooling
   fields not confirmed). Check each example before use (Braunig and Calaveras near San Antonio are cooling
   reservoirs; Richland-Chambers is not). A possible story: tilapias in Texas cooling lakes, once sources for the
   fish side are checked; the claim that populations collapse after a plant closes needs a published source.
