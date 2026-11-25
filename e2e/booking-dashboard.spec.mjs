// Booking a load, then opening the Dashboard (the 3.4.1 crash report), with the map in each state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, startGame, bookViaUI, gotoTab, runClock, assertClean, S, LEAFLET, IS_LEGACY } from './helpers.mjs';

const BOOKED = ['booked', 'enroute_pu', 'at_pu', 'enroute_del', 'at_del'];

async function bookThenDashboard(t, { mode, viewport }) {
  const ctx = await launch({ viewport });
  try {
    const { page } = ctx;
    await startGame(page, mode);
    const id = await bookViaUI(page);
    const st = await S(page);
    const L = st.loads.find(l => l.id === id);
    assert.ok(L && BOOKED.includes(L.st), `load ${id} is booked (status ${L?.st})`);
    const tr = st.trucks.find(x => x.id === L.truckId);
    assert.ok(tr && (tr.cur === id || tr.plan.includes(id)), `load ${id} is on truck ${L.truckId}`);

    await gotoTab(page, 'dashboard');
    await page.waitForSelector('.dash', { timeout: 10000 });
    await page.waitForTimeout(800);
    assert.equal(await page.locator('text=Page error').count(), 0, 'no error box on the Dashboard');
    assert.ok((await page.locator('.dash').innerText()).includes(id), `Dashboard shows ${id}`);
    await runClock(page, 3000);
    assert.equal(await page.locator('.dash').count(), 1, 'Dashboard still rendered after running the clock');
    assert.equal(await page.locator('text=Page error').count(), 0, 'still no error box');

    // The map, in whichever state this run allows
    const map = { mode: LEAFLET };
    const hasAtlas = await page.locator('.dash .ds-atlas').count() > 0;
    if (!hasAtlas) {
      // Older builds (production index.html before 3.4.1) have no map on the Dashboard.
      assert.ok(IS_LEGACY, 'the 4.0 build shows the road atlas on the Dashboard');
      map.absent = true;
    } else if (LEAFLET === 'blocked') {
      await page.waitForSelector('.ds-atlas >> text=Open offline map', { timeout: 8000 });
      map.fallback = true;
    } else if (LEAFLET === 'stub') {
      const rec = await page.evaluate(() => window.__leaflet);
      assert.ok(rec && rec.maps >= 1, 'map created through window.L.map');
      assert.ok(rec.tileUrls.some(u => u.includes('tile.openstreetmap.org')), 'tile layer requested');
      assert.ok(rec.markers >= st.trucks.length, `truck markers drawn (${rec.markers})`);
      Object.assign(map, rec);
    } else {
      await page.waitForSelector('.dash .leaflet-container', { timeout: 15000 });
      await page.waitForSelector('.dash .leaflet-tile-loaded', { timeout: 15000 });
      map.tiles = await page.locator('.dash .leaflet-tile-loaded').count();
      map.trucks = await page.locator('.dash .ds-truckpin').count();
      assert.ok(map.trucks >= 1, 'truck markers on the real map');
      assert.equal(await page.locator('.dash >> text=Map needs internet').count(), 0, 'map did not fall back');
    }
    if (process.env.DS_SHOTS) {
      const { mkdirSync } = await import('node:fs'); mkdirSync(process.env.DS_SHOTS, { recursive: true });
      await page.screenshot({ path: `${process.env.DS_SHOTS}/dashboard-after-booking-${mode}-${viewport.width}-${LEAFLET}.png` });
    }
    assertClean(t, ctx, 'book → Dashboard');
    t.diagnostic(`booked ${id}; map ${JSON.stringify(map)}`);
    return { page, ctx };
  } finally { await ctx.close(); }
}

test('booking through the Load Board, then Dashboard: Professional, 1366 px', t => bookThenDashboard(t, { mode: 'Professional', viewport: { width: 1366, height: 860 } }));
test('booking through the Load Board, then Dashboard: Academy, 1366 px', t => bookThenDashboard(t, { mode: 'Academy', viewport: { width: 1366, height: 860 } }));
test('booking through the Load Board, then Dashboard: Professional, phone 390 px', t => bookThenDashboard(t, { mode: 'Professional', viewport: { width: 390, height: 844 } }));

// Regression guard for "L.map is not a function" (3.4.1 fix): the map must reach Leaflet through window.L,
// not through the bundle's own variable called L (a translation helper).
test('map code uses window.L, not the bundle-local L', { skip: LEAFLET !== 'stub' && 'needs DS_LEAFLET=stub' }, async t => {
  if (IS_LEGACY && !/3\.4\.1/.test(process.env.DS_TARGET || '')) return t.skip('target has no road atlas');
  const ctx = await launch();
  try {
    const { page } = ctx;
    await startGame(page, 'Professional');
    await gotoTab(page, 'map');
    await page.waitForFunction(() => window.__leaflet && window.__leaflet.maps >= 1, null, { timeout: 8000 });
    assert.equal(ctx.errors.filter(e => /L\.map is not a function/.test(e)).length, 0);
    assertClean(t, ctx, 'full map');
  } finally { await ctx.close(); }
});
