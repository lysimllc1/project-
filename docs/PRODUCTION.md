# Production site — do not change from 4.0 work

The live game is `index.html` at the root of `main` in `lysimllc1/project-`, served by GitHub Pages.
4.0 work happens on `develop-4.0`; `main` is never pushed to from this work.

- SHA-256 of the production file: see `PRODUCTION_SHA256SUMS`. CI fails if `index.html` on this branch differs,
  so a merge can never replace the live game by accident.
- Version identified (tools/compare-bundles.mjs, 2026-11-25): **not 3.4.1**. It is 3.3 plus an early version of
  the translation layer (live translation in Messages, chat and notifications). It has no road atlas (Leaflet),
  no Load Board mentor, no portraits, no voice and no AI server settings; those are in 3.4.1 only.
  It still links `manifest.json` and `icon.svg`, which are not in the repository (harmless 404s).
- The browser tests are run against it in CI (characterization, informational) to show where it differs.

Preview of 4.0 runs in a separate repository (`lysimllc1/dispatchsim-preview`), see GITHUB_SETUP.md.
