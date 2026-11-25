// Driver behavior and relationship system. Every change is logged with a reason so the UI can explain it.
import { DRIVER_POOL } from '../data/world.js';
import { CITIES, REGION_OF } from '../data/geo.js';
import { clamp, rand, chance, pick, round } from './util.js';
import { newHos } from './hos.js';
import { ll } from './route.js';

export const STAT_KEYS = ['mood', 'energy', 'fatigue', 'stress', 'trust', 'rel', 'sat', 'loyal', 'resign'];

export function makeDriver(tpl, id, friendly) {
  const base = friendly ? 72 : 60;
  const d = {
    id, ...JSON.parse(JSON.stringify(tpl)), status: 'active', truckId: null,
    stats: { mood: base + 5, energy: 90, fatigue: 10, stress: 20, trust: base, rel: base, sat: base, loyal: tpl.pers.includes('loyal') ? 75 : 55, resign: 10 },
    hist: [], mem: [], hos: newHos(), homeReq: null, promises: [], quiet: 0, lastUnanswered: null, refusals: 0, badLoads: 0, planChanges: 0, joined: 0,
  };
  d.stats.resign = resignRisk(d); return d;
}
export const resignRisk = d => clamp(Math.round(100 - (d.stats.sat * 0.35 + d.stats.rel * 0.25 + d.stats.loyal * 0.25 + d.stats.mood * 0.15) + (d.stats.stress - 50) * 0.3));

// Apply stat deltas with a reason. kind: 'pos' | 'neg' | 'neutral'. Returns the history entry.
export function relChange(S, d, deltas, why, kind = 'neutral', rec = true) {
  const applied = {};
  for (const k in deltas) {
    let v = deltas[k];
    if (k === 'trust' || k === 'rel') { if (v < 0 && d.pers.includes('loyal')) v *= 0.7; if (v < 0 && (d.pers.includes('aggressive') || d.pers.includes('impatient'))) v *= 1.3; }
    const before = d.stats[k]; d.stats[k] = clamp(round(before + v, 1)); applied[k] = round(d.stats[k] - before, 1);
  }
  d.stats.resign = resignRisk(d);
  const e = { t: S.t, why, kind, d: applied }; d.hist.unshift(e); if (d.hist.length > 120) d.hist.pop();
  if (rec) S.recs.push({ t: S.t, type: 'driver_rel', drv: d.id, why, kind, d: applied });
  return e;
}
export const remember = (S, d, text) => { d.mem.unshift({ t: S.t, text }); if (d.mem.length > 40) d.mem.pop(); };

export function makeFleet(S, n, friendly) {
  const pool = [...DRIVER_POOL];
  const order = [pool.shift(), ...pool.sort(() => rand() - 0.5)];
  for (let i = 0; i < n; i++) addTruckAndDriver(S, order[i], friendly);
}
export function addTruckAndDriver(S, tpl, friendly) {
  if (!tpl) { const used = new Set(S.drivers.map(d => d.name)); tpl = DRIVER_POOL.find(p => !used.has(p.name)); if (!tpl) return null; }
  const id = 'd' + (S.drivers.length + 1), unit = String(101 + S.trucks.length);
  const drv = makeDriver(tpl, id, friendly);
  const eq = tpl.eq;
  const tr = { id: 't' + unit, unit, eq, driverId: id, pos: ll(tpl.home), city: tpl.home, status: 'idle', cur: null, plan: [], route: null, prog: 0, leg: null, hold: null, svcLeft: 0, odo: 0, sinceService: 3000 + Math.floor(rand() * 9000), fuelPct: 80, trail: [], year: 2019 + Math.floor(rand() * 6), make: pick(['Freightliner Cascadia', 'Kenworth T680', 'Peterbilt 579', 'Volvo VNL 760', 'International LT']) };
  drv.truckId = tr.id; drv.joined = S.t;
  S.drivers.push(drv); S.trucks.push(tr);
  return { drv, tr };
}

// Would the driver accept this load? Drivers can refuse commercially bad loads when relations are poor,
// and always refuse illegal/unsafe instructions (handled elsewhere).
export function evaluateAssignment(S, d, L, est) {
  const rpm = est.rpmLoaded, dh = est.dh, homeReg = REGION_OF(CITIES[d.home][2]), destReg = REGION_OF(CITIES[L.d][2]);
  let des = 60 + (rpm - 2.2) * 22 - dh / 18 + (d.prefs.includes(destReg) ? 8 : -4);
  if (d.homeReq && destReg === homeReg) des += 15;
  if (d.homeReq && destReg !== homeReg && d.homeReq.by - S.t < 48 * 60) des -= 20;
  if (d.badLoads >= 2) des -= 8;
  const rel = (d.stats.rel + d.stats.trust) / 2;
  const P = d.pers; let refuse = null;
  if (S.cfg.mode === 'academy') return { accept: true, des };
  if (P.includes('demanding') && rpm < 2.0) refuse = `That pays ${rpm.toFixed(2)} a mile. I don't run for that.`;
  if (P.includes('lazy') && chance(0.25) && des < 55) refuse = `Not feeling this one. Find me something closer.`;
  if (P.includes('unpredictable') && chance(0.08)) refuse = `I'm gonna pass on this one, boss.`;
  if (rel < 30 && des < 55) refuse = `Honestly, no. You keep sending me junk. Get me a better load.`;
  if (d.homeReq && d.homeReq.by - S.t < 24 * 60 && destReg !== homeReg && rel < 60) refuse = `I told you I need to get home. This takes me the wrong way.`;
  if (P.includes('loyal') && rel > 45) refuse = null;
  return refuse ? { accept: false, reason: refuse, des } : { accept: true, des };
}

// Driver persona text helpers (used by the offline agent).
export const voice = d => {
  const P = d.pers, mood = d.stats.mood, rel = d.stats.rel;
  if (d.quiet > 0) return 'silent';
  if (P.includes('aggressive') || P.includes('impatient')) return mood < 40 ? 'hostile' : 'blunt';
  if (P.includes('quiet')) return 'terse';
  if (P.includes('friendly')) return rel < 35 ? 'cold' : 'warm';
  if (P.includes('professional')) return 'pro';
  return rel < 35 ? 'cold' : 'neutral';
};

// Periodic (hourly) driver upkeep: unanswered messages, home-time promises, stress, quiet mode.
export function driverHourly(S, d, notify) {
  if (d.status !== 'active') return;
  if (d.lastUnanswered && S.t - d.lastUnanswered > 120) {
    relChange(S, d, { trust: -4, rel: -3, mood: -3 }, 'Dispatcher ignored a message for over 2 hours', 'neg');
    S.recs.push({ t: S.t, type: 'msg_ignored', drv: d.id }); d.lastUnanswered = null;
  }
  for (const p of d.promises) if (!p.done && !p.broken && S.t > p.by) { p.broken = true; relChange(S, d, { trust: -10, rel: -6, sat: -5 }, `Broken promise: ${p.what}`, 'neg'); S.recs.push({ t: S.t, type: 'promise_broken', drv: d.id, what: p.what }); notify('important', `${d.name} says you broke a promise: ${p.what}.`, { tab: 'drivers', id: d.id }); }
  if (d.stats.fatigue > 85) relChange(S, d, { stress: 1.5, mood: -1 }, 'Driving while very tired', 'neg', false);
  if (d.quiet > 0) d.quiet--;
  if (d.stats.rel < 20 && !d.quiet && chance(0.03)) { d.quiet = 6; notify('important', `${d.name} has stopped answering messages.`, { tab: 'messages', id: 'drv:' + d.id }); }
}
