#!/bin/sh
# Rebuilds every site, then runs the engine's and each site's Node tests. Stops with an
# error if any test fails. Run from the repository root:
#   sh scripts/test_all.sh
cd "$(dirname "$0")/.." || exit 1
set -e
node scripts/make_org_sites.mjs > /dev/null
node scripts/make_hub_site.mjs > /dev/null
failed=0
for tests in "engine/*.test.js" sites/*/; do
  echo "== $tests"
  case "$tests" in */) tests="${tests}tests/*.test.mjs" ;; esac
  # Keep the exit code: a pipe into grep would hide a failing test.
  output=$(node --test "$tests" 2>&1) || failed=1
  printf '%s\n' "$output" | grep -E "^ℹ (pass|fail)|^✖" || true
done
exit $failed
