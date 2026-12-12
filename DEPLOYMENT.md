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
  `integrations/`, `ops/`, `migrations/`, `.github/`, and Markdown files), and on anything that looks like a secret,
  archive, database, tile archive or file over 5 MB. It lists them. Delete or move them, add them to `.gitignore`, or
  ship with `--all` if they belong in the project.

It then commits every change (`git add -A`) and pushes. Pushing to `staging` or `main` runs
[.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests, `tsc`, the front-end build, D1 migrations and
`wrangler deploy`.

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
