#!/usr/bin/env bash
# Build the staged webOS app (scripts/build-webos.mjs), then package it as an .ipk with the webOS CLI.
# Requires Node.js with dev dependencies installed (npm ci) and the webOS CLI on PATH
# (npm install -g @webos-tools/cli; LG tests it on Node 14 and 16).
# Produces dist/dev.sauger.tv_<version>_all.ipk. No signing is needed to sideload with Developer Mode.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/dist"
STAGE_DIR="${OUT_DIR}/webos"

if ! command -v ares-package >/dev/null 2>&1; then
    echo "error: ares-package not found. Install the webOS CLI: npm install -g @webos-tools/cli" >&2
    exit 1
fi

(cd "${ROOT_DIR}" && npm run typecheck && node scripts/build-webos.mjs)

if [[ ! -f "${STAGE_DIR}/appinfo.json" ]]; then
    echo "error: missing ${STAGE_DIR}/appinfo.json after build" >&2
    exit 1
fi

rm -f "${OUT_DIR}"/*.ipk
echo "Packaging ${STAGE_DIR}..."
# The bundle is already built for Chromium 53; the CLI's own minifier would only slow packaging down.
ares-package --no-minify -o "${OUT_DIR}" "${STAGE_DIR}"

shopt -s nullglob
ipk_files=("${OUT_DIR}"/*.ipk)
if [[ ${#ipk_files[@]} -eq 0 ]]; then
    echo "error: ares-package did not produce an .ipk in ${OUT_DIR}" >&2
    exit 1
fi
for ipk in "${ipk_files[@]}"; do
    echo "IPK written: ${ipk}"
done
