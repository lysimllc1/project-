// Messaging, unread counters and chat translation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, startGame, gotoTab, assertClean, S } from './helpers.mjs';

const navBadge = page => page.locator('.side-nav button', { hasText: 'Messages' }).locator('.badge');

// Opens driver threads one by one until one answers within `ms` (some drivers are asleep in game time).
async function findResponsiveThread(page, text, ms = 15000) {
  const st = await S(page);
  for (const th of st.threads.filter(x => x.kind === 'driver')) {
    const name = await page.evaluate(id => window.__ds.getS().threads[id].name, th.id);
    await page.locator('.th', { hasText: name }).first().click();
    const before = await page.locator('.chat .bub.them').count();
    await page.locator('.composer textarea').fill(text);
    await page.locator('.composer textarea').press('Enter');
    await page.locator('.chat .bub.me', { hasText: text }).last().waitFor({ timeout: 5000 });
    try {
      await page.waitForFunction(n => document.querySelectorAll('.chat .bub.them').length > n, before, { timeout: ms });
      return { id: th.id, name };
    } catch { /* not available now, try the next driver */ }
  }
  throw new Error('No driver replied');
}

test('messages: send to a driver, get a reply, switch threads, history is kept', async t => {
  const ctx = await launch();
  try {
    const { page } = ctx;
    await startGame(page, 'Professional');
    await gotoTab(page, 'messages');
    const th = await findResponsiveThread(page, 'What is your ETA?');
    const countA = await page.locator('.chat .bub').count();
    assert.equal(await page.locator('text=Message sent').count(), 0, 'no fake "Message sent" notice');

    const other = await page.evaluate(() => Object.values(window.__ds.getS().threads).find(x => x.kind === 'manager' || x.kind === 'broker').name);
    await page.locator('.th', { hasText: other }).first().click();
    await page.locator('.composer textarea').fill('Checking in about tomorrow.');
    await page.locator('.composer .btn.pri').click();
    await page.locator('.chat .bub.me', { hasText: 'Checking in about tomorrow.' }).waitFor();

    await page.locator('.th', { hasText: th.name }).first().click();
    await page.locator('.chat .bub.me', { hasText: 'What is your ETA?' }).waitFor();
    assert.ok(await page.locator('.chat .bub').count() >= countA, 'history of the first thread is intact');
    assertClean(t, ctx, 'messaging');
    t.diagnostic(`driver thread ${th.id} replied; switched to "${other}" and back`);
  } finally { await ctx.close(); }
});

test('unread: a reply that arrives elsewhere raises the Messages badge, opening the thread clears it', async t => {
  const ctx = await launch();
  try {
    const { page } = ctx;
    await startGame(page, 'Professional');
    await gotoTab(page, 'messages');
    const th = await findResponsiveThread(page, 'Where are you right now?');
    // Ask again and leave the page before the reply arrives
    await page.locator('.composer textarea').fill('Send me your location please.');
    await page.locator('.composer textarea').press('Enter');
    await gotoTab(page, 'dashboard');
    await page.waitForFunction(id => (window.__ds.getS().threads[id].unread || 0) > 0, th.id, { timeout: 20000 });
    const st = await S(page);
    const total = st.threads.reduce((a, x) => a + x.unread, 0);
    assert.equal(await navBadge(page).innerText(), String(total), 'nav badge equals the unread total');

    await page.locator('.side-nav button', { hasText: 'Messages' }).click();
    // 3.4.1 and later show the list with the unread row highlighted; older builds reopen the last thread directly
    const autoOpened = await page.evaluate(() => window.__ds.getS().ui.openThread);
    if (autoOpened !== th.id) {
      const row = page.locator('.th', { hasText: th.name }).first();
      await row.locator('.badge').waitFor(); // the row shows its unread count
      await row.click();
    }
    await page.waitForFunction(id => !window.__ds.getS().threads[id].unread, th.id);
    const left = (await S(page)).threads.reduce((a, x) => a + x.unread, 0);
    assert.equal(left ? await navBadge(page).innerText() : String(await navBadge(page).count()), String(left), 'badge updated after opening');
    assertClean(t, ctx, 'unread');
    t.diagnostic(`unread total before opening ${total}, after ${left}; thread reopened automatically: ${autoOpened === th.id}`);
  } finally { await ctx.close(); }
});

// M1 (audit): new chat messages never reach the bell. Correct behaviour is pinned here and expected to fail
// until Phase 5 (one inbox model).
test('M1: a new chat message is also counted in the bell', { todo: 'confirmed by this test; fix planned for Phase 5' }, async () => {
  const ctx = await launch();
  try {
    const { page } = ctx;
    await startGame(page, 'Professional');
    await gotoTab(page, 'messages');
    const th = await findResponsiveThread(page, 'Status update please');
    const bell0 = (await S(page)).notifsUnread;
    await page.locator('.composer textarea').fill('Anything new?');
    await page.locator('.composer textarea').press('Enter');
    await gotoTab(page, 'dashboard');
    await page.waitForFunction(id => (window.__ds.getS().threads[id].unread || 0) > 0, th.id, { timeout: 20000 });
    assert.ok((await S(page)).notifsUnread > bell0, 'bell count rose with the message');
  } finally { await ctx.close(); }
});

// Amendment 4: automatic translation of incoming AND outgoing messages, original always visible,
// cached, with an offline fallback. The translation service is replaced by a local fake in this test.
test('translation (Ukrainian UI): both directions show original and translation; offline keeps the original', async t => {
  const ctx = await launch();
  const calls = [];
  let online = true;
  ctx.context.__translate = route => {
    const u = new URL(route.request().url()); const q = u.searchParams.get('q'); calls.push(q);
    if (!online) return route.abort();
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify([[['[uk] ' + q, q]]]) });
  };
  try {
    const { page } = ctx;
    await startGame(page, 'Professional', { lang: 'uk' });
    await gotoTab(page, 'messages');
    const th = await findResponsiveThread(page, 'What is your ETA?');
    const mine = page.locator('.chat .bub.me').last(), theirs = page.locator('.chat .bub.them').last();
    await mine.locator('.bub-tr').waitFor({ timeout: 10000 });
    await theirs.locator('.bub-tr').waitFor({ timeout: 10000 });
    assert.ok((await mine.innerText()).includes('What is your ETA?'), 'outgoing original visible');
    const theirText = await theirs.innerText();
    assert.ok(/[A-Za-z]/.test(theirText) && /[А-Яа-яІіЇїЄє]|\[uk\]/.test(theirText), 'incoming shows English original and a Ukrainian translation');
    const n = calls.length;
    await page.locator('.side-nav button', { hasText: /Дашборд|Dashboard|Панель/ }).first().click().catch(() => gotoTab(page, 'dashboard'));
    await gotoTab(page, 'messages');
    await page.locator('.th', { hasText: th.name }).first().click();
    await page.locator('.chat .bub.me .bub-tr').last().waitFor();
    assert.equal(calls.filter(q => q === 'What is your ETA?').length, 1, 'translation of the same text is cached, not requested again');

    online = false;
    await page.locator('.composer textarea').fill('Offline test message 123');
    await page.locator('.composer textarea').press('Enter');
    const off = page.locator('.chat .bub.me', { hasText: 'Offline test message 123' }).last();
    await off.waitFor();
    await page.waitForTimeout(1500);
    assert.ok((await off.innerText()).includes('Offline test message 123'), 'original stays visible offline');
    assertClean(t, ctx, 'translation');
    t.diagnostic(`translation requests: ${calls.length} (${n} before revisiting); offline bubble: ${JSON.stringify((await off.innerText()).slice(0, 120))}`);
  } finally { await ctx.close(); }
});
