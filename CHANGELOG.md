# Changelog

## 4.0.0-alpha.0 — Phase 0 (2026-11-25, branch develop-4.0, not released to players)
- 3.4.1 hand edits moved from the shipped bundle into `src/`; rebuilt file verified equivalent to 3.4.1
  (428/429 top-level declarations identical, page shell byte-identical).
- Version shown in the new-game wizard, navigation and Settings.
- Save protection: automatic backup of all local saves on first start of each version (IndexedDB),
  Back up now, Download all saves, Import saves file, Restore.
- Regression tests for B1, B3, B4, B8, M3, M1 and new finding N1; browser tests for booking → Dashboard,
  messaging, unread counters, translation, saving; CI for Chromium, Firefox, WebKit and Edge on Windows.
- No gameplay rule changed.

## 3.4.1 — stable release (unchanged, `legacy/3.4.1/`)
