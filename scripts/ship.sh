#!/usr/bin/env bash
# One-command "test, commit and push to staging".
#   bash scripts/ship.sh "Describe the change"
#   bash scripts/ship.sh --all "Describe the change"   # also ship new files the safety check stopped on
#   bash scripts/ship.sh --check                       # only the workflow and new-file checks (no tests, no commit)
#
# 2026-12-11: before testing it
#   1. syncs the workflows kept in two places (ops/github-workflows/ and .github/workflows/): the copy that was
#      edited since the last commit is copied over the other; it stops if both were edited differently;
#   2. stops on new files outside the project's usual folders, or that look like secrets, archives, databases,
#      large data (over 5 MB) or macOS/iCloud duplicates ("name 2.py"), listing them, unless --all is given.
set -euo pipefail
cd "$(dirname "$0")/.."

all=0; check_only=0; msg=""
for arg in "$@"; do
  case "$arg" in
    --all) all=1 ;;
    --check) check_only=1 ;;
    *) msg="$arg" ;;
  esac
done
if [ -z "$msg" ] && [ "$check_only" = 0 ]; then echo 'Usage: bash scripts/ship.sh [--all] "commit message"'; exit 2; fi
if [ "$check_only" = 0 ]; then
  branch="$(git rev-parse --abbrev-ref HEAD)"
  if [ "$branch" != "staging" ]; then echo "You are on '$branch'. Run: git checkout staging"; exit 2; fi
fi

echo "==> Workflow copies (ops/github-workflows <-> .github/workflows)"
changed() {  # edited since the last commit, or not committed yet
  [ -z "$(git ls-files -- "$1")" ] && return 0
  ! git diff --quiet HEAD -- "$1"
}
for ops in ops/github-workflows/*.yml; do
  live=".github/workflows/$(basename "$ops")"
  if [ ! -e "$live" ]; then cp "$ops" "$live"; echo "    added $live"; continue; fi
  cmp -s "$ops" "$live" && continue
  if changed "$ops" && ! changed "$live"; then cp "$ops" "$live"; echo "    copied $ops -> $live"
  elif changed "$live" && ! changed "$ops"; then cp "$live" "$ops"; echo "    copied $live -> $ops"
  else
    echo "STOP: $ops and $live differ and it is not clear which is newer."
    echo "      Compare them (diff $ops $live), make them the same, then ship again."
    exit 1
  fi
done
echo "    in step"

echo "==> New files"
n=0; stray=""
while IFS= read -r f; do
  [ -z "$f" ] && continue
  case "$f" in
    src/*|tests/*|data-pipeline/*|scripts/*|integrations/*|ops/*|migrations/*|.github/*|docs/*|*.md) ok=1 ;;
    *) ok=0 ;;
  esac
  case "$f" in
    *.env|.env*|*/.env*|*.key|*.pem|*.p12|*secret*|*credential*|*.zip|*.tar|*.tgz|*.gz|*.sqlite|*.sqlite3|*.db|*.dump|*.sql.gz|*.age|*.pmtiles) ok=0 ;;
  esac
  # macOS / iCloud duplicates ("test_x 2.py", "notes copy.md") are never project files
  case "$f" in
    *" "[0-9].*|*" "[0-9]|*" "[0-9][0-9].*|*" copy."*|*" copy") ok=0 ;;
  esac
  if [ "$ok" = 1 ] && [ -f "$f" ] && [ "$(wc -c < "$f")" -gt 5242880 ]; then ok=0; fi
  if [ "$ok" = 0 ]; then n=$((n + 1)); stray="$stray      $f
"; fi
done < <(git ls-files --others --exclude-standard)
if [ "$n" -gt 0 ] && [ "$all" = 0 ]; then
  echo "STOP: these new files are outside the usual folders, or look like secrets, archives, databases, large data"
  echo "      or macOS/iCloud duplicates (\"name 2.py\"):"
  printf '%b' "$stray"
  echo "      Delete or move them (or add them to .gitignore). If they belong in the project, ship with --all."
  exit 1
fi
if [ "$n" -gt 0 ]; then echo "    shipping $n flagged file(s) because of --all"; else echo "    nothing unexpected"; fi
if [ "$check_only" = 1 ]; then echo "==> Checks passed"; exit 0; fi

echo "==> Building and testing (same checks as GitHub Actions)"
python3 scripts/build_dist.py >/dev/null
python3 -m unittest discover -s data-pipeline/tests >/dev/null 2>&1 || { echo "data-pipeline tests FAILED:"; python3 -m unittest discover -s data-pipeline/tests 2>&1 | tail -30; exit 1; }
# One known test (the local worker harness) sometimes fails on a cold first run; a second failure is real.
python3 -m unittest discover -s tests >/dev/null 2>&1 || { echo "    tests failed once; running them again"; python3 -m unittest discover -s tests >/tmp/basinmap-tests.log 2>&1 || { echo "tests FAILED:"; tail -30 /tmp/basinmap-tests.log; exit 1; }; }
npx --no-install tsc --noEmit
echo "    all checks passed"

if [ -z "$(git status --porcelain)" ]; then echo "Nothing to commit."; exit 0; fi
echo "==> Changes:"; git status --short
git add -A
git commit -q -m "$msg"
git push -q origin staging
echo "==> Pushed to staging. Deploy: https://github.com/kmur/basinmap/actions"
