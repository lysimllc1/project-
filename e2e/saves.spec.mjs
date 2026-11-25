// Saving progress, version display, and protection of 3.4.1 saves (migration safety).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, startGame, gotoTab, assertClean, dismissModals, S, fileUrl, IS_LEGACY, ROOT } from './helpers.mjs';
import { join } from 'node:path';

const LEGACY = join(ROOT, 'legacy/3.4.1/DispatchSim-3.4.1.html');
const slotBtn = (page, n, label) => page.locator('.slot', { hasText: new RegExp('^\\s*Slot ' + n) }).locator('.btn', { hasText: label });

test('saving progress: save to slot 1, play on, load slot 1 restores the game', async t => {
  const ctx = await launch();
  try {
    const { page } = ctx;
    await startGame(page, 'Professional');
    await page.locator('.ctrl .btn').first().click(); // pause
    await gotoTab(page, 'settings');
    const t0 = (await S(page)).t;
    await slotBtn(page, 1, 'Save').click();
    await page.locator('.toast', { hasText: 'Saved to slot 1' }).waitFor();
    await page.locator('.ctrl .btn', { hasText: 'Next day' }).click();
    await dismissModals(page);
    const t1 = (await S(page)).t;
    assert.ok(t1 > t0, `clock moved on (${t0} → ${t1})`);
    await slotBtn(page, 1, 'Load').click();
    await page.waitForFunction(x => window.__ds.getS().t === x, t0, { timeout: 5000 });
    // the save survives a page reload
    await page.reload(); await page.waitForSelector('.wizard');
    const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('dispatchsim.v3.meta.1')));
    assert.ok(meta && meta.day >= 1, 'slot 1 metadata present after reload');
    assertClean(t, ctx, 'saves');
    t.diagnostic(`saved at t=${t0}, played to t=${t1}, loaded back t=${t0}`);
  } finally { await ctx.close(); }
});

test('version is shown in the wizard, navigation and Settings', { skip: IS_LEGACY && 'new in 4.0 Phase 0' }, async t => {
  const ctx = await launch();
  try {
    const { page } = ctx;
    await page.goto(fileUrl()); await page.waitForSelector('.wizard');
    const w = await page.getByTestId('wizard-version').innerText();
    assert.match(w, /v4\.0\.0-alpha\.0/);
    await startGame(page, 'Junior');
    assert.match(await page.getByTestId('nav-version').innerText(), /4\.0\.0-alpha\.0/);
    await gotoTab(page, 'settings');
    const s = await page.getByTestId('app-version').innerText();
    assert.match(s, /DispatchSim 4\.0 Pro · v4\.0\.0-alpha\.0/);
    assertClean(t, ctx, 'version');
    t.diagnostic(s);
  } finally { await ctx.close(); }
});

test('saves made in 3.4.1 are backed up on first start of the new version and still load', { skip: IS_LEGACY && 'new in 4.0 Phase 0' }, async t => {
  const ctx = await launch();
  try {
    // 1. Play and save with the frozen 3.4.1 release (same browser, same local-file storage)
    const old = ctx.page;
    await old.goto(fileUrl(LEGACY)); await old.waitForSelector('.wizard');
    await old.locator('.wizard input').first().fill('Legacy Player');
    await old.locator('.wizard .mode', { hasText: /Professional/ }).first().click();
    await old.locator('.wizard .btn.pri').last().click(); await old.waitForSelector('.app');
    await old.locator('.ctrl .btn').first().click();
    await gotoTab(old, 'settings');
    await slotBtn(old, 2, 'Save').click(); await old.locator('.toast', { hasText: 'Saved to slot 2' }).waitFor();
    const raw = await old.evaluate(() => localStorage.getItem('dispatchsim.v3.slot.2'));
    const savedT = JSON.parse(raw).t;
    await old.close();

    // 2. Open the new build: it must copy the saves to a backup before doing anything else
    const n = await ctx.context.newPage();
    await n.goto(fileUrl()); await n.waitForSelector('.wizard');
    const r = await n.evaluate(() => window.__dsBackup);
    assert.ok(r && r.ok && !r.skipped && r.slots >= 1, `startup backup made: ${JSON.stringify(r)}`);
    await n.locator('.wizard .mode', { hasText: /Professional/ }).first().click();
    await n.locator('.wizard .btn.pri').last().click(); await n.waitForSelector('.app');
    await gotoTab(n, 'settings');
    const list = n.getByTestId('backup-list');
    await list.waitFor();
    assert.match(await list.innerText(), /before-4\.0\.0-alpha\.0/);
    // 3. The 3.4.1 save loads in the new build unchanged
    await slotBtn(n, 2, 'Load').click();
    await n.waitForFunction(x => window.__ds.getS().t === x, savedT, { timeout: 5000 });
    assert.equal(await n.evaluate(() => window.__ds.getS().player.name), 'Legacy Player');
    assert.equal(await n.evaluate(() => localStorage.getItem('dispatchsim.v3.slot.2')), raw, 'stored save untouched by loading');
    // 4. Download all saves gives one JSON file with every slot
    await gotoTab(n, 'settings'); // loading a save returns to the Dashboard
    const [dl] = await Promise.all([n.waitForEvent('download'), n.locator('.btn', { hasText: 'Download all saves' }).click()]);
    const file = JSON.parse(readFileSync(await dl.path(), 'utf8'));
    assert.equal(file.format, 'dispatchsim-saves');
    assert.ok(file.keys['dispatchsim.v3.slot.2'], 'slot 2 in the downloaded file');
    t.diagnostic(`backup ${JSON.stringify(r)}; downloaded ${dl.suggestedFilename()} with ${Object.keys(file.keys).length} keys`);
  } finally { await ctx.close(); }
});
