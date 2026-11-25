// Shared setup for the Phase 0 browser tests (Playwright library + node:test).
//
// Environment:
//   DS_TARGET     page under test (default dist/DispatchSim.html). Use legacy/3.4.1/DispatchSim-3.4.1.html
//                 to run the same checks against the frozen release.
//   DS_BROWSER    chromium (default) | firefox | webkit | msedge | chrome
//   DS_LEAFLET    real (default: load Leaflet 1.9.4 from unpkg) | stub (local API stub that records calls)
//                 | blocked (Leaflet cannot load, as on an offline machine)
//   DS_REACT_SHIM path to a local script defining window.React/ReactDOM, used when cdnjs is unreachable.
//                 When set, every other external request is blocked (offline run).
// Map tiles are never fetched from OpenStreetMap: tile requests are answered with a local grey tile, so tests
// do not depend on (or load) the OSM servers.
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return createRequire('/opt/npm-tools/node_modules/')('playwright'); } })();

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TARGET = resolve(ROOT, process.env.DS_TARGET || 'dist/DispatchSim.html');
// Anything that is not the 4.0 build in dist/ (the frozen 3.4.1 file, the production index.html) is a legacy target:
// tests for features added in 4.0 are skipped there.
export const IS_LEGACY = !/[\\/]dist[\\/][^\\/]+\.html$/.test(TARGET);
export const LEAFLET = process.env.DS_LEAFLET || 'real';
const SHIM = process.env.DS_REACT_SHIM;
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNo6GgAAAKEAUHadCfeAAAAAElFTkSuQmCC', 'base64');
// Messages that come from blocked external resources, not from the game.
const NETWORK_NOISE = /Failed to load resource|net::ERR_|ERR_FAILED|ERR_BLOCKED|status of 403|downloadable font/i;

export async function launch({ viewport = { width: 1366, height: 860 }, context: existing } = {}) {
  const name = process.env.DS_BROWSER || 'chromium';
  const type = ['firefox', 'webkit'].includes(name) ? pw[name] : pw.chromium;
  const browser = existing ? null : await type.launch(['msedge', 'chrome'].includes(name) ? { channel: name } : {});
  const context = existing || await browser.newContext({ viewport, acceptDownloads: true, ...(viewport.width < 500 ? { isMobile: true, hasTouch: true } : {}) });
  if (!existing) await routeContext(context);
  const page = await context.newPage();
  const errors = [], consoleErrors = [], requests = [];
  page.on('pageerror', e => errors.push(String(e.message || e)));
  page.on('console', m => { if (m.type() === 'error' && !NETWORK_NOISE.test(m.text())) consoleErrors.push(m.text()); });
  page.on('request', r => requests.push(r.url()));
  return { browser, context, page, errors, consoleErrors, requests, close: async () => { if (browser) await browser.close(); } };
}

async function routeContext(context) {
  await context.route('**/*', async route => {
    const url = route.request().url();
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    if (/tile\.openstreetmap\.org\//.test(url)) return route.fulfill({ status: 200, contentType: 'image/png', body: TILE });
    if (/unpkg\.com\/leaflet@[^/]+\/dist\/leaflet\.js/.test(url)) {
      if (LEAFLET === 'stub') return route.fulfill({ contentType: 'text/javascript', body: readFileSync(join(ROOT, 'e2e/fixtures/leaflet-stub.js')) });
      if (LEAFLET === 'blocked') return route.abort();
      return route.continue();
    }
    if (SHIM && /react\.production\.min\.js$/.test(url)) return route.fulfill({ contentType: 'text/javascript', body: readFileSync(SHIM) });
    if (SHIM && /react-dom\.production\.min\.js$/.test(url)) return route.fulfill({ contentType: 'text/javascript', body: '' });
    if (/translate\.googleapis\.com/.test(url) && context.__translate) return context.__translate(route);
    if (SHIM) return route.abort();
    return route.continue();
  });
}

export const fileUrl = (p = TARGET, q = '?debug') => pathToFileURL(p).href + q;
export const S = page => page.evaluate(() => { const s = window.__ds.getS(); return s && JSON.parse(JSON.stringify({ t: s.t, mode: s.cfg.mode, ui: s.ui, loads: Object.values(s.loads).filter(l => l.truckId).map(l => ({ id: l.id, st: l.st, truckId: l.truckId })), trucks: s.trucks.map(t => ({ id: t.id, cur: t.cur, plan: t.plan, status: t.status })), threads: Object.values(s.threads).map(t => ({ id: t.id, kind: t.kind, unread: t.unread || 0, n: t.msgs.length, typing: !!t.typing })), notifsUnread: s.notifs.filter(n => !n.read).length })); });

export async function startGame(page, mode = 'Professional', { lang } = {}) {
  await page.goto(fileUrl());
  await page.waitForSelector('.wizard', { timeout: 20000 });
  // pick the mode before the language: mode labels are translated once the language changes
  await page.locator('.wizard .mode', { hasText: new RegExp(mode, 'i') }).first().click();
  if (lang) await page.locator('.wizard select').first().selectOption(lang);
  await page.locator('.wizard .btn.pri').last().click();
  await page.waitForSelector('.app', { timeout: 20000 });
}

export async function gotoTab(page, tab) {
  // the app follows hashchange; force one even if the address already shows this tab
  await page.evaluate(t => { if (location.hash.slice(1) === t) history.replaceState(null, '', '#_'); location.hash = t; }, tab);
  await page.waitForFunction(t => window.__ds.getS().ui.tab === t, tab);
}

// Books the first load the booking check accepts, through the Load Board UI. Returns the load id.
export async function bookViaUI(page) {
  await gotoTab(page, 'loads');
  const wide = (page.viewportSize()?.width || 1366) > 900;
  const rows = page.locator(wide ? '.lb-table tbody tr' : '.lb-cards .lcard');
  await rows.first().waitFor({ timeout: 10000 });
  const before = new Set((await S(page)).loads.map(l => l.id));
  const n = Math.min(15, await rows.count());
  for (let i = 0; i < n; i++) {
    await rows.nth(i).click();
    await page.waitForSelector('.side');
    const risk = page.locator('.side .chk input');
    if (await risk.count()) await risk.first().check();
    const book = page.locator('.side-actions .btn.pri').first();
    if (await book.count() && await book.isEnabled()) {
      await book.click();
      await page.waitForTimeout(300);
      const after = (await S(page)).loads.find(l => !before.has(l.id));
      if (after) return after.id;
    }
  }
  throw new Error('No load could be booked from the first ' + n + ' rows');
}

export async function runClock(page, ms = 3000, speed = '12×') {
  await page.locator('.ctrl .btn', { hasText: speed }).first().click();
  await page.waitForTimeout(ms);
  await page.locator('.ctrl .btn').first().click(); // pause
}

// Closes an open decision dialog (problems can pop up while the clock runs).
export async function dismissModals(page) {
  for (let i = 0; i < 3 && await page.evaluate(() => !!window.__ds.getS().ui.event); i++) {
    await page.evaluate(() => { document.querySelector('.modal .x, .modal [aria-label="Close"]')?.click(); });
    await page.waitForTimeout(150);
  }
}
export function assertClean(t, ctx, label) {
  if (ctx.errors.length || ctx.consoleErrors.length) throw new Error(`${label}: page errors ${JSON.stringify(ctx.errors.slice(0, 3))} console errors ${JSON.stringify(ctx.consoleErrors.slice(0, 3))}`);
}
export const skipUnless = (cond, why) => cond ? false : why;
export { existsSync };
