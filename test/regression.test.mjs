// Regression tests for the bugs found in the 4.0 audit, plus behaviour that must not regress.
// Run: node --test test/
// Tests marked `todo` describe the CORRECT behaviour for a bug that is still present. Node reports them as
// "todo" (expected to fail) without failing the run. When the fix lands (Phase 2) the `todo` is removed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, bookLoad, hireDriver, serialize, deserialize, replyTo } from '../src/engine/sim.js';
import { checkBooking } from '../src/engine/market.js';
import { driverLeaves, spawn } from '../src/engine/events.js';
import { DRIVER_POOL } from '../src/data/world.js';
import { TEMPLATES } from '../src/data/events.js';
import { fmtClock, setEpoch } from '../src/engine/time.js';
import { driverThread } from '../src/engine/core.js';

const PHASE2 = 'confirmed bug, fix planned for Phase 2';
const game = (mode = 'professional') => newGame({ name: 'Test', companyId: 'gpf', mode, lang: 'en' });
function bookFirst(S, tr) {
  const c = Object.values(S.loads).filter(l => l.st === 'posted').map(l => ({ l, c: checkBooking(S, l, tr) })).find(x => x.c.ok && !x.c.risks.length);
  assert.ok(c, 'a bookable load exists');
  const r = bookLoad(S, c.l.id, tr.id); assert.ok(r.ok, 'booking accepted');
  return c.l.id;
}
const fingerprint = S => JSON.stringify({ t: S.t, bal: Math.round(S.company.balance), loads: Object.values(S.loads).map(l => l.id + l.st + l.rate).sort(), ev: S.events.active.map(e => e.tpl), trucks: S.trucks.map(t => [t.status, Math.round(t.prog)]) });

// B1 — confirmed by test in the audit
test('B1: after a driver quits mid-load and a replacement is hired, the truck moves the load again', { todo: PHASE2 }, () => {
  const S = game(); const tr = S.trucks[0];
  let id; for (let k = 0; k < 20 && !id; k++) { const S1 = S; try { id = bookFirst(S1, tr); } catch { } if (!id) step(S); }
  assert.ok(id, 'booked');
  for (let i = 0; i < 12; i++) step(S);
  driverLeaves(S, S.drivers.find(x => x.id === tr.driverId));
  const cand = DRIVER_POOL.find(p => !S.drivers.some(x => x.name === p.name));
  assert.ok(hireDriver(S, tr.id, cand.name).ok, 'replacement hired');
  const prog0 = tr.prog, st0 = S.loads[id].st;
  for (let i = 0; i < 12 * 48; i++) step(S);
  assert.ok(tr.prog > prog0 || S.loads[id].st !== st0, `load ${id} should progress within 48 h (status ${S.loads[id].st}, moved ${Math.round(tr.prog - prog0)} mi)`);
});

// M3 — confirmed by test in the audit
test('M3: a "typing…" indicator is not restored from a saved game', { todo: PHASE2 }, () => {
  const S = game(); const th = Object.values(S.threads)[0]; th.typing = true;
  const S2 = deserialize(serialize(S));
  assert.ok(!Object.values(S2.threads).some(t => t.typing), 'no thread is typing after load');
});

// B8 — code-review finding, confirmed here
test('B8: loading a save continues with the same random sequence (replays are exact)', { todo: PHASE2 }, () => {
  const S = game(); for (let i = 0; i < 12 * 30; i++) step(S);
  const snap = serialize(S);
  for (let i = 0; i < 12 * 24; i++) step(S);
  const a = fingerprint(S);
  const R = deserialize(snap); for (let i = 0; i < 12 * 24; i++) step(R);
  assert.ok(fingerprint(R) === a, 'the reloaded game diverged from the original after 24 simulated hours');
});

// B4 — code-review finding, confirmed here: the clock never jumps at the March DST change
test('B4: the Central Time clock follows daylight saving (no 02:30 on the spring-forward night)', { todo: PHASE2 }, () => {
  setEpoch('2027-03-14T06:00:00.000Z'); // Sun Mar 14 2027 00:00 CST, the DST start day
  const label = fmtClock(150); // 2.5 hours later: 02:30 does not exist in Central Time that night
  setEpoch('2026-11-30T12:00:00.000Z');
  assert.ok(!/\b02:30\b/.test(label), `clock shows "${label}"`);
});

// Amendment 5: questions about rest or feelings never start a rest; commands do.
function ask(text) {
  const S = game(); const d = S.drivers[0]; const th = driverThread(S, d);
  const before = JSON.stringify(d.hos);
  const { reply, facts } = replyTo(S, th, text);
  return { reply, rested: !!facts?.rest, hosChanged: JSON.stringify(d.hos) !== before };
}
for (const q of ['Are you tired?', 'How are you feeling? Do you need rest?', 'Do you need rest?', 'You ok? Tired?', 'Як ти? Чи потрібно відпочити?']) {
  test(`question does not start a rest: "${q}"`, () => {
    const r = ask(q);
    assert.equal(r.rested, false, `reply: ${r.reply}`);
    assert.equal(r.hosChanged, false);
  });
}
for (const c of ['Please take your rest now', 'Go rest, you earned it', 'Take a break and get some sleep']) {
  test(`command starts (or attempts) a rest: "${c}"`, () => {
    const r = ask(c);
    assert.equal(r.rested, true, `reply: ${r.reply}`);
  });
}
// N1 — found by these tests in Phase 0 (present in 3.3 and 3.4.1): the rest pattern misses "10-hour break"
for (const c of ['Take your 10-hour break now.', 'Start your 10 hour break']) {
  test(`N1: command starts (or attempts) a rest: "${c}"`, { todo: 'new finding N1, fix planned for Phase 2' }, () => {
    const r = ask(c);
    assert.equal(r.rested, true, `reply: ${r.reply}`);
  });
}
test('known gap: a polite question-form request ("Can you take your break now?") is treated as a question', () => {
  // Documented for Phase 2 (intent model). Today it answers with status and does not start a rest.
  assert.equal(ask('Can you take your break now?').rested, false);
});

// B3 — code-review finding, confirmed here: "Next event" stops after a single 5-minute step while a problem is open
test('B3: "Next event" advances past an already-open problem', { todo: PHASE2 }, async () => {
  globalThis.React = { useSyncExternalStore: () => 0 };
  const realSetInterval = globalThis.setInterval; globalThis.setInterval = (f, ms) => { const h = realSetInterval(f, ms); h.unref?.(); return h; };
  const store = await import('../src/ui/store.js');
  const S = game(); store.setS(S);
  const tpl = TEMPLATES.find(t => t.cat !== 'driver_quit') || TEMPLATES[0];
  spawn(S, tpl, S.trucks[0], true);
  assert.ok(S.events.active.length > 0, 'an event is open');
  const moved = store.advance('event');
  assert.ok(moved > 5, `advanced ${moved} simulated minutes`);
});

// Regression guard for the 3.4.1 change that must stay: unread counters survive missing fields
test('postMsg counts unread even when an older save has no unread field', async () => {
  const { postMsg } = await import('../src/engine/core.js');
  const S = game(); const th = Object.values(S.threads).find(t => t.kind === 'driver'); delete th.unread; S.ui.tab = 'dashboard';
  postMsg(S, th.id, 'them', 'hello'); postMsg(S, th.id, 'them', 'again');
  assert.equal(th.unread, 2);
});
