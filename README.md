# DispatchSim — US Truck Dispatcher Career Simulator (prototype)

Educational simulator. All companies, brokers, drivers, loads and documents are fictional.

## Run it
* **claude.ai (recommended):** open the DispatchSim artifact link on a computer or phone. Progress autosaves in that browser.
* **Locally:** open `dist/local.html` in Chrome, Edge, Safari or Firefox (needs internet for React from cdnjs and Google Fonts), or serve the folder: `npx serve dist` → open the URL. On a phone on the same Wi-Fi, open `http://<your-computer-ip>:3000/local.html`.

## Build
```
./build.sh          # bundles src/ → dist/app.js with esbuild (ESBUILD=/path/to/esbuild to override)
```
React 18 is loaded as a global from cdnjs; JSX is compiled with `React.createElement`.

## Source layout
```
src/data/        geo (cities, simplified state borders, interstate graph), world (brokers, drivers, companies, modes),
                 events (125 scenario templates + option sets), glossary (25 terms × 12 languages), academy (lessons, quizzes, phrases, grammar)
src/engine/      util · time (clock, time zones, DST) · route (offline routing graph, tolls, POIs) · hos (FMCSA rules engine, trip planner)
                 market (load generation, competition, negotiation, feasibility) · drivers (personality & relationships) · events (event engine)
                 agents (AI agent system: offline brains + Claude phrasing provider) · docs · career (manager, discipline, reports, XP) · coach · sim (state, step, actions, saves)
src/i18n/        core (105 keys × 12 languages) · ext (extended keys: en/uk/es/ru) · index (t(), RTL, coverage)
src/ui/          store (central store, real-time loop, saves), components, pages/*
test/            engine.test.js, career.test.js, i18n.test.js (bundle with esbuild --platform=node), ui_test.py / lang_test.py (Playwright)
```

## Integration points (not connected)
* **AI agents:** `src/engine/agents.js` — `handleMessage()` decides outcomes; a provider only phrases replies. Claude mode uses the claude.ai artifact `sample` capability. A server-side provider (e.g. your API with keys kept on the server) can implement the same `aiPhrase` contract.
* **Routing:** `ROUTER` in `src/engine/route.js` (same return shape for a truck-routing API).
* **Saves / cloud:** `src/ui/store.js` — local slots, export/import, claude.ai account slots (`db` capability). A Supabase/PostgreSQL backend can replace `cloudSave/cloudLoad`.
* **HOS:** `HOS_RULES` in `src/engine/hos.js` — validate against current FMCSA regulations before commercial use. Split sleeper, adverse conditions and short-haul exceptions are intentionally not modeled.
* **TypeScript:** modules are plain ES modules with data-only objects, ready to convert file by file.
