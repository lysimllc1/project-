// Reproduces the reported 3.4.x crash ("L.map is not a function", Dashboard breaks after booking a load).
// The pre-fix file is not available, so this script RECONSTRUCTS it from the current build: it removes the
// window.L guard and calls the bundle's own `L` (a translation helper) the way the unfixed code did.
// Then it plays: start game → Dashboard → Load Board (book) → Dashboard, with a Leaflet test stub loaded.
//   DS_REACT_SHIM=... node tools/repro-lmap-crash.mjs            (offline)
//   node tools/repro-lmap-crash.mjs                               (with network, real React 18)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DS_LEAFLET = 'stub';
const dir = mkdtempSync(join(tmpdir(), 'ds-repro-'));
const src = readFileSync(new URL('../dist/DispatchSim.html', import.meta.url), 'utf8');
const guard = 'if(typeof window.L?.map!="function"){E(!0);return}let L2=window.L;try{m=L2.map(';
const katch = 'catch(err){console.error("Map initialization",err),E(!0)}';
if (!src.includes(guard) || !src.includes(katch)) throw new Error('build layout changed; update the patterns');
const variants = {
  'unguarded, with the 3.4.1 error boundaries': src.replace(guard, 'let L2=window.L;try{m=L.map(').replace(katch, 'catch(err){throw err}'),
};
variants['unguarded, without the Dashboard boundary'] = variants['unguarded, with the 3.4.1 error boundaries']
  .replace(/className:"page dash"\},React\.createElement\((\w+),null,React\.createElement\((\w+),\{compact:!0\}\)\)/, 'className:"page dash"},React.createElement($2,{compact:!0})');

const { launch, bookViaUI, gotoTab, fileUrl } = await import('../e2e/helpers.mjs');
for (const [name, html] of Object.entries(variants)) {
  const file = join(dir, name.replace(/\W+/g, '_') + '.html'); writeFileSync(file, html);
  const ctx = await launch(); const { page } = ctx;
  await page.goto(fileUrl(file)); await page.waitForSelector('.wizard');
  await page.locator('.wizard .mode', { hasText: /Professional/ }).first().click();
  await page.locator('.wizard .btn.pri').last().click(); await page.waitForSelector('.app');
  await page.waitForTimeout(1500);
  const first = { dashboard: await page.locator('.dash').count(), errorBox: await page.locator('text=Page error').count(), pageErrors: [...ctx.errors] };
  await bookViaUI(page); await gotoTab(page, 'dashboard'); await page.waitForTimeout(1500);
  const second = { dashboard: await page.locator('.dash').count(), errorBox: await page.locator('text=Page error').count(), pageErrors: ctx.errors.slice(first.pageErrors.length) };
  console.log(`\n${name}\n  first Dashboard visit (Leaflet still loading): ${JSON.stringify(first)}\n  after booking, second visit (Leaflet loaded):  ${JSON.stringify(second)}`);
  await ctx.close();
}
