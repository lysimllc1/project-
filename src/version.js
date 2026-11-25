// Application version shown in the interface and stored with backups.
// The stable release players use today is still 3.4.1 (legacy/3.4.1); this build is the 4.0 development line.
export const APP_NAME = 'DispatchSim 4.0 Pro';
export const APP_VERSION = '4.0.0-alpha.0';
export const APP_CHANNEL = 'Phase 0 preview';
export const BASELINE = '3.4.1';
/* global __DS_BUILD__ */
export const BUILD = typeof __DS_BUILD__ !== 'undefined' ? __DS_BUILD__ : 'dev';
export const versionLabel = () => `v${APP_VERSION} · ${APP_CHANNEL}`;
