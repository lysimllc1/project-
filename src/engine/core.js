// Core state helpers shared by all engines: notifications, activity log, ledger, messaging primitives.
import { uid, clamp } from './util.js';
import { BROKERS } from '../data/world.js';
import { simDay } from './time.js';

export const PRI = ['info', 'normal', 'important', 'urgent', 'critical'];
export const driverOf = (S, id) => S.drivers.find(d => d.id === id);
export const truckOf = (S, id) => S.trucks.find(t => t.id === id);
export const truckOfDriver = (S, d) => S.trucks.find(t => t.driverId === d.id);
export const firstName = n => (n || '').split(' ')[0];

export function notify(S, pri, text, link) {
  const n = { id: uid('n'), t: S.t, pri, text, link: link || null, read: false };
  S.notifs.unshift(n); if (S.notifs.length > 250) S.notifs.length = 250;
  if (PRI.indexOf(pri) >= 2) S._stop = true;
  if (PRI.indexOf(pri) >= 3 && S.cfg.pauseOnUrgent) S._pauseReq = true;
  return n;
}
export const log = (S, text, kind = 'info') => { S.log.unshift({ t: S.t, text, kind }); if (S.log.length > 300) S.log.length = 300; };
export const record = (S, rec) => { S.recs.push({ t: S.t, day: simDay(S.t), ...rec }); };

// Money: positive = income, negative = expense. Balance changes immediately (cash basis for expenses);
// freight revenue is recognized as earned at delivery (AR) and becomes cash when the broker pays.
export function ledger(S, amt, cat, note, ref = {}) {
  if (!amt) return;
  const e = { id: uid('l'), t: S.t, day: simDay(S.t), amt: Math.round(amt * 100) / 100, cat, note, ...ref };
  S.ledger.push(e);
  if (!(S.cfg.unlimitedMoney && amt < 0)) S.company.balance += e.amt;
  return e;
}

// ---- Threads & messages ----
export function ensureThread(S, id, init) {
  if (!S.threads[id]) S.threads[id] = { id, msgs: [], unread: 0, typing: false, mem: [], ...init };
  else if (init) Object.assign(S.threads[id], { ...init, msgs: S.threads[id].msgs, unread: S.threads[id].unread, mem: S.threads[id].mem });
  return S.threads[id];
}
export function brokerThread(S, bi, loadId) {
  const B = BROKERS[bi];
  return ensureThread(S, 'brk:' + bi, { kind: 'broker', name: B.contact, sub: B.name, brokerIdx: bi, ref: loadId ? { loadId } : S.threads['brk:' + bi]?.ref || {} });
}
export function driverThread(S, d) {
  const tr = truckOfDriver(S, d);
  return ensureThread(S, 'drv:' + d.id, { kind: 'driver', name: d.name, sub: `Driver · Truck ${tr ? tr.unit : '—'}`, driverId: d.id, ref: { truckId: tr?.id, loadId: tr?.cur } });
}
export function postMsg(S, threadId, from, text, extra = {}) {
  const th = S.threads[threadId]; if (!th) return null;
  const m = { id: uid('m'), t: S.t, from, text, ...extra };
  th.msgs.push(m); if (th.msgs.length > 300) th.msgs.splice(0, th.msgs.length - 300);
  if (from === 'them' && !(S.ui.tab === 'messages' && S.ui.openThread === threadId)) th.unread = (th.unread || 0) + 1;
  th.last = S.t; th.lastActivity = Date.now();
  return m;
}
export const unreadTotal = S => Object.values(S.threads).reduce((a, th) => a + (th.unread || 0), 0);

// Hold a truck (repairs, waiting, weather). Holds extend, not stack.
export function holdTruck(S, tr, hours, reason, st = 'OFF') {
  const until = S.t + hours * 60;
  if (!tr.hold || tr.hold.until < until) tr.hold = { until, reason, st };
}

// Difficulty tier from career day, mode and recent performance.
export function currentTier(S, modeCfg) {
  const d = simDay(S.t);
  let t = d <= 3 ? 1 : d <= 7 ? 2 : d <= 14 ? 3 : d <= 30 ? 4 : 5;
  t += modeCfg.tierBoost || 0;
  if (S.cfg.mode === 'academy') t = Math.min(t, 3);
  if (S.cfg.mode === 'sandbox') t = Math.max(1, Math.min(5, S.cfg.difficulty));
  // Players who are struggling get a slower ramp outside hardcore
  const lastRep = S.reports.daily[S.reports.daily.length - 1];
  if (lastRep && lastRep.score < 50 && S.cfg.mode !== 'hardcore') t -= 1;
  return clamp(t, 1, 5);
}
