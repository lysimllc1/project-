# Phase 0 report — freeze 3.4.1, port it into source, pin behaviour with tests

Branch `develop-4.0` · version 4.0.0-alpha.0 (Phase 0 preview) · baseline tag `baseline-3.4.1`
Baseline: `legacy/3.4.1/DispatchSim-3.4.1.html` (SHA-256 in `legacy/3.4.1/SHA256SUMS`).
Production (`index.html` on `main`) is a different, older build (3.3 + early translation layer), untouched; see `docs/PRODUCTION.md`.

## 1. What changed

| Commit | Change |
|---|---|
| `Baseline` | 3.3 source tree + the 3.4.1 release file, byte-for-byte. Tag `baseline-3.4.1`. |
| `port` | Every hand edit made inside the 3.4.1 bundle moved into `src/`. New modules in `src/ui/v341/` (road atlas, hot zones, mentor, live translation, portraits, voice stage, AI server settings, error boundary), edits in 4 engine/store files and 7 pages, extra styles in `src/styles/`. `tools/build.mjs` assembles the single file the same way as the release. |
| `version + backups` | Version shown in the new-game wizard, the side navigation and Settings. Saves backed up to IndexedDB on the first start of each version; Back up now, Download all saves, Import saves file, Restore. |
| `tests + CI` | Engine regression tests, browser tests, CI for Chromium/Firefox/WebKit/Edge-on-Windows, preview deployment workflow (off by default). |

No gameplay rule was changed in Phase 0. Bugs are pinned by failing (`todo`) tests and fixed in the phases named below, so the port could be verified against 3.4.1 exactly.

## 2. How the port was verified

`node tools/compare-bundles.mjs legacy/3.4.1/DispatchSim-3.4.1.html dist/DispatchSim.html`
re-prints both scripts with the same esbuild settings and compares every top-level declaration by name.

- On the port commit: **428 of 429 declarations identical**. The one difference is `DSOffice`, a 3.4.1 component that is never rendered; the bundler drops it. Its code stays in `src/ui/v341/atlas.js`.
- The HTML around the script (head, 7 style blocks, Leaflet stylesheet link) is **byte-identical**.
- After the version/backup commit the tool lists only the new declarations (version, backup) and the three components that display them (Wizard, Settings, App).

## 3. Dashboard crash — root cause

Report: Windows 11, Edge, downloaded file opened locally; console showed `L.map is not a function`; after a fix, OpenStreetMap returned HTTP 403.

- The bundle defines its own top-level `L` (a translation helper, `var L = obj => obj ? obj[LANG] ?? obj.en : ""`). Leaflet also uses the global name `L`. Code inside the bundle that says `L.map(...)` reaches the helper, which has no `.map`.
- `tools/repro-lmap-crash.mjs` rebuilds the current file without the 3.4.1 guard and plays start → Dashboard → book → Dashboard with a Leaflet test stub:
  - first Dashboard visit: Leaflet is still loading, so the map starts later from the script's load event; the error `L.map is not a function` is thrown outside React and the Dashboard survives;
  - after booking, second visit: Leaflet is already loaded, so the map starts inside React's effect; the error now breaks rendering (with the 3.4.1 boundaries an error box replaces the Dashboard; without any boundary React removes the whole app).
  This matches "crash after booking a load". The original pre-fix file was not available, so this is a reconstruction.
- 3.4.1 calls `window.L` with a guard and adds error boundaries; the browser tests confirm booking → Dashboard has no page errors in 3.4.1 and in this build.
- **Not resolved yet** by your criterion (amendment 14): the full booking workflow with a functioning real map has not run here (no network for Leaflet). CI runs it with real Leaflet in Chromium, Firefox, WebKit and Edge on Windows.

HTTP 403: `tile.openstreetmap.org` requires a Referer; a local `file://` page sends none, so every tile is refused. 4.0 replaces these tiles with OpenFreeMap plus a local fallback (Phase 4). Tests never contact OpenStreetMap (tile requests are answered locally).

## 4. Test results (actually run, 2026-11-25, this sandbox)

Environment: Linux, Node 22, Playwright 1.63 with **Chromium only**. No network: React was replaced by a local React 19 build (the release loads React 18.3.1 from cdnjs), fonts were blocked, Leaflet ran as **blocked** or as a **test stub**, never real.

### Engine (`node --test test/regression.test.mjs`)
17 tests: **10 pass, 0 fail, 7 todo** (todo = known bug, expected to fail until fixed).

| Test | Result |
|---|---|
| B1 replacement driver never moves the load | todo — confirmed: 48 h after hiring, load still `at_pu`, 0 mi |
| M3 "typing…" survives save/load | todo — confirmed |
| B8 replays diverge after loading a save | todo — confirmed: state differs after 24 simulated hours |
| B4 clock ignores DST | todo — confirmed: clock shows "Sun Mar 14 · 02:30", a time that does not exist that night |
| B3 Next event stalls on an open problem | todo — confirmed: advanced 5 minutes only |
| 5 questions ("Are you tired?", "Do you need rest?", Ukrainian…) do not start a rest | pass |
| 3 commands ("Please take your rest now", "Go rest…", "Take a break and get some sleep") start a rest | pass |
| N1 "Take your 10-hour break now." / "Start your 10 hour break" | todo — **new finding**: the rest pattern misses "10-hour break", the driver just answers "Copy that." (same in 3.3 and 3.4.1) |
| Polite question form "Can you take your break now?" | pass as documented gap: treated as a question |
| Unread counter with missing field | pass |

Existing smoke scripts `engine`, `career`, `i18n`, `stall`: all exit 0.

### Browser (`e2e/`), same 11 tests on four configurations

| Target · map | Pass | Fail | Todo | Skipped |
|---|---|---|---|---|
| New build · Leaflet blocked | 9 | 0 | 1 | 1 (stub-only test) |
| New build · Leaflet stub | 10 | 0 | 1 | 0 |
| 3.4.1 release · Leaflet blocked | 7 | 0 | 1 | 3 (stub-only, 2 new-in-Phase-0) |
| 3.4.1 release · Leaflet stub | 8 | 0 | 1 | 2 (new-in-Phase-0) |

- Booking → Dashboard (Professional 1366 px, Academy 1366 px, Professional 390 px): load booked and on the truck, shown on the Dashboard, clock run at 12×, no page errors, no error box. Map: offline message (blocked) or map created through `window.L` with truck markers (stub).
- Stub runs show the Dashboard map clearing and redrawing every marker and hot-zone circle on each simulation step (18 full redraws in one short run, 54 markers and 216 circles created) — the B13 performance finding, now measured.
- Messaging: driver replied, switched to the manager thread and back, history intact, no fake "Message sent".
- Unread: reply arriving on the Dashboard raised the nav badge to the unread total; opening the thread lowered it by one.
- M1 (todo, confirmed): chat messages do not reach the bell.
- Translation (Ukrainian UI, translation service replaced by a local fake): outgoing and incoming bubbles show the English original and the translation; revisiting the thread made no second request for the same text; with the service offline the original stays and "Переклад недоступний — повторити" (unavailable — retry) appears.
- Saves: slot 1 save → play a day → load restores the clock; metadata survives reload.
- Version: wizard, navigation and Settings show 4.0.0-alpha.0.
- Migration safety: a game saved by the 3.4.1 file in the same browser was copied to a backup on the first start of the new build (2 saves), listed in Settings, loaded unchanged (same clock, same player name, stored save byte-identical), and Download all saves produced a JSON file with every key.

### Not run here
- Real Leaflet and real map tiles; real React 18; Firefox, WebKit, Edge; Windows. These run in `.github/workflows/ci.yml` once the repository is connected.
- Voice, the private AI server, the real Google translation endpoint.

## 5. Remaining issues

| # | Issue | Planned |
|---|---|---|
| Crash | Not signed off until booking → Dashboard passes with real Leaflet (CI, Edge on Windows included) | Phase 0 gate (CI), then Phase 4 replaces Leaflet |
| B1 | Replacement driver never moves the load | Phase 2 |
| B3 | Next event / Next day stall while a problem is open | Phase 2 |
| B4 | Clock ignores DST | Phase 2 |
| B8 | Loading a save re-seeds randomness | Phase 2 |
| B9 | `?debug` exposes a fire-the-player hook (tests use it; it must become test-only) | Phase 2 |
| N1 | "10-hour break" commands not recognised; polite "Can you…?" requests treated as questions | Phase 2 (intent model, amendment 5) |
| M1–M8 | Two unread systems, real-clock ordering, typing in saves, replies lost on reload, translation per string | Phase 5 / 6 |
| B13 | Map overlays rebuilt every simulation step | Phase 4 |
| Data labels | Simulated freight, traffic, weather, routes and ETA not yet uniformly labelled as simulated (amendment 13) | Phase 3 (pages) and 4 (map) |
| Translation | Uses an unofficial Google endpoint without a key; kept as-is in Phase 0 | Phase 6 (provider interface, amendment 4) |
| Saves on GitHub Pages | Browser storage is per site: saves from the local file do not appear on the Pages preview automatically; use Download all saves / Import saves file | documented |
| Lockfile | `package-lock.json` could not be generated here (no registry access); CI uses `npm install` with pinned versions | Phase 1 |
