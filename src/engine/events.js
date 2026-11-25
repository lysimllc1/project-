// Event engine: picks scenario templates for trucks, applies the player's chosen solution, tracks cause.
import { TEMPLATES, OPTIONS } from '../data/events.js';
import { MODES, BROKERS } from '../data/world.js';
import { CITIES } from '../data/geo.js';
import { rand, ri, chance, wpick, uid, clamp, round } from './util.js';
import { notify, log, record, ledger, driverOf, truckOf, holdTruck, currentTier, driverThread, brokerThread, postMsg, ensureThread, firstName } from './core.js';
import { relChange, remember } from './drivers.js';
import { makeDoc, makeRepairDoc } from './docs.js';
import { nearestCity, nearestPoi } from './route.js';

const ctxOk = (ctx, tr, L) => {
  switch (ctx) {
    case 'drive': return tr.status === 'driving';
    case 'pu': return tr.status === 'at_pu';
    case 'del': return tr.status === 'at_del';
    case 'loaded': return !!L && ['loaded', 'enroute_del', 'at_del'].includes(L.st);
    case 'active': return !!tr.cur;
    case 'idle': return !tr.cur && tr.status === 'idle';
    default: return true;
  }
};

export function eligibleTemplates(S, tr, tier) {
  const d = driverOf(S, tr.driverId), L = tr.cur ? S.loads[tr.cur] : null;
  if (!d || d.status !== 'active') return [];
  return TEMPLATES.filter(t => t.tier <= tier && ctxOk(t.ctx, tr, L) && (!t.eq || t.eq === tr.eq) && (!t.relBelow || d.stats.rel < t.relBelow)
    && (!t.fatigue || d.stats.fatigue >= t.fatigue) && !(t.multi && S.drivers.filter(x => x.status === 'active').length < 2)
    && !S.events.active.some(e => e.truckId === tr.id) && !(S.events.cooldown[t.id] > S.t));
}

// Called hourly.
export function maybeSpawnEvents(S) {
  const M = MODES[S.cfg.mode]; const tier = currentTier(S, M);
  if (S.exam?.done) return;
  for (const tr of S.trucks) {
    const d = driverOf(S, tr.driverId); if (!d || d.status !== 'active') continue;
    // Behavior-driven triggers first (not random): fatigue, poor relationships, resignation risk
    if (d.stats.fatigue >= 80 && tr.status === 'driving' && !S.events.active.some(e => e.truckId === tr.id) && chance(0.35)) { spawn(S, TEMPLATES.find(t => t.id === 'exhausted'), tr, 'behavior'); continue; }
    if (S.cfg.mode !== 'academy' && tier >= 3 && d.stats.resign >= 80 && chance(0.08)) { const t = TEMPLATES.find(x => x.id === (d.stats.rel < 15 && tier >= 5 ? 'abandon' : 'resign')); if (t && !S.events.active.some(e => e.truckId === tr.id)) { spawn(S, t, tr, 'player'); continue; } }
    const base = 0.03 * M.evMul * (S.cfg.eventFreq || 1) * (0.6 + tier * 0.2) * (tr.cur ? 1 : 0.35);
    if (!chance(base)) continue;
    const list = eligibleTemplates(S, tr, tier); if (!list.length) continue;
    const t = wpick(list, x => (x.cause === 'maint' ? (tr.sinceService > 12000 ? 3 : tr.sinceService > 8000 ? 1.4 : 0.5) : 1) * (x.tier === tier ? 1.4 : 1) * (x.cat === 'driver' && d.stats.rel < 40 ? 1.8 : 1));
    spawn(S, t, tr);
  }
}

function causeOf(S, t, tr, d, forced) {
  if (forced) return forced === 'behavior' ? (d.hist.slice(0, 20).some(h => h.kind === 'neg') ? 'player' : 'preventable') : forced;
  if (t.cause === 'maint') return tr.sinceService > 10000 ? 'preventable' : 'unavoidable';
  if (t.cause === 'behavior') return d.stats.rel < 45 ? 'player' : 'unavoidable';
  if (t.cause === 'player') return 'player';
  return 'unavoidable';
}

export function spawn(S, t, tr, forced) {
  if (!t) return null;
  const d = driverOf(S, tr.driverId), L = tr.cur ? S.loads[tr.cur] : null;
  const city = nearestCity(tr.pos).city;
  const p = { cost: t.cost ? ri(t.cost[0], t.cost[1]) : 0, delay: t.delay ? round(t.delay[0] + rand() * (t.delay[1] - t.delay[0]), 1) : 0, miles: t.miles ? ri(t.miles[0], t.miles[1]) : 0 };
  const bk = L ? BROKERS[L.br] : BROKERS[ri(0, BROKERS.length - 1)];
  const fill = s => s.replace(/\{d\}/g, firstName(d.name)).replace(/\{city\}/g, city).replace(/\{id\}/g, L?.id || 'your last load').replace(/\{bk\}/g, bk.name).replace(/\{o\}/g, L?.o || city).replace(/\{h\}/g, String(Math.round(p.delay))).replace(/\$\{cost\}/g, '$' + p.cost);
  const urgent = ['mech', 'weather', 'driver', 'compliance'].includes(t.cat) || t.id === 'pu_delay';
  const ev = { id: uid('ev'), tpl: t.id, cat: t.cat, title: t.title, text: fill(t.text), truckId: tr.id, driverId: d.id, loadId: L?.id || null, brokerIdx: L ? L.br : BROKERS.indexOf(bk), t: S.t, expires: S.t + (urgent ? 75 : 240), p, cause: causeOf(S, t, tr, d, forced), severe: !!t.severe, minor: !!t.minor };
  S.events.active.push(ev); S.events.cooldown[t.id] = S.t + 24 * 60;
  // Physical effect right away: breakdowns stop the truck until resolved
  if (t.cat === 'mech' && t.severe && tr.status === 'driving') holdTruck(S, tr, 24, 'Breakdown: ' + t.title, 'ON');
  if (t.cat === 'weather' && tr.status === 'driving') holdTruck(S, tr, 0.5, 'Weather: ' + t.title);
  // Message from whoever raises it
  if (t.cat === 'broker' || ['hot_load'].includes(t.id)) { const th = brokerThread(S, ev.brokerIdx, ev.loadId); postMsg(S, th.id, 'them', ev.text, { eventId: ev.id }); }
  else if (t.id === 'mgr_request') postMsg(S, 'mgr', 'them', ev.text, { eventId: ev.id });
  else { const th = driverThread(S, d); postMsg(S, th.id, 'them', ev.text, { eventId: ev.id }); d.lastUnanswered = d.lastUnanswered || S.t; }
  notify(S, urgent ? 'urgent' : 'important', `${t.title}: Truck ${tr.unit}${L ? ' · ' + L.id : ''}`, { tab: 'events', id: ev.id });
  log(S, `Event: ${t.title} (Truck ${tr.unit}, ${firstName(d.name)})`, 'event');
  return ev;
}

export const optionsFor = (S, ev) => { const t = TEMPLATES.find(x => x.id === ev.tpl); return (OPTIONS[ev.cat] || OPTIONS.misc)(ev.p, { ...t, id: ev.tpl }); };

// Apply a choice. auto=true when the event expired without a decision.
export function resolveEvent(S, evId, idx, auto = false) {
  const ev = S.events.active.find(e => e.id === evId); if (!ev) return null;
  const opts = optionsFor(S, ev); const opt = opts[idx] || opts[0];
  const tr = truckOf(S, ev.truckId), d = driverOf(S, ev.driverId), L = ev.loadId ? S.loads[ev.loadId] : null;
  const out = []; let cost = 0, q = opt.q, tag = opt.tag;
  if (auto) { q = Math.min(q, 20); out.push('No decision was made in time.'); if (d) relChange(S, d, { trust: -4, rel: -3 }, `Dispatcher didn't respond to "${ev.title}"`, 'neg'); }
  const apply = (eff, depth = 0) => {
    if (!eff) return;
    if (eff.unsafe) {
      const complies = S.cfg.mode === 'hardcore' && d && (d.pers.includes('unpredictable') || d.pers.includes('aggressive')) && d.stressTol < 60 && chance(0.45);
      record(S, { type: 'unsafe_order', kind: eff.unsafe, drv: d?.id, loadId: ev.loadId, complied: complies, ev: ev.tpl });
      if (!complies) {
        out.push(`${firstName(d.name)} refused: "No. That's not safe and I'm not doing it."`);
        postMsg(S, 'drv:' + d.id, 'them', `No. That's not safe and I'm not doing it. I'm handling this the right way.`);
        // Driver does the safe thing anyway
        const safe = opts.find(o => o.tag === 'safe'); if (safe && depth === 0) apply({ ...safe.eff, drv: null, mgr: 0, notify: false }, 1);
        S.mgr.trust = clamp(S.mgr.trust - 4); record(S, { type: 'complaint', drv: d.id, why: 'Unsafe instruction from dispatcher' });
      } else {
        out.push(`${firstName(d.name)} reluctantly did it.`);
        if (eff.unsafe === 'hos' || eff.unsafe === 'fatigue') { d.hos.viol.push({ t: S.t, kind: 'Ordered past HOS/fatigue limits' }); record(S, { type: 'hos_violation', drv: d.id, severe: true }); S.mgr.trust = clamp(S.mgr.trust - 15); }
        if (eff.risk && chance(Math.min(0.9, eff.risk.p + 0.15))) { out.push(eff.risk.text); apply(eff.risk.eff, depth + 1); }
      }
      if (eff.drv && d) relChange(S, d, eff.drv, eff.why || ev.title, 'neg');
      return;
    }
    if (eff.delay && tr) { holdTruck(S, tr, eff.delay, ev.title, eff.rest ? 'SB' : (ev.cat === 'pickup' || ev.cat === 'delivery') ? 'ON' : 'OFF'); out.push(`Truck ${tr.unit} delayed about ${Math.round(eff.delay * 10) / 10} h.`); if (L) L.delayH = (L.delayH || 0) + eff.delay; }
    if (eff.rest && tr) { holdTruck(S, tr, eff.rest, 'Rest break (10h)', 'SB'); out.push(`${firstName(d.name)} is resting.`); }
    if (eff.extraMiles && tr) { const c = eff.extraMiles / S.cfg.costs.mpg * S.cfg.costs.fuel; cost += c; ledger(S, -c, 'fuel', `Detour fuel, ${eff.extraMiles} extra miles (Truck ${tr.unit})`, { truckId: tr.id }); holdTruck(S, tr, (tr.hold && tr.hold.until > S.t ? (tr.hold.until - S.t) / 60 : 0) + eff.extraMiles / 50, 'Detour'); out.push(`Detour adds ${eff.extraMiles} miles.`); }
    if (eff.cost) { cost += eff.cost; ledger(S, -eff.cost, eff.cat || 'operations', `${ev.title} (Truck ${tr?.unit})`, { truckId: tr?.id, loadId: ev.loadId }); }
    if (eff.income) { const B = BROKERS[ev.brokerIdx]; if (chance(B.reliability)) { ledger(S, eff.income, eff.cat || 'accessorial', `${ev.title}: collected`, { loadId: ev.loadId }); out.push(`Collected $${eff.income}.`); } else out.push('The broker still refused. Keep the documents for a factoring/collections claim.'); }
    if (eff.notify && L) { L.notified = true; const th = brokerThread(S, L.br, L.id); postMsg(S, th.id, 'me', `Update on ${L.id}: ${ev.title.toLowerCase()}. New ETA will follow. Timestamps attached.`, { auto: true }); postMsg(S, th.id, 'them', `Thanks for the heads up. I'll let the customer know.`); }
    if (eff.detention && L) { L.detentionEligible = true; }
    if (eff.reschedule && L && !['delivered', 'invoiced', 'paid', 'cancelled'].includes(L.st)) { const sh = Math.max(eff.delay || ev.p.delay || 4, 2) * 60; L.del = [L.del[0] + sh, L.del[1] + sh]; L.rescheduled = true; out.push(`Delivery appointment moved ${Math.round(sh / 60)} h later (confirmed in writing).`); }
    if (eff.cancel && L && !['delivered', 'invoiced', 'paid', 'cancelled'].includes(L.st)) {
      cancelLoadInternal(S, L, 'event');
      if (eff.tonu) { makeDoc(S, 'tonu', { L, extra: { reason: 'Load cancelled after dispatch', amount: 150, evidence: 'Dispatch time, GPS ping at facility', facility: L.shipper.name } }); if (chance(BROKERS[L.br].reliability)) { ledger(S, 150, 'TONU income', `TONU paid for ${L.id}`, { loadId: L.id }); out.push('Broker approved $150 TONU.'); } else out.push('Broker hasn\'t approved TONU yet.'); }
    }
    if (eff.shop && tr) { const poi = nearestPoi(tr.pos, 'repair'); const id = 'shop:' + (poi?.id || 'x'); ensureThread(S, id, { kind: 'shop', name: poi?.name || 'Repair shop', sub: `Repair shop · ${poi?.hw || ''} · ${poi?.phone || ''}`, ref: { truckId: tr.id } }); postMsg(S, id, 'them', `We've got Truck ${tr.unit} in bay 2. Estimate approved; we'll call when it's ready.`); makeRepairDoc(S, tr, eff.cost || ev.p.cost, ev.title, poi?.name); }
    if (eff.maintFix && tr) tr.sinceService = 0;
    if (eff.inspect && tr && tr.sinceService > 12000 && chance(0.45)) { holdTruck(S, tr, 6, 'Out of service (inspection)'); ledger(S, -400, 'fines', `Inspection violation, Truck ${tr.unit}`); out.push('Inspection found overdue maintenance: truck placed out of service.'); record(S, { type: 'preventable', what: 'Inspection violation from overdue maintenance', truck: tr.unit }); }
    if (eff.drv && d) relChange(S, d, eff.drv, eff.why || ev.title, Object.values(eff.drv).some(v => v < 0) && !Object.values(eff.drv).some(v => v > 0) ? 'neg' : 'pos');
    if (eff.payRaise && d) { d.pay = round(d.pay + eff.payRaise, 2); out.push(`${firstName(d.name)}'s pay is now $${d.pay.toFixed(2)}/mile.`); }
    if (eff.promise && d) { d.promises.push({ what: eff.promise.what, by: S.t + eff.promise.hours * 60, t: S.t }); remember(S, d, `Dispatcher promised ${eff.promise.what}.`); }
    if (eff.homeReq && d) d.homeReq = { by: S.t + eff.homeReq * 60, t: S.t };
    if (eff.homeNow && d && tr) { holdTruck(S, tr, 48, 'Driver home (family emergency)'); d.homeReq = null; }
    if (eff.retain && d) { const p = (d.stats.rel + d.stats.trust) / 200 + 0.3; if (ev.tpl === 'resign' && !chance(p)) { out.push(`${firstName(d.name)} appreciated it but still decided to leave.`); driverLeaves(S, d); } else if (ev.tpl === 'resign') out.push(`${firstName(d.name)} agreed to stay.`); }
    if (eff.resign && d) driverLeaves(S, d);
    if (eff.rep) S.company.rep = clamp(S.company.rep + eff.rep);
    if (eff.mgr) S.mgr.trust = clamp(S.mgr.trust + eff.mgr);
    if (eff.cust) S.company.cust = clamp(S.company.cust + eff.cust);
    if (eff.brokerTrust != null) S.brokerRel[ev.brokerIdx].trust = clamp(S.brokerRel[ev.brokerIdx].trust + eff.brokerTrust);
    if (eff.severe) record(S, { type: 'severe', what: ev.title, drv: d?.id });
    if (eff.risk && !eff.unsafe && chance(eff.risk.p)) { out.push(eff.risk.text); apply(eff.risk.eff, depth + 1); q = Math.min(q, 30); }
  };
  if (tr && tr.hold && /^Breakdown/.test(tr.hold.reason)) tr.hold = null; // the chosen fix replaces the breakdown hold
  apply(opt.eff);
  if (d && !auto) d.lastUnanswered = null;
  S.events.active = S.events.active.filter(e => e !== ev);
  const entry = { id: ev.id, t: S.t, tpl: ev.tpl, cat: ev.cat, title: ev.title, text: ev.text, choice: opt.label, q, tag, cause: ev.cause, cost: Math.round(cost), out: out.join(' '), explain: opt.explain, truckId: ev.truckId, driverId: ev.driverId, loadId: ev.loadId, auto, alternatives: opts.filter(o => o !== opt).map(o => ({ label: o.label, q: o.q })) };
  S.events.log.unshift(entry); if (S.events.log.length > 200) S.events.log.length = 200;
  record(S, { type: 'event', tpl: ev.tpl, cat: ev.cat, title: ev.title, q, tag, cause: ev.cause, cost: Math.round(cost), choice: opt.label, auto, drv: ev.driverId, loadId: ev.loadId, explain: opt.explain });
  log(S, `${ev.title}: ${opt.label}. ${out.join(' ')}`, 'decision');
  return entry;
}

export function expireEvents(S) {
  for (const ev of [...S.events.active]) if (S.t >= ev.expires) {
    const opts = optionsFor(S, ev); let idx = opts.findIndex(o => o.tag === 'neglect'); if (idx < 0) idx = Math.min(1, opts.length - 1);
    resolveEvent(S, ev.id, idx, true);
    notify(S, 'important', `Unanswered: "${ev.title}". The situation was handled without you.`, { tab: 'events' });
  }
}

// Shared with sim.js (kept here to avoid import cycles)
export function cancelLoadInternal(S, L, why) {
  const tr = S.trucks.find(t => t.cur === L.id || t.plan.includes(L.id));
  L.st = 'cancelled'; L.cancelT = S.t; L.cancelWhy = why;
  if (tr) {
    tr.plan = tr.plan.filter(x => x !== L.id);
    if (tr.cur === L.id) { tr.cur = null; tr.route = null; tr.leg = null; tr.status = 'idle'; tr.city = nearestCity(tr.pos).mi < 15 ? nearestCity(tr.pos).city : null; }
  }
  record(S, { type: 'cancel', loadId: L.id, why, byPlayer: why === 'player' });
}
export function driverLeaves(S, d) {
  if (d.status !== 'active') return;
  d.status = 'resigned'; d.leftT = S.t;
  const tr = S.trucks.find(t => t.driverId === d.id);
  if (tr) { tr.driverId = null; tr.status = 'no_driver'; }
  record(S, { type: 'driver_lost', drv: d.id, name: d.name });
  S.mgr.trust = clamp(S.mgr.trust - 8);
  notify(S, 'critical', `${d.name} has left the company. Truck ${tr?.unit} has no driver.`, { tab: 'drivers', id: d.id });
  log(S, `${d.name} resigned.`, 'bad');
}
