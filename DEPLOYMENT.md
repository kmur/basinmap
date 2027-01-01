# Deploying and running basinmap.org

The operator's guide: shipping code, building map data, one-time account and secret setup, publishing to GBIF, and
backups. For what the site does and how it is built, see the [README](README.md); for every rule and decision, see
[AGENTS.md](AGENTS.md).

Never commit secrets and never paste them into chats or issues. `wrangler secret put` and `gh secret set` prompt for
the value.

---

## Shipping code changes

Work on the `staging` branch:

```bash
bash scripts/ship.sh "Describe the change"   # checks, build, every test, then commit and push to staging
python3 scripts/check_release.py             # check staging's maps (optional, and before every promotion)
bash scripts/promote.sh                      # show what will go live, ask, merge staging into main and push
```

Before it builds and tests, `ship.sh` runs two safety checks (`bash scripts/ship.sh --check` runs only these):

- **Workflow copies.** The workflows live in `.github/workflows/` with copies in `ops/github-workflows/` (coding tools
  can often edit only the `ops/` copy). The copy edited since the last commit is copied over the other. If both were
  edited differently, it stops and asks you to make them the same.
- **New files.** It stops on new files outside the usual folders (`src/`, `tests/`, `data-pipeline/`, `scripts/`,
  `integrations/`, `ops/`, `migrations/`, `.github/`, `docs/`, and Markdown files), and on anything that looks like a secret,
  archive, database, tile archive or file over 5 MB. It lists them. Delete or move them, add them to `.gitignore`, or
  ship with `--all` if they belong in the project.

It then commits every change (`git add -A`) and pushes. Pushing to `staging` or `main` runs
[.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests, `tsc`, the front-end build, D1 migrations and
`wrangler deploy`.

---

## Launch day: promoting to production

Production runs the code on `main` and its own copy of the map data. A production build that is published goes live
as soon as it finishes, so promote the code first, then build the maps.

**1. Staging is final.** Every map you will copy must be built on the current system with its current definition.
`python3 scripts/production_plan.py` (step 4) lists anything that is not. Then:

```bash
python3 scripts/check_release.py      # 0 failed; read any warnings
```

Read each new build's run summary: what was left out at sea, and the record-drop table.

**2. Click through staging** (a few minutes):

- Killifish, zoomed out over the Gulf of Guinea: dots coloured by family, with a key.
- Basin colouring set to "Precipitation, annual", over South America: every basin tinted.
- Search a species (e.g. *Aphyosemion australe*), then open its species page and its full report.
- Find a locality: "Cap Esterias".
- Provenance card: "What this map leaves out" and **Cite this map**.
- Share view → copy the embed code into a test page, or open `/?embed=1`.
- Switch to each map in the dataset menu.

**3. Promote the code.**

```bash
bash scripts/promote.sh               # lists the commits, asks, merges staging into main and pushes
```

Wait for the **Deploy** run on `main` to finish (Actions). basinmap.org now runs the new code on its old data. Maps
that have no production release yet do not appear in its dataset menu.

**4. Build each map for production** from the release checked on staging:

```bash
python3 scripts/production_plan.py    # settings and a gh command per map; exits with an error if a map is not ready
```

It reuses each staging build's GBIF download key, so production has exactly the records checked on staging (same
DOI, no new GBIF download). `--skip id1,id2` leaves maps out. Run the builds from **use workflow
from: main** with the settings it prints, or with the `gh` commands it prints.

Start the next build only once the previous one is **running**: GitHub keeps one waiting build per target, and a new
one cancels the one waiting. Killifish takes the longest; cichlids and the invasive watch list come next.

**5. Check production.**

```bash
python3 scripts/check_release.py --site https://basinmap.org
```

Then open basinmap.org and repeat the click-through from step 2.

**Rolling back.** **Switch live release** (target production) points a map back at its previous release, which stays
in the bucket. Code: revert the commit on `main` (or on `staging`, then `promote.sh`).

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

Builds since 12 December 2026 also write the states and provinces list (Natural Earth boundaries, downloaded and
cached by the build). A map shows states only after a rebuild; `check_release.py` lists the maps still without them.
To rebuild every map from the same GBIF downloads (same DOIs), `python3 scripts/production_plan.py --rebuild` prints
the staging builds with the next version of each; after checking staging, `python3 scripts/production_plan.py` prints
the production builds that copy them. To run them one after another without starting each by hand:
`caffeinate -i python3 scripts/run_builds.py --rebuild` (staging) or `caffeinate -i python3 scripts/run_builds.py`
(production). It starts each build when the previous one has succeeded, smallest map first, and stops at the first
failure. Add `--dry-run` to see the list first. Keep the Mac awake and online while it runs.
New maps: add a definition in `data-pipeline/datasets/`, ship it, then `caffeinate -i python3 scripts/run_builds.py --new <id>,<id>`:
each gets a fresh GBIF download (version v0.1.0-<id>) and is switched live on staging. A second queue for the same site waits for the first;
staging and production queues run side by side (GitHub queues each site separately). The production run later switches maps that basinmap.org does not list yet.

Other workflows:

- **Switch live release:** points a map at a release already in the bucket, without rebuilding (also how to roll back,
  and how to bring back a retired map).
- **Retire a map:** takes a map out of the dataset menu (type its id twice). Nothing is deleted: its files stay in the
  bucket and old links open the main map. The main map cannot be retired.
- **Scheduled GBIF refresh:** once a day, looks at every map in staging's menu and starts at most one staging build, so
  that every map is rebuilt from a fresh GBIF download before its data is 120 days old. A change in GBIF's record count
  alone starts nothing. After a serious error, run it by hand with the map's id, `force` ticked and `dry_run` unticked.
  GBIF faults listed under `holds` in `data-pipeline/refresh.json` stop it while they last. It never builds or switches
  production, but a staging build of a map already in the menu goes live on staging by itself. The schedule runs the copy
  on `main`. `python3 data-pipeline/refresh_plan.py forecast` prints the coming builds.
- **Nightly D1 backup:** see [Nightly D1 backups](#nightly-d1-backups).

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
