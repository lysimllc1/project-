#!/bin/sh
# Build the single-file game into dist/ (see tools/build.mjs).
set -e
cd "$(dirname "$0")"
node tools/build.mjs
