#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
catalog=$(cd "${1:?Pass a scryhat-mc-mods checkout}" && pwd)
test -f "$catalog/scripts/build-site.mjs"
node scripts/catalog.mjs "$catalog"
cd "$catalog"
node scripts/build-site.mjs
