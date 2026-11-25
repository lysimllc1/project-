# DispatchSim 4.0 Pro — approved migration plan

Approved 2026-11-25 with amendments. Each phase ends with a gate: preview build, CI report, list of
deviations. The next phase starts only after approval.

Stack (approved): Vite, React 18, strict TypeScript, Tailwind CSS, genuine shadcn/ui components (no CSS
overrides on the old interface), Zustand, MapLibre GL with OpenFreeMap as the primary map and a locally
hosted fallback, i18next, IndexedDB + zod saves, Vitest, Playwright (Chromium, Firefox, WebKit, Edge on
Windows), GitHub Actions, GitHub Pages (hash routing, repository base path). AI keys only on a separate
gateway, never in frontend code.

| Phase | Scope | Amendments covered |
|---|---|---|
| 0 ✅ (awaiting approval) | Freeze 3.4.1, port it into source, feature inventory, regression and browser tests, version display, save backups, CI, preview workflow | 7, 8, 9, 10, 12, 14 (tests); crash sign-off pending CI with real map |
| 1 | Scaffold: Vite + TS + Tailwind + shadcn/ui (slate-blue/grey tokens, no bright white, pure black or beige), ESLint, Vitest, Playwright Test, lockfile, Pages deploy of the shell to the preview | 7, 8, 11 |
| 2 | Engine in TypeScript in a Web Worker, typed commands; fix B1, B3, B4, B8, B9, N1; intent model that separates questions from commands | 5, 12, 14 |
| 3 | Zustand stores and all 14 pages in shadcn/ui; every game mode; contextual mentoring in training mode; "Simulated" labels on market, traffic, weather, routes, ETA | 6, 11, 12, 13 |
| 4 | MapLibre + OpenFreeMap; local fallback with all 50 states (Alaska and Hawaii shown, freight only in the lower 48); interstates, cities, trucks, pickup/delivery pins, ETA, remaining miles, HOS, route progress; automatic fallback on failure | 2, 13, 14 |
| 5 | One inbox model: unread and bell from one source, replies in game time and saved | 12, 14 |
| 6 | i18next catalog for all 12 languages; automatic translation of incoming and outgoing messages with original always viewable, cached, offline fallback, behind a provider interface | 4 |
| 7 | IndexedDB saves with migrations; importer for 3.x saves and Phase 0 backup files | 9 |
| 8 | AI characters and voice through the gateway; scripted mode stays the default | 10 |
| 9 | Full cross-browser suite, release notes, 3.4.1 kept downloadable, release from a tag | 7, 14 |

Amendment 1 (approve architecture) and 3 (403 on a local file in Edge, now explained) need no phase of their own.
