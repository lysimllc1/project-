# Feature inventory (Phase 0 baseline = DispatchSim 3.4.1)

Every feature below exists in 3.4.1 and must exist in 4.0. The last column says how it is pinned today.
"E2E" = browser test in `e2e/`, "engine" = `test/*.js`, "manual" = not automated yet (to be covered in the phase named).
Sign-off of this list is part of the Phase 0 gate.

| # | Area | What must keep working | Where in source | Pinned by |
|---|---|---|---|---|
| 1 | Clock | Pause, 1/4/12/24×, Next event, Next day, CT clock with zone labels | `engine/time.js`, `ui/store.js` | E2E (12×, Next day); engine B3/B4 tests (known bugs) |
| 2 | Game modes | Academy, Junior, Professional, Hardcore, Sandbox (trucks, budget, events, unlimited money, firing), Exam; difficulty and hints separate | `data/world.js` MODES, `engine/career.js` | E2E starts Academy, Junior, Professional; engine `career.test.js` (exam, job switch); others manual → Phase 3 |
| 3 | Training mentoring | Academy hint bar, tutorial, Load Board mentor (3.4.1, hint modes), clickable terms, coach | `App.jsx` HintBar, `v341/mentor.js`, `pages/Academy.jsx`, `engine/coach.js` | E2E (Academy booking path renders mentor); manual → Phase 3 |
| 4 | Freight market | ~280 loads, 5 equipment types, all load fields, 15 filters, competing dispatchers, expiry, price changes, regional/seasonal demand | `engine/market.js` | engine `engine.test.js`; E2E (board renders, booking) |
| 5 | Booking | Negotiation, booking check (HOS, windows, conflicts, time zones), risky-load confirmation, future bookings, cancel, reassign, driver refusal/persuasion | `engine/market.js`, `engine/sim.js`, `pages/LoadBoard.jsx` | E2E booking (3 configurations); engine `engine.test.js` |
| 6 | Hours of Service | 11/14/30-min/70-in-8/34 h rules, trip planner, duty log chart, refusals of illegal orders | `engine/hos.js` | engine `stall.test.js`, `engine.test.js` |
| 7 | Drivers | 14 characters, 9 values, history, memory, promises, home time, resignation, hiring | `engine/drivers.js`, `engine/agents.js` | engine; B1 regression (known bug) |
| 8 | Driver chat intents | Questions about rest/feelings answer with status; imperative rest commands start a rest | `engine/agents.js` | engine (8 tests; N1 known gap) |
| 9 | Problems | 125 scenarios, options, causes, expiry, decision dialog | `data/events.js`, `engine/events.js` | engine; B3 regression (known bug) |
| 10 | Messaging | Threads for drivers, brokers, manager, team, shippers, receivers, shops; search, filters, presence, typing, phrases, grammar tips; portraits; replies change the simulation | `pages/Messages.jsx`, `engine/agents.js` | E2E messaging |
| 11 | Unread | Per-thread unread, nav badge, highlighted unread rows (3.4.1) | `engine/core.js` postMsg, `pages/Messages.jsx` | E2E unread; engine postMsg; M1 bell (known bug) |
| 12 | Translation | 12 UI languages; Ukrainian phrase table; automatic translation of incoming and outgoing chat with original shown; cache; offline caption with retry | `i18n/`, `v341/localize.js` | E2E translation (fake service); `i18n.test.js` |
| 13 | Voice | Listen (speech synthesis), auto-read, push-to-talk dictation (en-US) | `v341/stage.js` | manual → Phase 8 |
| 14 | Documents | 11 document types with planted errors, review, invoices, detention/TONU/layover, settlements | `engine/docs.js`, `pages/Documents.jsx` | engine `engine.test.js`; manual UI → Phase 3 |
| 15 | Finance | Revenue at delivery, invoices, terms, quick pay, factoring, editable costs, ledger | `engine/sim.js`, `pages/Finances.jsx` | engine; manual UI → Phase 3 |
| 16 | Career | Reports, targets, warnings, firing, 7 positions, XP, achievements, offers with interview, own company | `engine/career.js`, `pages/Career.jsx` | engine `career.test.js` |
| 17 | Education | 15 lessons, quizzes, exercises, 25-term glossary × 12 languages, phrasebook | `data/academy.js`, `data/glossary.js` | `i18n.test.js` |
| 18 | Maps | Road atlas (Leaflet + OSM tiles) on Map and Dashboard; offline SVG map (routes, traffic, weather, stops, planner); hot zones and zone guide | `v341/atlas.js`, `pages/MapView.jsx` | E2E: fallback (blocked), stub, real Leaflet (CI) |
| 19 | AI | Scripted replies by default; claude.ai option; private AI server connection (3.4.1) | `engine/agents.js`, `v341/aisettings.js` | manual → Phase 8 |
| 20 | Saves | 3 slots, autosave, export/import, account saves (claude.ai), reset confirmation; NEW: startup backup, download/import all saves, restore | `ui/store.js`, `ui/backup.js` | E2E saves (slot round trip, 3.4.1 → new build, download) |
| 21 | Error handling | Error boundary per page and around the Dashboard map | `v341/boundary.js` | E2E (no error box after booking) |
| 22 | Platform | Mobile bottom bar, no sideways scroll, 16 px inputs, right-to-left for Arabic | `index.html` CSS | E2E phone 390 px (booking + Dashboard); rest manual → Phase 3 |
| 23 | Version | Version visible in wizard, navigation, Settings (new in Phase 0) | `version.js` | E2E |

Not carried forward as a feature: `DSOffice` (a 3.4.1 component that is never rendered). Its code is kept in `src/ui/v341/atlas.js`.
