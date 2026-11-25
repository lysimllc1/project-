# Test runs, 2026-11-25 (Phase 0, sandbox)

Linux, Node 22, Playwright 1.63, Chromium only. No network: React 19 local build in place of React 18 from cdnjs
(`DS_REACT_SHIM`), fonts blocked, Leaflet `blocked` or `stub` (never real), map tiles never requested from OpenStreetMap.

| File | What |
|---|---|
| engine_regression.tap | `node --test test/regression.test.mjs` |
| e2e_new_blocked.tap / e2e_new_stub.tap | browser tests against `dist/DispatchSim.html` |
| e2e_legacy_blocked.tap / e2e_legacy_stub.tap | the same tests against the frozen 3.4.1 file |
| final_clean_stub.tap | browser tests from a fresh clone of `develop-4.0` (Leaflet stub) |

`todo` = a confirmed bug pinned by a test that describes the correct behaviour; it fails until fixed.
