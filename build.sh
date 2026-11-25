#!/bin/sh
# Build: bundles src/ into dist/app.js (React is loaded from cdnjs as a global).
set -e
cd "$(dirname "$0")"
mkdir -p dist
ESBUILD=${ESBUILD:-/opt/npm-tools/node_modules/.bin/esbuild}
$ESBUILD src/ui/main.jsx --bundle --format=iife --target=es2020 --jsx-factory=React.createElement --jsx-fragment=React.Fragment --minify-whitespace --minify-syntax --outfile=dist/app.js --log-level=warning
cp src/index.html dist/index.html
# Standalone page for running outside claude.ai (adds the document head the artifact host normally provides)
{ printf '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>'; cat src/index.html; printf '</body></html>'; } > dist/local.html; cp src/manifest.json src/icon.svg dist/
ls -la dist
