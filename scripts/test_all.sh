#!/bin/sh
# Rebuilds every site, then runs each site's Node tests. Run from the repository root:
#   sh scripts/test_all.sh
cd "$(dirname "$0")/.." || exit 1
set -e
node scripts/make_org_sites.mjs > /dev/null
node scripts/make_hub_site.mjs > /dev/null
for site in sites/*/; do
  echo "== $site"
  node --test "${site}tests/*.test.mjs" 2>&1 | grep -E "^ℹ (pass|fail)|^✖"
done
