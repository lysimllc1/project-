# DispatchSim 4.0 Pro — US Truck Dispatcher Career Simulator

Educational simulator. All companies, brokers, drivers, loads and documents are fictional.
Freight demand, traffic, weather, routes and ETAs in the game are simulated, not live data.

**Status:** Phase 0 of the 4.0 rebuild (branch `develop-4.0`, version 4.0.0-alpha.0).
The production site (`index.html` on `main`) is untouched by this work — see [`docs/PRODUCTION.md`](docs/PRODUCTION.md).
The 3.4.1 release used as the baseline is kept byte-for-byte in `legacy/3.4.1/`.
Phase 0 moves everything 3.4.1 added into source form and pins its behaviour with tests;
no gameplay rule has changed yet.

- What changed, test results, remaining issues: [`docs/PHASE0_REPORT.md`](docs/PHASE0_REPORT.md)
- Feature inventory (sign-off list): [`docs/FEATURE_INVENTORY.md`](docs/FEATURE_INVENTORY.md)
- Approved plan with amendments: [`docs/MIGRATION_PLAN.md`](docs/MIGRATION_PLAN.md)
- Connecting to GitHub, CI and preview: [`docs/GITHUB_SETUP.md`](docs/GITHUB_SETUP.md)

## Build and test
```
npm install                     # esbuild, playwright, acorn (pinned)
npm run build                   # → dist/DispatchSim.html (single file, same layout as 3.4.1)
npm run verify:port             # compare the script with the frozen 3.4.1 file
npm run test:engine             # node --test regression tests + engine smoke scripts
npx playwright install chromium && npm run test:e2e
```
Open `dist/DispatchSim.html` in a browser to play (needs internet for React, fonts and the road atlas;
the offline map works without it). React 18 is loaded as a global from cdnjs.

## Source layout
```
src/data/        geo (cities, simplified state borders, interstate graph), world (brokers, drivers, companies, modes),
                 events (125 scenario templates + option sets), glossary (25 terms × 12 languages), academy (lessons, quizzes, phrases, grammar)
src/engine/      util · time (clock, time zones, DST) · route (offline routing graph, tolls, POIs) · hos (FMCSA rules engine, trip planner)
                 market (load generation, competition, negotiation, feasibility) · drivers (personality & relationships) · events (event engine)
                 agents (AI agent system: offline brains + Claude phrasing provider) · docs · career (manager, discipline, reports, XP) · coach · sim (state, step, actions, saves)
src/i18n/        core (105 keys × 12 languages) · ext (extended keys: en/uk/es/ru) · index (t(), RTL, coverage)
src/ui/          store (central store, real-time loop, saves), components, pages/*, backup (save protection)
src/ui/v341/     code added in 3.4.1, ported verbatim: atlas (Leaflet road atlas, hot zones), mentor, localize
                 (live translation), stage (voice), portraits, aisettings, boundary
src/styles/      the extra 3.4.1 style blocks, phase0.css
src/version.js   app version shown in the interface
tools/           build.mjs, compare-bundles.mjs (port check), repro-lmap-crash.mjs, port341.py (one-time port script)
e2e/             Playwright browser tests (node:test), fixtures/leaflet-stub.js
legacy/3.4.1/    the frozen release file and its SHA-256
test/            regression.test.mjs (node --test), engine/career/i18n/stall smoke scripts, ui_test.py / lang_test.py (older Python Playwright scripts)
```

## Integration points (not connected)
* **AI agents:** `src/engine/agents.js` — `handleMessage()` decides outcomes; a provider only phrases replies. Claude mode uses the claude.ai artifact `sample` capability. A server-side provider (e.g. your API with keys kept on the server) can implement the same `aiPhrase` contract.
* **Routing:** `ROUTER` in `src/engine/route.js` (same return shape for a truck-routing API).
* **Saves / cloud:** `src/ui/store.js` — local slots, export/import, claude.ai account slots (`db` capability). A Supabase/PostgreSQL backend can replace `cloudSave/cloudLoad`.
* **HOS:** `HOS_RULES` in `src/engine/hos.js` — validate against current FMCSA regulations before commercial use. Split sleeper, adverse conditions and short-haul exceptions are intentionally not modeled.
* **TypeScript:** modules are plain ES modules with data-only objects, ready to convert file by file.
