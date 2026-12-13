#!/usr/bin/env bash
# 2026-12-13: build the USGS HUC-8 cross-reference on staging, then (after you check it and answer y) on production.
# Runs the "Build HUC-8 cross-reference" workflow (.github/workflows/build-huc8.yml) with the GitHub CLI and waits
# for each run to finish before the next. Ship and promote the code first: GitHub only knows workflows on main.
#
#   bash scripts/run_huc8.sh              staging, then asks before production
#   bash scripts/run_huc8.sh --yes        staging, then production without asking
#   bash scripts/run_huc8.sh --staging    staging only
#   bash scripts/run_huc8.sh --production production only (after checking staging)
#
# Long runs: caffeinate -i bash scripts/run_huc8.sh   (keeps the Mac awake)
set -euo pipefail
cd "$(dirname "$0")/.."

WF=build-huc8.yml
yes=0; staging_only=0; production_only=0
for arg in "$@"; do
  case "$arg" in
    --yes) yes=1 ;;
    --staging) staging_only=1 ;;
    --production) production_only=1 ;;
    *) echo "Unknown option: $arg"; exit 2 ;;
  esac
done

command -v gh >/dev/null || { echo "Needs the GitHub CLI (gh)."; exit 1; }
if ! gh workflow view "$WF" >/dev/null 2>&1; then
  echo "GitHub does not list $WF yet. Ship and promote first (bash scripts/ship.sh ... && bash scripts/promote.sh)."
  exit 1
fi

run_one() {  # run_one <target> [source]: start the workflow, find its run, wait for it; fails if the run fails
  local target="$1" source="${2:-usgs}" since id i
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  echo "==> Starting the HUC-8 build on ${target} (from ${source})"
  gh workflow run "$WF" -f target="$target" -f source="$source"
  id=""
  for i in $(seq 1 30); do  # the new run takes a few seconds to appear
    sleep 4
    id=$(gh run list --workflow "$WF" --event workflow_dispatch --limit 5 --json databaseId,createdAt \
         -q "[.[] | select(.createdAt >= \"${since}\")] | sort_by(.createdAt) | last | .databaseId // empty")
    [ -n "$id" ] && break
  done
  [ -n "$id" ] || { echo "Could not find the run that was just started. Check: gh run list --workflow $WF"; exit 1; }
  echo "    run $id: $(gh run view "$id" --json url -q .url)"
  if ! gh run watch "$id" --interval 30 --exit-status; then
    echo "!! The ${target} run failed. Log of the failed step:"
    gh run view "$id" --log-failed | tail -60 || true
    exit 1
  fi
  echo "==> ${target}: done"
}

# production copies staging's finished files (the USGS service sometimes times out; the files are the same)
if [ "$production_only" = 1 ]; then run_one production staging; exit 0; fi
run_one staging
[ "$staging_only" = 1 ] && exit 0

if [ "$yes" != 1 ]; then
  echo
  echo "Check staging now: search \"Upper Coosa\" under Search, and tick \"US watersheds (USGS HUC-8)\" under Map layers."
  printf "Build it on production too? [y/N] "
  read -r answer
  case "$answer" in
    y|Y|yes|YES) ;;
    *) echo "Stopped after staging. Later: bash scripts/run_huc8.sh --production"; exit 0 ;;
  esac
fi

run_one production staging
echo "All done: HUC-8 cross-reference on staging and production."
