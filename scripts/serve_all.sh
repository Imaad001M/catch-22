#!/bin/sh
# Serves the Catch-22 site and the four organisation sites on this machine, each on its
# own port, so each is its own origin and Catch-22 shows a consent card before it asks one.
# Run from the repository root:  sh scripts/serve_all.sh   (Ctrl+C stops all five.)
# Logs of each site's requests go to logs/, without keys or cookie values.
cd "$(dirname "$0")/.." || exit 1
mkdir -p logs
trap 'kill 0' INT TERM EXIT
node kit/scripts/serve_site.mjs sites/catch22 --port 8080 --log logs/catch22.jsonl &
port=8081
for site in larkspur_bank tidewell_lettings bramble_mobile ashgrove_university; do
  node kit/scripts/serve_site.mjs "sites/$site" --port "$port" --log "logs/$site.jsonl" &
  port=$((port + 1))
done
wait
