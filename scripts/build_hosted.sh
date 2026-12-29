#!/bin/sh
# Builds the five sites for hosting on Vercel, in dist/. The sites/ folder keeps its local
# addresses, so local tests never call the hosted sites.
# Run from the repository root:  sh scripts/build_hosted.sh catch22
# The word is the start of every address: catch22-hub, catch22-larkspur-bank and so on.
# Add --deploy to publish them with the Vercel account you are signed in to.
set -e
cd "$(dirname "$0")/.."
prefix=$1
case $prefix in ""|-*|*[!a-z0-9-]*) echo "Usage: sh scripts/build_hosted.sh <prefix> [--deploy]"; exit 1 ;; esac
# Vercel remembers each project in a .vercel folder. Start clean, so none is reused by mistake.
rm -rf dist
mkdir dist
cp -R design engine kit orgs scripts sites package.json dist/
node -e '
const fs = require("node:fs");
for (const file of fs.readdirSync("dist/orgs")) {
  const org = JSON.parse(fs.readFileSync(`dist/orgs/${file}`, "utf8"));
  org.origin = `https://${process.argv[1]}-${org.network.replaceAll("_", "-")}.vercel.app`;
  fs.writeFileSync(`dist/orgs/${file}`, JSON.stringify(org, null, 2));
}' "$prefix"
sh dist/scripts/test_all.sh
for site in dist/sites/*; do
  rm -rf "$site/tests"
  # The headers "Static hosting" in kit/references/bundle_and_hosting.md asks for.
  node -e '
const headers = (source, key, value) => ({ source, headers: [{ key, value }] });
const open = (source) => headers(source, "Access-Control-Allow-Origin", "*");
const name = process.argv[1].split("/").at(-1);
require("node:fs").writeFileSync(`${process.argv[1]}/vercel.json`, JSON.stringify({ headers: [
  ...["agent-manifest.json", `${name}.network.json`, "links.json", "agent-mcp.json"].map((file) => open(`/${file}`)),
  headers("/runtime/sandbox-worker.js", "Content-Security-Policy", "default-src '\''none'\''; script-src blob:; connect-src '\''none'\''; worker-src '\''none'\''"),
] }, null, 2));' "$site"
done
if grep -rln "127\.0\.0\.1:80" dist/sites --include='*.json' --include='*.html' --include='*.hocon' --exclude-dir=runtime; then
  echo "A local address is left in the files above."; exit 1
fi
echo "Built dist/sites for https://$prefix-*.vercel.app"
[ "$2" = "--deploy" ] || exit 0
for site in larkspur_bank tidewell_lettings bramble_mobile ashgrove_university catch22; do
  project="$prefix-$(echo "$site" | sed 's/^catch22$/hub/; s/_/-/g')"
  vercel link --yes --cwd "dist/sites/$site" --project "$project"
  vercel deploy --prod --yes --cwd "dist/sites/$site"
done
echo "Submit https://$prefix-hub.vercel.app/ after the organisers' checker passes on it."
