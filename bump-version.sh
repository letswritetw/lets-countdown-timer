#!/usr/bin/env bash
# Bump the asset version after every change: the ?v= query on every CSS/JS/
# icon/manifest URL, and the service-worker cache name, so browsers and the
# installed app fetch the new files instead of a cached copy.
#   ./bump-version.sh        → current + 1
#   ./bump-version.sh 20     → set to 20
set -euo pipefail
cd "$(dirname "$0")"
cur=$(grep -o "lct-v[0-9]*" sw.js | head -n1 | tr -dc '0-9')
next=${1:-$((cur + 1))}
perl -pi -e "s/\\?v=${cur}\\b/?v=${next}/g; s/lct-v${cur}\\b/lct-v${next}/g" \
  index.html sw.js manifest.webmanifest js/*.js
echo "asset version: v${cur} → v${next}"
