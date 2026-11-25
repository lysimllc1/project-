// Simulation core: state creation, the 5-minute step, player actions, and persistence.
import { BROKERS, COMPANIES, MODES, POSITIONS, DRIVER_POOL, EQUIP } from '../data/world.js';
import { CITIES, HUBS, REGION_OF } from '../data/geo.js';
import { setRng, rand, ri, chance, pick, clamp, round, hav, uid, sum, deepClone, money } from './util.js';
import { setEpoch, epochFor, getEpoch, simDay, minuteOfDay, localMinute, month, fmtLocal, fmtWindow, dayIndex, fmtCT } from './time.js';
import { route, posAlong, roadMiles, nearestCity, ll } from './route.js';
import { hosTick, requiredStop, canDrive, fatigueTick, planTrip, hosLeft } from './hos.js';
import { seedMarket, marketTick, dailyMarket, checkBooking, estimate, negotiate as negotiateCore, marketRpm, availability, truckLegs, compat } from './market.js';
import { notify, log, record, ledger, driverOf, truckOf, truckOfDriver, ensureThread, brokerThread, driverThread, postMsg, holdTruck, firstName, currentTier } from './core.js';
import { makeFleet, makeDriver, relChange, remember, evaluateAssignment, driverHourly, addTruckAndDriver } from './drivers.js';
import { maybeSpawnEvents, expireEvents, cancelLoadInternal, resolveEvent as resolveEventCore } from './events.js';
import { makeDoc } from './docs.js';
import { endOfDay, addXp, award, targetsFor, examFinish, terminationRisk, position } from './career.js';
import { handleMessage } from './agents.js';

export const SAVE_VERSION = 3;
const DEFAULT_COSTS = { fuel: 3.89, mpg: 6.6, drvCpm: 0.62, maint: 0.17, insDay: 95, truckDay: 78, trailerDay: 28, overheadDay: 55, factoring: false, factorPct: 3 };

export function newGame(o) {
  const seed = Math.floor(Math.random() * 1e9); setRng(seed);
  const epoch = epochFor(new Date(), o.month != null && o.month !== '' ? +o.month : undefined); setEpoch(epoch);
  const M = MODES[o.mode]; const C = COMPANIES.find(c => c.id === o.companyId) || COMPANIES[0];
  const S = {
    v: SAVE_VERSION, seed, epoch, t: 0, run: true, speed: 1, created: Date.now(),
    cfg: { mode: o.mode, difficulty: o.difficulty ?? ({ academy: 1, junior: 2, professional: 3, hardcore: 5, sandbox: 3, exam: 3 }[o.mode]), hints: o.hints ?? M.hints, eventFreq: o.eventFreq ?? 1, termination: !!o.termination, unlimitedMoney: !!o.unlimited, lang: o.lang || 'en', commLang: 'en', bilingual: o.lang && o.lang !== 'en', grammar: true, ai: 'offline', pauseOnUrgent: o.mode !== 'hardcore', textSize: 'm', autoInvoice: false, costs: { ...DEFAULT_COSTS } },
    player: { name: o.name || 'Dispatcher', position: 'trainee', xp: 0, xpLog: [], rep: 60, skills: {}, achievements: {}, history: [{ t: 0, text: `Hired as Trainee Dispatcher at ${C.name}` }], earnings: 0, salaryLog: [], bonuses: [], offers: [], owner: false },
    company: { id: C.id, name: C.name, city: C.city, mc: String(100000 + ri(10000, 89999)), balance: o.budget ?? 60000, rep: 70, cust: 70 },
    mgr: { trust: 60, warnings: 0, discipline: [], targets: null },
    market: { cond: 'balanced', regional: { NE: 1, SE: 1, MW: 1, SC: 1, MTN: 1, W: 1 }, nextId: 1, target: 280 },
    loads: {}, trucks: [], drivers: [], brokerRel: BROKERS.map(() => ({ trust: 50, loads: 0 })), threads: {}, events: { active: [], log: [], cooldown: {} },
    docs: [], ledger: [], ar: [], recs: [], reports: { daily: [], weekly: [] }, notifs: [], log: [], weather: [],
    academy: { done: {}, quiz: {}, tut: {} }, week: { gross: 0, miles: 0, deliveries: 0, ontime: 0, start: 0 }, snap: {}, watch: {}, acc: {},
    ui: { tab: 'dashboard', openThread: null }, exam: o.mode === 'exam' ? { start: 0, end: (M.examHours || 48) * 60, done: false } : null, ended: null,
  };
  const trucks = o.mode === 'sandbox' ? clamp(+o.trucks || 2, 1, 10) : M.trucks;
  makeFleet(S, trucks, o.mode === 'academy' || o.mode === 'junior');
  if (o.mode === 'professional' || o.mode === 'hardcore') S.player.position = 'dispatcher';
  seedMarket(S, 280);
  S.mgr.targets = targetsFor(S);
  for (let i = 0; i < 3; i++) dailyWeather(S);
  // Threads
  ensureThread(S, 'mgr', { kind: 'manager', name: C.mgr.name, sub: `${C.mgr.title} · ${C.name}` });
  ensureThread(S, 'team', { kind: 'team', name: 'Dispatch Team', sub: 'Carlos, Ashley, Dev (fictional coworkers)' });
  for (const d of S.drivers) driverThread(S, d);
  postMsg(S, 'mgr', 'them', `${firstName(C.mgr.name)}: Welcome to ${C.name}, ${S.player.name}. You're running ${trucks === 1 ? 'one truck' : trucks + ' trucks'}. Weekly targets: ${money(S.mgr.targets.gross)} gross, ${S.mgr.targets.ontime}% on-time, $${S.mgr.targets.rpm.toFixed(2)}/mi. ${C.mgr.style === 'demanding' ? 'Don\'t waste my time.' : 'Ask if you need anything.'}`);
  postMsg(S, 'team', 'them', 'Ashley (Senior Dispatcher): Welcome aboard! Tip: check HOS before you book anything.');
  for (const d of S.drivers) { const tr = truckOfDriver(S, d); postMsg(S, 'drv:' + d.id, 'them', d.id === 'd1' ? `Morning dispatch. Truck ${tr.unit} is fueled and ready in ${d.home}, ${CITIES[d.home][2]}. 53' ${tr.eq}. What do we have?` : `Hi, ${firstName(d.name)} here. Truck ${tr.unit} (${tr.eq}) is empty in ${d.home}.`); }
  makeDoc(S, 'carrier_packet', {}); S.docs[0].fields = [['Carrier', `${C.name} (fictional)`], ['MC / USDOT', `MC-${S.company.mc} / USDOT ${3000000 + ri(1000, 9999)}`], ['Insurance', 'Auto liability $1,000,000 · Cargo $100,000 (fictional)'], ['W-9', 'On file (fictional)'], ['Factoring', 'None'], ['Dispatch contact', `${S.player.name} · dispatch@${C.name.toLowerCase().replace(/[^a-z]/g, '')}.example`]]; S.docs[0].title = 'Carrier Packet · ' + C.name;
  notify(S, 'normal', `Welcome! ${trucks} truck${trucks > 1 ? 's' : ''} ready. Open the Load Board to find freight.`, { tab: 'loads' });
  log(S, `Career started: ${S.player.name} at ${C.name} (${o.mode} mode).`);
  return S;
}

// ---------- Weather & traffic ----------
function dailyWeather(S) {
  const m = month(S.t), winter = m >= 10 || m <= 2;
  S.weather = S.weather.filter(w => w.until > S.t);
  const n = ri(1, S.cfg.mode === 'hardcore' ? 4 : 2);
  for (let i = 0; i < n; i++) {
    const kind = winter ? pick(['snow', 'snow', 'ice', 'rain', 'fog']) : pick(['storm', 'rain', 'rain', 'fog', 'wind']);
    const lat = winter && (kind === 'snow' || kind === 'ice') ? 40 + rand() * 7 : 30 + rand() * 15, lon = -120 + rand() * 45;
    S.weather.push({ id: uid('wx'), kind, pos: [lat, lon], r: ri(60, 160), sev: { snow: 0.55, ice: 0.45, rain: 0.85, fog: 0.7, storm: 0.6, wind: 0.75 }[kind], until: S.t + ri(8, 30) * 60, drift: [rand() * 0.02, 0.03 + rand() * 0.05] });
  }
}
export function speedFactor(S, pos) {
  let f = 1; const lh = minuteOfDay(S.t) / 60;
  for (const w of S.weather) if (hav(pos, w.pos) < w.r) f = Math.min(f, w.sev);
  const rush = (lh >= 6.5 && lh < 9) || (lh >= 15.5 && lh < 18.5);
  if (rush) for (const c in HUBS) if (HUBS[c] >= 5 && hav(pos, ll(c)) < 25) { f = Math.min(f, 0.6); break; }
  return f;
}
export const trafficZones = S => { const lh = minuteOfDay(S.t) / 60; const rush = (lh >= 6.5 && lh < 9) || (lh >= 15.5 && lh < 18.5); return rush ? Object.keys(HUBS).filter(c => HUBS[c] >= 5) : []; };

// ---------- Truck lifecycle ----------
function startNext(S, tr) {
  if (tr.cur || !tr.plan.length) return;
  const id = tr.plan.shift(), L = S.loads[id]; if (!L || L.st === 'cancelled') return startNext(S, tr);
  tr.cur = id; L.st = 'enroute_pu'; L.dispatched = S.t;
  const rt = route(tr.city || tr.pos, L.o); tr.route = rt; tr.prog = 0; tr.leg = 'pu'; L.dhActual = Math.round(rt?.miles || 0);
  if (!rt || rt.miles < 1) arrive(S, tr); else { tr.status = 'driving'; tr.city = null; }
  const d = driverOf(S, tr.driverId);
  postMsg(S, 'drv:' + d.id, 'them', `Heading to ${L.o} for ${L.id}. ${Math.round(rt?.miles || 0)} miles deadhead. Pickup ${fmtWindow(L.pu[0], L.pu[1], L.o)}.`);
  driverThread(S, d);
  log(S, `Truck ${tr.unit} dispatched to ${L.o} for ${L.id}.`);
}
function arrive(S, tr) {
  const L = S.loads[tr.cur], d = driverOf(S, tr.driverId); if (!L) { tr.status = 'idle'; return; }
  tr.pos = tr.route ? tr.route.pts[tr.route.pts.length - 1] : tr.pos; tr.trail.push({ pts: tr.route?.pts || [], t: S.t }); if (tr.trail.length > 6) tr.trail.shift();
  if (tr.leg === 'pu') {
    tr.status = 'at_pu'; L.st = 'at_pu'; L.puArr = S.t; tr.svcLeft = ri(75, 150); tr.svcStart = null; tr.city = L.o;
    const late = S.t > L.pu[1], mins = Math.round(S.t - L.pu[1]);
    record(S, { type: 'pickup', loadId: L.id, late, mins: late ? mins : 0, notified: !!L.notified });
    if (late) { S.company.rep = clamp(S.company.rep - (L.notified ? 0.5 : 2)); notify(S, 'important', `Truck ${tr.unit} arrived ${Math.round(mins / 60 * 10) / 10}h late for pickup ${L.id}.`, { tab: 'loads', id: L.id }); if (!L.notified) { tr.svcLeft += 120; } }
    postMsg(S, 'drv:' + d.id, 'them', `At the shipper in ${L.o}${S.t < L.pu[0] ? `. Appointment isn't until ${fmtLocal(L.pu[0], L.o)}, I'll wait` : ', checking in now'}.`);
    ensureThread(S, 'shp:' + L.id, { kind: 'shipper', name: L.shipper.name, sub: `Shipper · ${L.o} · ${L.shipper.phone}`, city: L.o, ref: { loadId: L.id } });
  } else if (tr.leg === 'del') {
    tr.status = 'at_del'; L.st = 'at_del'; L.delArr = S.t; tr.svcLeft = ri(60, 140); tr.svcStart = null; tr.city = L.d;
    postMsg(S, 'drv:' + d.id, 'them', `At the receiver in ${L.d}.`);
    ensureThread(S, 'rcv:' + L.id, { kind: 'receiver', name: L.receiver.name, sub: `Receiver · ${L.d} · ${L.receiver.phone}`, city: L.d, ref: { loadId: L.id } });
  } else if (tr.leg === 'home') { tr.status = 'idle'; tr.city = d.home; holdTruck(S, tr, 34, `Home time in ${d.home}`); homeTimeGiven(S, d); }
  tr.route = null; tr.prog = 0;
}
function pickedUp(S, tr, L) {
  const d = driverOf(S, tr.driverId);
  L.st = 'enroute_del'; L.loadedT = S.t;
  makeDoc(S, 'bol', { L, truckId: tr.id, driverId: d.id, extra: { trailer: 'TR' + tr.unit, driver: d.name }, tier: currentTier(S, MODES[S.cfg.mode]) });
  tr.route = route(L.o, L.d); tr.prog = 0; tr.leg = 'del'; tr.status = 'driving'; tr.city = null;
  postMsg(S, 'drv:' + d.id, 'them', `Loaded and rolling to ${L.d}. BOL is in Documents.`);
  notify(S, 'info', `${L.id} picked up by Truck ${tr.unit}.`, { tab: 'documents' });
  log(S, `${L.id} loaded in ${L.o}. Truck ${tr.unit} rolling to ${L.d}.`);
}
function delivered(S, tr, L) {
  const d = driverOf(S, tr.driverId);
  L.st = 'delivered'; L.delT = S.t;
  const late = L.delArr > L.del[1], mins = late ? Math.round(L.delArr - L.del[1]) : 0;
  const strict = MODES[S.cfg.mode].strictAppt; let penalty = 0;
  if (late && !L.notified && !L.rescheduled) penalty = Math.round(L.rate * (strict ? 0.1 : 0.05));
  else if (late && strict && !L.rescheduled) penalty = Math.round(L.rate * 0.03);
  if (penalty) ledger(S, -penalty, 'penalties', `Late delivery penalty ${L.id}`, { loadId: L.id });
  S.company.rep = clamp(S.company.rep + (late ? (L.notified ? -1 : -4) : 0.8)); S.company.cust = clamp(S.company.cust + (late ? -3 : 1));
  const dh = L.dhActual ?? 0, miles = L.mi + dh;
  ledger(S, -miles * d.pay, 'driver pay', `${d.name}: ${miles} mi × $${d.pay.toFixed(2)} (${L.id})`, { loadId: L.id, truckId: tr.id });
  const cause = late ? (L.slack != null && L.slack < 120 ? 'player' : (L.delayH || 0) > 0 ? 'unavoidable' : 'preventable') : null;
  record(S, { type: 'delivery', loadId: L.id, late, mins, notified: !!L.notified, rate: L.rate, mi: L.mi, dh, city: L.d, penalty, cause, slackAtBooking: L.slack });
  S.week.gross += L.rate; S.week.miles += miles; S.week.deliveries++; if (!late) S.week.ontime++;
  S.ar.push({ id: uid('ar'), loadId: L.id, br: L.br, amt: L.rate + (L.accApproved || 0), status: 'uninvoiced', earned: S.t });
  makeDoc(S, 'pod', { L, truckId: tr.id, driverId: d.id, extra: { t: S.t, driver: d.name, exceptions: L.exception || 'None noted' }, tier: currentTier(S, MODES[S.cfg.mode]) });
  addXp(S, late ? 10 : 40, `${late ? 'Late' : 'On-time'} delivery ${L.id}`);
  const est = estimate(S, L, dh);
  if (est.rpmLoaded > 2.4) relChange(S, d, { sat: 3, mood: 2 }, `Good paying load ${L.id} ($${est.rpmLoaded.toFixed(2)}/mi)`, 'pos');
  else if (est.rpmLoaded < 1.9 || dh > 250) { d.badLoads++; relChange(S, d, { sat: -3, mood: -2 }, `Poor load ${L.id} (${dh} deadhead, $${est.rpmLoaded.toFixed(2)}/mi)`, 'neg'); }
  if (late && !L.notified) relChange(S, d, { stress: 4 }, `Late delivery ${L.id}`, 'neg', false);
  const n = S.recs.filter(r => r.type === 'delivery').length; if (n === 1) award(S, 'first_delivery'); if (n === 10) award(S, 'ten_deliveries');
  postMsg(S, 'drv:' + d.id, 'them', `Empty in ${L.d}. POD is signed and uploaded.${tr.plan.length ? '' : ' What\'s next?'}`); if (!tr.plan.length) d.lastUnanswered = d.lastUnanswered || S.t;
  notify(S, late ? 'important' : 'normal', `${L.id} delivered${late ? ` ${Math.round(mins / 6) / 10}h late` : ' on time'}${penalty ? ` (penalty ${money(penalty)})` : ''}. Review the POD and send the invoice.`, { tab: 'documents' });
  log(S, `${L.id} delivered in ${L.d}${late ? ' LATE' : ' on time'}. Earned ${money(L.rate)}.`, late ? 'bad' : 'good');
  if (L.detMin >= 15 && !L.detClaimed) notify(S, 'normal', `${L.id}: ${Math.round(L.detMin / 6) / 10}h of possible detention. Request it from the broker (Documents or chat).`, { tab: 'documents' });
  tr.cur = null; tr.status = 'idle'; tr.leg = null; tr.city = L.d; tr.pos = ll(L.d);
  if (S.cfg.autoInvoice) createInvoice(S, L.id, false);
  startNext(S, tr);
}
function homeTimeGiven(S, d) {
  relChange(S, d, { sat: 10, mood: 12, rel: 6, stress: -15, fatigue: -40 }, 'Got home time', 'pos'); d.homeReq = null;
  for (const p of d.promises) if (!p.done && !p.broken && /home/.test(p.what)) { p.done = true; relChange(S, d, { trust: 8 }, `Promise kept: ${p.what}`, 'pos'); }
  record(S, { type: 'home_time', drv: d.id });
}

function truckStep(S, tr, dt) {
  const d = driverOf(S, tr.driverId); if (!d || d.status !== 'active') return;
  const dtH = dt / 60, lh = localMinute(S.t, nearestCity(tr.pos).city) / 60;
  const tick = st => { hosTick(d.hos, st, dtH, S.t); fatigueTick(d, st, dtH, lh); };
  if (tr.hold) {
    if (S.t < tr.hold.until) { tick(tr.hold.st || 'OFF'); if (tr.status === 'at_pu' || tr.status === 'at_del') { const L = S.loads[tr.cur]; if (L && tr.svcStart != null) L.detMin = (L.detMin || 0) + dt * (S.t - Math.max(tr.svcStart, L.st === 'at_pu' ? L.pu[0] : L.del[0]) > 120 ? 1 : 0); } return; }
    const was = tr.hold.reason; tr.hold = null; if (/Breakdown|Repair|Out of service/i.test(was)) notify(S, 'normal', `Truck ${tr.unit} is moving again (${was}).`, { tab: 'trucks', id: tr.id });
  }
  const L = tr.cur ? S.loads[tr.cur] : null;
  switch (tr.status) {
    case 'idle': tick('OFF'); if (!tr.cur && tr.plan.length) startNext(S, tr); break;
    case 'break': case 'rest': tick(tr.status === 'rest' ? 'SB' : 'OFF'); if (S.t >= tr.restUntil) { tr.status = tr.route ? 'driving' : 'idle'; } break;
    case 'driving': {
      if (!tr.route) { tr.status = 'idle'; break; }
      const need = requiredStop(d.hos, S.t);
      if (need) { tr.status = need.kind === 'break' ? 'break' : 'rest'; tr.restUntil = S.t + need.hours * 60; tick('OFF'); if (need.kind !== 'break') { notify(S, 'info', `Truck ${tr.unit}: ${firstName(d.name)} starts a ${need.hours}-hour ${need.kind === 'restart' ? '34-hour restart' : 'rest'} (HOS).`, { tab: 'trucks', id: tr.id }); record(S, { type: 'hos_rest', drv: d.id }); } break; }
      const f = speedFactor(S, tr.pos) * (d.pers.includes('inexperienced') ? 0.95 : 1);
      const mi = 58 * f * dtH; const before = tr.prog; tr.prog = Math.min(tr.route.miles, tr.prog + mi); const moved = tr.prog - before;
      tr.pos = posAlong(tr.route, tr.prog); tr.odo += moved; tr.sinceService += moved; tr.fuelPct = Math.max(5, tr.fuelPct - moved / 13); if (tr.fuelPct < 15) tr.fuelPct = 95;
      const a = S.acc[tr.id] = S.acc[tr.id] || { fuel: 0, maint: 0, tolls: 0, miles: 0 };
      a.fuel += moved / S.cfg.costs.mpg * S.cfg.costs.fuel; a.maint += moved * S.cfg.costs.maint; a.tolls += tr.route.miles ? (tr.route.tolls || 0) * moved / tr.route.miles : 0; a.miles += moved;
      S.fleetMiles = (S.fleetMiles || 0) + moved; if (S.fleetMiles > 10000) award(S, 'road_warrior');
      tick('D');
      if (tr.prog >= tr.route.miles - 0.01) arrive(S, tr);
      break;
    }
    case 'at_pu': case 'at_del': {
      if (!L) { tr.status = 'idle'; break; }
      const win = tr.status === 'at_pu' ? L.pu : L.del;
      if (S.t < win[0]) { tick('OFF'); break; }
      if (tr.svcStart == null) tr.svcStart = Math.max(S.t, win[0]);
      tick('ON'); tr.svcLeft -= dt;
      if (S.t - Math.max(tr.svcStart, win[0]) > 120) L.detMin = (L.detMin || 0) + dt;
      if (tr.svcLeft <= 0) { if (tr.status === 'at_pu') pickedUp(S, tr, L); else delivered(S, tr, L); }
      break;
    }
    default: tick('OFF');
  }
}

// ---------- Main step (5 simulated minutes) ----------
export function step(S) {
  if (S.ended || (S.exam && S.exam.done)) return;
  const dt = 5; S.t += dt;
  marketTick(S, dt, (p, t, l) => notify(S, p, t, l));
  for (const tr of S.trucks) truckStep(S, tr, dt);
  for (const w of S.weather) { w.pos = [w.pos[0] + w.drift[0] * dt / 60, w.pos[1] + w.drift[1] * dt]; }
  if (S.t % 60 === 0) hourly(S);
  if (minuteOfDay(S.t) === 0) daily(S);
  if (S.exam && !S.exam.done && S.t >= S.exam.end) examFinish(S);
}
function hourly(S) {
  for (const tr of S.trucks) { const a = S.acc[tr.id]; if (a && a.miles > 0) { ledger(S, -a.fuel, 'fuel', `Fuel ${Math.round(a.miles)} mi, Truck ${tr.unit}`, { truckId: tr.id }); ledger(S, -a.maint, 'maintenance', `Maintenance reserve, Truck ${tr.unit}`, { truckId: tr.id }); if (a.tolls > 0.5) ledger(S, -a.tolls, 'tolls', `Tolls, Truck ${tr.unit}`, { truckId: tr.id }); S.acc[tr.id] = { fuel: 0, maint: 0, tolls: 0, miles: 0 }; } }
  maybeSpawnEvents(S); expireEvents(S);
  for (const d of S.drivers) driverHourly(S, d, (p, t, l) => notify(S, p, t, l));
  // Late-risk warnings
  for (const tr of S.trucks) { if (!tr.cur) continue; const L = S.loads[tr.cur], d = driverOf(S, tr.driverId); if (!L || !d || L.riskWarned) continue;
    const { legs } = truckLegs(S, tr); const p = planTrip(d.hos, S.t, legs.slice(0, L.st === 'enroute_pu' ? 2 : 1)); const lg = p.legs.find(x => x.label.endsWith('delivery')) || p.legs[p.legs.length - 1];
    if (lg && lg.late) { L.riskWarned = true; notify(S, 'urgent', `${L.id} is projected to deliver late (ETA ${fmtLocal(lg.arrive, L.d)}). Notify the broker or ask to move the appointment.`, { tab: 'loads', id: L.id }); } }
  // Driver-initiated chatter
  for (const d of S.drivers) { if (d.status !== 'active' || d.quiet) continue; const tr = truckOfDriver(S, d); if (!tr) continue;
    if (chance(0.012) && simDay(S.t) > 2 && !d.homeReq && S.t - d.joined > 3 * 1440) { d.homeReq = { by: S.t + ri(48, 96) * 60, t: S.t }; postMsg(S, 'drv:' + d.id, 'them', `Hey, I need to be home in ${d.home} by ${fmtLocal(d.homeReq.by, d.home)}. Can you plan for that?`); d.lastUnanswered = S.t; notify(S, 'normal', `${d.name} requested home time.`, { tab: 'messages', id: 'drv:' + d.id }); }
    else if (tr.status === 'driving' && chance(0.02)) postMsg(S, 'drv:' + d.id, 'them', pick(['Quick fuel stop, 20 minutes.', 'Traffic is moving OK.', 'Scale is open, crossing now.', 'Rain\'s picking up out here.', 'Grabbing coffee at the next stop.']));
    else if (tr.cur && !tr.plan.length && S.loads[tr.cur]?.st === 'enroute_del' && chance(0.04) && !d.askedNext) { d.askedNext = tr.cur; postMsg(S, 'drv:' + d.id, 'them', 'Do we have anything lined up after this one?'); d.lastUnanswered = S.t; }
  }
  // Brokers pitch loads to idle trucks
  if (chance(0.06)) { const tr = S.trucks.find(t => t.status === 'idle' && !t.cur && t.driverId); if (tr) { const cand = Object.values(S.loads).filter(l => l.st === 'posted' && (l.eq === tr.eq || l.eq === 'Power Only') && hav(ll(l.o), tr.pos) < 150); const l = cand[0]; if (l) { const th = brokerThread(S, l.br, l.id); postMsg(S, th.id, 'them', `${firstName(BROKERS[l.br].contact)}: Saw you have a truck near ${l.o}. I've got ${l.id} ${l.o} → ${l.d}, ${l.eq}, ${money(l.rate)}. Interested?`); } } }
  if (terminationRisk(S) >= 70 && !S._riskWarned) { S._riskWarned = true; notify(S, 'critical', 'Your termination risk is high. Review your manager\'s messages.', { tab: 'career' }); }
  if (S.player.owner && S.company.balance < -50000 && !S.cfg.unlimitedMoney) { S.ended = { type: 'bankrupt', t: S.t, reasons: ['Company cash balance fell below −$50,000'] }; S.run = false; }
}
function daily(S) {
  const c = S.cfg.costs;
  for (const tr of S.trucks) { ledger(S, -(c.insDay + c.truckDay + c.trailerDay), 'fixed costs', `Insurance & equipment payments, Truck ${tr.unit}`, { truckId: tr.id }); }
  ledger(S, -c.overheadDay * Math.max(1, S.trucks.length), 'overhead', 'Office, ELD, software, permits');
  dailyMarket(S); dailyWeather(S);
  // Collect payments that are due
  for (const a of S.ar) if (a.status === 'invoiced' && S.t >= a.due) {
    const B = BROKERS[a.br];
    if (!a.delayed && !chance(B.reliability)) { a.due += ri(3, 7) * 1440; a.delayed = true; notify(S, 'normal', `${B.name} is late paying invoice for ${a.loadId}.`, { tab: 'finances' }); continue; }
    a.status = 'paid'; a.paidT = S.t; const L = S.loads[a.loadId]; if (L) L.st = 'paid';
    ledger(S, a.amt, 'freight payment', `Payment from ${B.name} for ${a.loadId}`, { loadId: a.loadId });
    if (a.fee) ledger(S, -a.fee, a.factored ? 'factoring fees' : 'quick pay fees', `${a.factored ? 'Factoring' : 'Quick pay'} fee ${a.loadId}`, { loadId: a.loadId });
    notify(S, 'info', `Payment received: ${money(a.amt)} for ${a.loadId}.`, { tab: 'finances' });
  }
  for (const o of S.player.offers) if (!o.done && S.t > o.expires) o.done = 'expired';
  endOfDay(S);
}

// ---------- Player actions ----------
const undoStack = [];
export const pushUndo = S => { if (!MODES[S.cfg.mode].retry) return; undoStack.push(serialize(S)); if (undoStack.length > 6) undoStack.shift(); };
export const canUndo = S => MODES[S.cfg.mode].retry && undoStack.length > 0;
export const popUndo = () => { const s = undoStack.pop(); return s ? deserialize(s) : null; };

export function negotiate(S, loadId, amount) {
  const L = S.loads[loadId]; if (!L || L.st !== 'posted') return { result: 'end', text: 'This load is no longer available.' };
  const r = negotiateCore(S, L, Math.round(+amount));
  const th = brokerThread(S, L.br, L.id); postMsg(S, th.id, 'me', `Can you do ${money(amount)} on ${L.id}?`); postMsg(S, th.id, 'them', r.text);
  S.watch[L.id] = true;
  return r;
}
export function acceptCounter(S, loadId) { const L = S.loads[loadId]; if (!L || !L.neg.lastOffer) return false; L.rate = L.neg.lastOffer; L.neg.agreed = L.rate; L.neg.ended = true; L.neg.lastOffer = null; const th = brokerThread(S, L.br, L.id); postMsg(S, th.id, 'me', `OK, ${money(L.rate)} works. Let's book it.`); postMsg(S, th.id, 'them', `Great, ${money(L.rate)} it is.`); return true; }

export function bookLoad(S, loadId, truckId, { acceptRisk = false } = {}) {
  const L = S.loads[loadId], tr = truckOf(S, truckId);
  if (!L) return { ok: false, msg: 'Load not found.' };
  if (L.st !== 'posted') return { ok: false, msg: L.st === 'gone' ? `${L.id} was booked by another dispatcher.` : `${L.id} is already booked (no double booking).` };
  if (!tr) return { ok: false, msg: 'Choose a truck.' };
  const chk = checkBooking(S, L, tr);
  if (!chk.ok) return { ok: false, msg: chk.blocks.join(' '), chk };
  const advanced = ['professional', 'hardcore', 'sandbox'].includes(S.cfg.mode);
  if (chk.risks.length && !acceptRisk) return { ok: false, needRisk: advanced, msg: advanced ? 'Commercially risky load. Confirm to accept the risk.' : `Blocked in ${S.cfg.mode} mode: ${chk.risks.join(' ')} Switch to a stronger load.`, chk };
  if (chk.risks.length && !advanced) return { ok: false, msg: chk.risks.join(' '), chk };
  pushUndo(S);
  const d = driverOf(S, tr.driverId);
  L.st = 'booked'; L.truckId = tr.id; L.bookedT = S.t; L.slack = Math.min(chk.puSlack, chk.delSlack); L.estAtBooking = chk.est; L.dhPlanned = chk.dh;
  const B = BROKERS[L.br], rel = S.brokerRel[L.br];
  const mkt = marketRpm(S, L.eq, L.o, L.d, L.mi);
  record(S, { type: 'book', loadId: L.id, lane: `${L.o} → ${L.d}`, rate: L.rate, posted: L.posted, rpmTotal: chk.est.rpmTotal, mktRpm: mkt * L.mi / (L.mi + chk.dh), dh: chk.dh, mi: L.mi, estProfit: Math.round(chk.est.profit), risky: chk.risks.length > 0, credit: B.credit, truck: tr.unit });
  if (L.neg.rounds) record(S, { type: 'neg', loadId: L.id, posted: L.posted, final: L.rate, gainPct: (L.rate - L.posted) / L.posted, outcome: L.neg.ended && L.rate === L.posted ? 'end' : 'deal' });
  if (L.neg.rounds && (L.rate - L.posted) / L.posted >= 0.05) { S.player.negWins = (S.player.negWins || 0) + 1; if (S.player.negWins >= 3) award(S, 'negotiator'); }
  if (!rel.loads) { makeDoc(S, 'carrier_packet', {}); const doc = S.docs[0]; doc.title = `Carrier setup · ${B.name}`; doc.fields = [['Broker', B.name + ' (fictional)'], ['Carrier', S.company.name], ['Status', 'Carrier packet submitted and approved'], ['Credit score (simulated)', String(B.credit)], ['Payment terms', `Net ${B.days} / Quick pay ${B.quick}%`]]; }
  rel.loads++;
  makeDoc(S, 'ratecon', { L, truckId: tr.id, driverId: d.id, tier: currentTier(S, MODES[S.cfg.mode]) });
  const th = brokerThread(S, L.br, L.id); postMsg(S, th.id, 'them', `${firstName(B.contact)}: Rate confirmation for ${L.id} (${money(L.rate)}) sent. Please review, sign and return. Driver needs PU# ${L.puNo}.`);
  addXp(S, 15, `Booked ${L.id}`); if (S.recs.filter(r => r.type === 'book').length === 1) award(S, 'first_load');
  log(S, `Booked ${L.id} ${L.o} → ${L.d} at ${money(L.rate)} with ${B.name} for Truck ${tr.unit}.`, 'good');
  // Driver decides whether to accept the assignment
  const ev = evaluateAssignment(S, d, L, chk.est);
  if (!ev.accept) { L.unassigned = true; L.truckId = null; d.refused = L.id; d.refusals++; postMsg(S, 'drv:' + d.id, 'them', ev.reason); notify(S, 'urgent', `${d.name} refused ${L.id}. Talk to him (offer a bonus?), reassign it or cancel with the broker.`, { tab: 'messages', id: 'drv:' + d.id }); record(S, { type: 'refusal', drv: d.id, loadId: L.id }); return { ok: true, refused: true, msg: `${firstName(d.name)} refused the load: "${ev.reason}"`, chk }; }
  assignToTruck(S, L, tr, d);
  return { ok: true, msg: `Booked ${L.id} on Truck ${tr.unit}.`, chk };
}
function assignToTruck(S, L, tr, d) {
  L.truckId = tr.id; L.unassigned = false; d.refused = null;
  tr.plan.push(L.id); L.st = 'booked';
  makeDoc(S, 'assignment', { L, truckId: tr.id, driverId: d.id }); const doc = S.docs[0]; doc.fields = [['Driver', d.name], ['Truck / Trailer', `${tr.unit} / TR${tr.unit}`], ['Load #', L.id], ['Pickup', `${L.shipper.name}, ${L.shipper.addr}`], ['Pickup window', fmtWindow(L.pu[0], L.pu[1], L.o)], ['PU #', L.puNo], ['Delivery', `${L.receiver.name}, ${L.receiver.addr}`], ['Delivery window', fmtWindow(L.del[0], L.del[1], L.d)], ['Commodity / weight', `${L.cm} · ${L.wt.toLocaleString()} lb`], ['Notes', L.reqs.join('; ')]];
  postMsg(S, 'drv:' + d.id, 'me', `New load ${L.id}: ${L.o} → ${L.d}. Pickup ${fmtWindow(L.pu[0], L.pu[1], L.o)}, delivery ${fmtWindow(L.del[0], L.del[1], L.d)}. Details in your load assignment.`, { auto: true });
  postMsg(S, 'drv:' + d.id, 'them', pick(['Got it. Thanks!', 'Copy, I\'ll plan for it.', 'Works for me.', '10-4.']));
  d.lastUnanswered = null; if (d.askedNext) d.askedNext = null;
  if (!tr.cur && tr.status === 'idle' && !(tr.hold && tr.hold.until > S.t)) startNext(S, tr);
}
export function reassign(S, loadId, truckId) {
  const L = S.loads[loadId], tr = truckOf(S, truckId); if (!L || !L.unassigned) return { ok: false, msg: 'Load is not waiting for a truck.' };
  const tmp = { ...L, st: 'posted' }; const chk = checkBooking(S, tmp, tr); if (!chk.ok) return { ok: false, msg: chk.blocks.join(' ') };
  const d = driverOf(S, tr.driverId); const ev = evaluateAssignment(S, d, L, chk.est);
  if (!ev.accept) { postMsg(S, 'drv:' + d.id, 'them', ev.reason); return { ok: false, msg: `${firstName(d.name)} also refused: "${ev.reason}"` }; }
  const old = S.drivers.find(x => x.refused === L.id); if (old) old.refused = null;
  assignToTruck(S, L, tr, d); return { ok: true, msg: `${L.id} assigned to Truck ${tr.unit}.` };
}
export function cancelBooked(S, loadId) {
  const L = S.loads[loadId]; if (!L) return { ok: false };
  if (!['booked', 'enroute_pu'].includes(L.st)) return { ok: false, msg: 'Too late to cancel: the freight is already on the truck or delivered.' };
  pushUndo(S);
  const tr = truckOf(S, L.truckId), d = tr ? driverOf(S, tr.driverId) : null;
  cancelLoadInternal(S, L, 'player');
  S.brokerRel[L.br].trust = clamp(S.brokerRel[L.br].trust - 15); S.company.rep = clamp(S.company.rep - 2); S.mgr.trust = clamp(S.mgr.trust - 3);
  const th = brokerThread(S, L.br, L.id); postMsg(S, th.id, 'me', `Sorry, we have to cancel ${L.id}.`); postMsg(S, th.id, 'them', `${firstName(BROKERS[L.br].contact)}: That puts me in a tough spot with my shipper. Noted.`);
  if (d) { d.planChanges++; relChange(S, d, { rel: -2, trust: -2 }, `Plan changed: ${L.id} cancelled`, 'neg'); postMsg(S, 'drv:' + d.id, 'me', `${L.id} is cancelled. Stand by for a new plan.`, { auto: true }); }
  if (tr && !tr.cur) startNext(S, tr);
  return { ok: true, msg: `${L.id} cancelled. Broker relationship damaged.` };
}
export function bookAuto(S, L) {
  const opts = S.trucks.filter(t => t.driverId).map(tr => ({ tr, chk: checkBooking(S, L, tr) })).filter(x => x.chk.ok && !x.chk.risks.length).sort((a, b) => b.chk.est.profit - a.chk.est.profit);
  if (!opts.length) return { ok: false, msg: 'none of your trucks can legally make the pickup/delivery windows, or the load is incompatible/risky.' };
  const r = bookLoad(S, L.id, opts[0].tr.id); return { ...r, unit: opts[0].tr.unit };
}
export function changeAppt(S, L, which, hours) {
  if (which === 'pu' && !['booked', 'enroute_pu'].includes(L.st)) return { ok: false, msg: 'Pickup already happened.' };
  if (['delivered', 'invoiced', 'paid', 'cancelled'].includes(L.st)) return { ok: false, msg: 'Load is already delivered.' };
  const B = BROKERS[L.br]; const p = { tough: 0.45, fair: 0.7, flexible: 0.85, rushed: 0.55, shady: 0.9 }[B.style] + (S.brokerRel[L.br].trust - 50) / 200 - (hours < 0 ? 0.25 : 0) - Math.abs(hours) / 48;
  if (!chance(clamp(p, 0.05, 0.95))) return { ok: false, msg: `Shipper/receiver can't move it ${Math.abs(hours)}h ${hours < 0 ? 'earlier' : 'later'}. Appointment stays.` };
  const old = [...L[which]]; L[which] = [old[0] + hours * 60, old[1] + hours * 60];
  const tr = truckOf(S, L.truckId);
  if (tr) { const d = driverOf(S, tr.driverId); const { legs } = truckLegs(S, tr); const pl = planTrip(d.hos, S.t, legs); if (pl.legs.some(x => x.late)) { L[which] = old; return { ok: false, msg: 'They could move it, but that would make another booked load on this truck impossible. Kept the original time.' }; } }
  if (which === 'del' && hours > 0) { L.rescheduled = true; L.riskWarned = false; } L.notified = true;
  record(S, { type: 'appt_change', loadId: L.id, which, hours });
  return { ok: true };
}
export function requestAccessorial(S, L, kind) {
  const B = BROKERS[L.br];
  if (kind === 'detention') {
    const h = Math.round((L.detMin || 0) / 15) / 4; if (L.detClaimed) return { ok: false, msg: 'Detention was already requested for this load.' };
    if (h < 0.25) return { ok: false, msg: 'Our records show the truck was within the 2 free hours. No detention due.' };
    const amt = Math.round(h * 50); L.detClaimed = true;
    makeDoc(S, 'detention', { L, extra: { facility: L.receiver.name, reason: `${h} h beyond 2 free hours`, amount: amt, arrived: L.delArr ? fmtLocal(L.delArr, L.d) : fmtLocal(L.puArr, L.o), departed: L.delT ? fmtLocal(L.delT, L.d) : '—', evidence: L.notified ? 'ELD timestamps + broker notified during the delay' : 'ELD timestamps only (broker not notified in real time)' } });
    const p = B.reliability * (L.notified ? 1 : 0.45);
    if (chance(p)) { L.accApproved = (L.accApproved || 0) + amt; const a = S.ar.find(x => x.loadId === L.id); if (a && a.status !== 'paid') a.amt += amt; else ledger(S, amt, 'detention', `Detention ${L.id}`, { loadId: L.id }); return { ok: true, msg: `Approved: ${h} h detention = ${money(amt)}. We'll add it to the invoice.` }; }
    return { ok: false, msg: L.notified ? 'We can\'t approve that one; the receiver disputes the times.' : 'Denied: we were never notified during the delay. Detention must be reported in real time.' };
  }
  if (kind === 'tonu') { if (L.st !== 'cancelled' || L.cancelWhy === 'player') return { ok: false, msg: 'TONU only applies when the load is cancelled after your truck was dispatched.' }; if (L.tonuClaimed) return { ok: false, msg: 'Already requested.' }; L.tonuClaimed = true; makeDoc(S, 'tonu', { L, extra: { reason: 'Truck ordered not used', amount: 150, evidence: 'Dispatch record', facility: L.shipper.name } }); if (chance(B.reliability)) { ledger(S, 150, 'TONU income', `TONU ${L.id}`, { loadId: L.id }); return { ok: true, msg: 'TONU approved: $150.' }; } return { ok: false, msg: 'We\'re still reviewing the TONU.' }; }
  if (kind === 'layover') { const lay = L.rescheduled && (L.delayH || 0) >= 14; if (!lay) return { ok: false, msg: 'Layover applies only when the truck is held overnight (24h) by the shipper/receiver.' }; if (L.layClaimed) return { ok: false, msg: 'Already requested.' }; L.layClaimed = true; makeDoc(S, 'layover', { L, extra: { reason: 'Held overnight due to reschedule', amount: 250, facility: L.receiver.name, evidence: 'Rescheduled appointment confirmation' } }); if (chance(B.reliability * 0.8)) { L.accApproved = (L.accApproved || 0) + 250; return { ok: true, msg: 'Layover approved: $250.' }; } return { ok: false, msg: 'Layover denied.' }; }
  return { ok: false, msg: 'Unknown request.' };
}
export function startRest(S, d) {
  const tr = truckOfDriver(S, d); if (!tr) return { ok: false, msg: 'No truck.' };
  if (tr.hold && tr.hold.until > S.t && tr.hold.st === 'SB') return { ok: false, msg: 'I\'m already on my break.' };
  holdTruck(S, tr, 10, 'Rest break (10h)', 'SB');
  const tired = d.stats.fatigue > 50;
  relChange(S, d, { trust: tired ? 5 : 1, mood: tired ? 4 : 1 }, tired ? 'Dispatcher approved rest when tired' : 'Dispatcher scheduled rest', 'pos');
  if (tired) { record(S, { type: 'rest_ok', drv: d.id, name: d.name }); S.player.rests = (S.player.rests || 0) + 1; if (S.player.rests >= 5) award(S, 'safety_first'); }
  const L = tr.cur ? S.loads[tr.cur] : null;
  if (L) { const { legs } = truckLegs(S, tr); const p = planTrip(d.hos, S.t, legs.slice(0, 2)); if (p.legs.some(x => x.late)) notify(S, 'important', `Resting ${firstName(d.name)} makes ${L.id} late. Ask the broker to move the appointment.`, { tab: 'loads', id: L.id }); }
  return { ok: true };
}
export function acceptAssignment(S, d, bonus) {
  if (!d.refused) return false; const L = S.loads[d.refused]; if (!L) { d.refused = null; return false; }
  const p = 0.35 + bonus / 400 + d.stats.rel / 250;
  if (!chance(clamp(p, 0, 0.95))) return false;
  const tr = truckOfDriver(S, d); const tmp = { ...L, st: 'posted' }; const chk = checkBooking(S, tmp, tr); if (!chk.ok) return false;
  ledger(S, -bonus, 'driver pay', `Bonus to ${d.name} for ${L.id}`, { loadId: L.id }); relChange(S, d, { sat: 3 }, `Bonus $${bonus} for ${L.id}`, 'pos');
  assignToTruck(S, L, tr, d); return true;
}
export function sendHome(S, d) {
  const tr = truckOfDriver(S, d); if (!tr || tr.cur || tr.plan.length) return { ok: false, msg: 'Finish or cancel the current plan first.' };
  if (tr.city === d.home) { holdTruck(S, tr, 34, `Home time in ${d.home}`); homeTimeGiven(S, d); return { ok: true, msg: `${firstName(d.name)} is home for 34 hours.` }; }
  const rt = route(tr.city || tr.pos, d.home); tr.route = rt; tr.prog = 0; tr.leg = 'home'; tr.status = 'driving'; tr.city = null;
  return { ok: true, msg: `${firstName(d.name)} is driving home (${Math.round(rt.miles)} mi deadhead, then 34h home time).` };
}
export function serviceTruck(S, tr) { if (tr.cur || tr.status !== 'idle') return { ok: false, msg: 'Service trucks while idle.' }; const c = 350 + Math.round(tr.sinceService / 100) * 6; ledger(S, -c, 'maintenance', `Preventive maintenance Truck ${tr.unit}`, { truckId: tr.id }); holdTruck(S, tr, 4, 'Preventive maintenance'); tr.sinceService = 0; record(S, { type: 'pm', truck: tr.unit }); return { ok: true, msg: `PM service scheduled: ${money(c)}, 4 hours.` }; }
export function hireDriver(S, truckId, tplName) {
  const tr = truckOf(S, truckId); if (!tr || tr.driverId) return { ok: false, msg: 'Truck already has a driver.' };
  const tpl = DRIVER_POOL.find(p => p.name === tplName); if (!tpl || S.drivers.some(d => d.name === tpl.name && d.status === 'active')) return { ok: false, msg: 'Candidate unavailable.' };
  const id = 'd' + (S.drivers.length + 1); const d = makeDriver(tpl, id, S.cfg.mode === 'academy'); d.truckId = tr.id; d.joined = S.t; S.drivers.push(d); tr.driverId = id; tr.status = 'idle';
  ledger(S, -1500, 'recruiting', `Hiring & orientation: ${d.name}`); holdTruck(S, tr, 24, 'New driver orientation'); driverThread(S, d); postMsg(S, 'drv:' + id, 'them', `Hi, ${firstName(d.name)} here. Excited to start. Orientation done tomorrow.`);
  return { ok: true, msg: `${d.name} hired for Truck ${tr.unit}.` };
}
export function buyTruck(S, eq) { if (!S.player.owner && S.cfg.mode !== 'sandbox') return { ok: false, msg: 'Only company owners (or Sandbox) can buy trucks.' }; if (S.company.balance < 15000 && !S.cfg.unlimitedMoney) return { ok: false, msg: 'Need $15,000 down payment.' }; const r = addTruckAndDriver(S, null, false); if (!r) return { ok: false, msg: 'No drivers available to hire.' }; r.tr.eq = eq || r.tr.eq; ledger(S, -15000, 'equipment', `Down payment Truck ${r.tr.unit}`); return { ok: true, msg: `Truck ${r.tr.unit} added with driver ${r.drv.name}.` }; }

export function createInvoice(S, loadId, quick) {
  const L = S.loads[loadId], a = S.ar.find(x => x.loadId === loadId);
  if (!L || !a) return { ok: false, msg: 'Load is not delivered yet.' };
  if (a.status !== 'uninvoiced') return { ok: false, msg: 'Already invoiced.' };
  const B = BROKERS[L.br]; let amt = a.amt; const lines = [];
  if (L.accApproved) lines.push(['Approved accessorials', L.accApproved]);
  const issues = L.docIssues || []; let note = '';
  const rateIssue = issues.find(i => i.key === 'rate'); if (rateIssue) { const shown = +rateIssue.shown.replace(/[^\d]/g, ''); const diff = L.rate - shown; amt -= diff; note += ` Broker will pay the rate shown on the rate con you signed (−${money(diff)}).`; record(S, { type: 'doc_loss', loadId, amt: diff }); }
  const sig = issues.some(i => i.key === 'signature'); if (sig) note += ' Missing signature: payment delayed until a signed copy is provided.';
  a.amt = amt; a.status = 'invoiced'; a.invoiced = S.t;
  const fact = S.cfg.costs.factoring;
  a.due = S.t + (fact ? 1440 : quick ? 2 * 1440 : B.days * 1440) + (sig ? 10 * 1440 : 0) + (issues.length && !rateIssue && !sig ? 5 * 1440 : 0);
  a.fee = fact ? Math.round(amt * S.cfg.costs.factorPct) / 100 : quick ? Math.round(amt * B.quick) / 100 : 0; a.factored = fact; a.quick = quick;
  L.st = 'invoiced';
  makeDoc(S, 'invoice', { L, extra: { no: 'INV-' + L.id.slice(3), lines, total: amt, quick } });
  log(S, `Invoice sent for ${L.id}: ${money(amt)} (${fact ? 'factored' : quick ? 'quick pay' : 'net ' + B.days}).`);
  return { ok: true, msg: `Invoice sent: ${money(amt)}.${note}` };
}

export function resolveEvent(S, evId, idx) { pushUndo(S); return resolveEventCore(S, evId, idx); }

// Agent API given to the offline brains (all validated here).
export const agentApi = S => ({
  negotiate: (L, amt) => { const r = negotiateCore(S, L, amt); S.watch[L.id] = true; return r; },
  bookAuto: L => bookAuto(S, L),
  changeAppt: (L, which, h) => changeAppt(S, L, which, h),
  requestAccessorial: (L, k) => requestAccessorial(S, L, k),
  startRest: d => startRest(S, d),
  acceptAssignment: (d, b) => acceptAssignment(S, d, b),
});
export const replyTo = (S, th, text) => handleMessage(S, th, text, agentApi(S));

// ---------- Job change / restart ----------
export function acceptJob(S, offerId) {
  const o = S.player.offers.find(x => x.id === offerId); if (!o || o.done) return { ok: false };
  const C = COMPANIES.find(c => c.id === o.company);
  S.player.history.unshift({ t: S.t, text: `Left ${S.company.name}; joined ${C.name} as ${POSITIONS.find(p => p.id === o.position).name}` });
  S.company.id = C.id; S.company.name = C.name; S.company.city = C.city; S.player.position = o.position; o.done = 'accepted';
  S.mgr = { trust: 60, warnings: 0, discipline: [], targets: null }; S.mgr.targets = targetsFor(S);
  ensureThread(S, 'mgr', { kind: 'manager', name: C.mgr.name, sub: `${C.mgr.title} · ${C.name}` }); S.threads.mgr.msgs = [];
  postMsg(S, 'mgr', 'them', `${firstName(C.mgr.name)}: Welcome to ${C.name}! Same fleet assignment, new expectations. Let's have a strong first week.`);
  return { ok: true };
}
export function startOwnCompany(S, name) {
  if (S.player.position !== 'ops' || S.player.rep < 70) return { ok: false, msg: 'Requires Operations Manager position and reputation 70+.' };
  S.player.owner = true; S.player.position = 'owner'; S.company = { ...S.company, id: 'own', name: name || `${S.player.name} Trucking LLC`, balance: 120000 };
  S.player.history.unshift({ t: S.t, text: `Founded ${S.company.name}` }); award(S, 'owner');
  COMPANIES.push({ id: 'own', name: S.company.name, city: S.company.city, mgr: { name: 'Pat Morgan', title: 'Accountant (advisor)', style: 'analytical', strict: 0.5, warmth: 0.7 } });
  ensureThread(S, 'mgr', { kind: 'manager', name: 'Pat Morgan', sub: 'Accountant · your company' });
  return { ok: true, msg: `You now own ${S.company.name}. Profits and losses are yours.` };
}

// ---------- Persistence ----------
export function serialize(S) { const { ui, _stop, _pauseReq, ...rest } = S; return JSON.stringify({ ...rest, rngT: S.t, epoch: getEpoch() }); }
export function deserialize(json) {
  const S = typeof json === 'string' ? JSON.parse(json) : json;
  if (!S || !S.v || !S.trucks) throw new Error('Not a DispatchSim save file.');
  if (S.v !== SAVE_VERSION) throw new Error(`Save version ${S.v} is not compatible with this build (${SAVE_VERSION}).`);
  setEpoch(S.epoch); setRng((S.seed + S.t) >>> 0);
  S.ui = { tab: 'dashboard', openThread: null }; S.run = false;
  return S;
}
export const summary = S => ({ name: S.player.name, company: S.company.name, mode: S.cfg.mode, day: simDay(S.t), position: position(S).name, balance: Math.round(S.company.balance), saved: Date.now() });
