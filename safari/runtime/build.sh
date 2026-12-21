#!/bin/sh
set -eu
cd "$(dirname "$0")"
bin=${ESBUILD:-../v3/node_modules/.bin/esbuild}
"$bin" page.mjs --bundle --minify --outfile="${OUT:-..}"/probe.js
"$bin" worker.mjs --bundle --minify --outfile="${OUT:-..}"/shade-worker.js
"$bin" ../v3/drive.mjs --bundle --minify --outfile="${OUT:-..}"/city.js
