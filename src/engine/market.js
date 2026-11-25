// Freight market engine: load generation, pricing, competition, expiry, negotiation and booking checks.
import { CITIES, HUBS, REGION_OF } from '../data/geo.js';
import { EQUIP, EQ_LIST, COMMODITY, REQS, TEAM_REQ, HAZMAT_REQ, BROKERS, SEASON, REGION_OUT, REGION_IN } from '../data/world.js';
import { rand, ri, pick, chance, wpick, clamp, round, hav } from './util.js';
import { route, roadMiles, ll } from './route.js';
import { localToT, dayIndex, month, weekday, minuteOfDay, cityTz, tzOff } from './time.js';
import { planTrip, HOS_RULES } from './hos.js';

const HUB_LIST = Object.keys(HUBS).filter(c => CITIES[c]);
const SHIP_A = ['Midwest', 'Pioneer', 'Summit', 'Heartland', 'Coastal', 'Liberty', 'Evergreen', 'Granite', 'Silver Creek', 'Blue Ridge', 'Riverside', 'Golden Valley', 'Northfield', 'Lone Star', 'Harbor'];
const SHIP_B = ['Paper Co.', 'Foods Inc.', 'Distribution Center', 'Manufacturing', 'Cold Storage', 'Steel Works', 'Supply Co.', 'Logistics Park', 'Beverage Co.', 'Retail DC', 'Lumber Yard', 'Plastics', 'Farms', 'Warehouse #4'];
const STREETS = ['Industrial Pkwy', 'Commerce Dr', 'Logistics Way', 'Distribution Blvd', 'Freight Ave', 'Enterprise Rd', 'Warehouse St', 'Gateway Dr'];
export const facility = city => ({ name: `${pick(SHIP_A)} ${pick(SHIP_B)}`, addr: `${ri(100, 9800)} ${pick(STREETS)}, ${city}, ${CITIES[city][2]}`, phone: `(555) 01${ri(10, 99)}`, hours: pick(['06:00–14:00', '07:00–15:00', '05:00–17:00', '24/7', '08:00–16:00']) });

export function marketRpm(S, eq, o, d, mi) {
  const m = month(S.t), wd = weekday(S.t);
  const cond = { soft: 0.9, balanced: 1.0, tight: 1.12 }[S.market.cond] || 1;
  const day = wd === 5 ? 1.05 : wd === 0 || wd === 6 ? 0.96 : 1.0;
  const dist = 0.78 + 160 / (mi + 140);
  const reg = (S.market.regional[REGION_OF(CITIES[o][2])] || 1) * REGION_OUT[REGION_OF(CITIES[o][2])] * REGION_IN[REGION_OF(CITIES[d][2])];
  return EQUIP[eq].base * SEASON[eq][m] * cond * day * dist * reg;
}

// Estimated operating cost for running `miles` total (loaded+deadhead) over `days`.
export function opCost(S, miles, days, tolls = 0) {
  const c = S.cfg.costs;
  const fuel = miles / c.mpg * c.fuel, driver = miles * c.drvCpm, maint = miles * c.maint;
  const fixed = days * (c.insDay + c.truckDay + c.trailerDay + c.overheadDay);
  return { fuel, driver, maint, fixed, tolls, total: fuel + driver + maint + fixed + tolls };
}

export function genLoad(S, postT = S.t) {
  const simple = S.cfg.mode === 'academy';
  let o = wpick(HUB_LIST, c => HUBS[c] * (S.market.regional[REGION_OF(CITIES[c][2])] || 1));
  // A share of postings appear near your trucks (load boards are searched by area, so nearby freight is what you see most)
  const act = S.trucks.filter(t => t.driverId); if (act.length && rand() < 0.35) { const tp = pick(act).pos; const near = HUB_LIST.filter(c => hav(ll(c), tp) < 260); if (near.length) o = wpick(near, c => HUBS[c]); }
  let d = wpick(HUB_LIST, c => HUBS[c]);
  let guard = 0;
  while ((d === o || hav(ll(o), ll(d)) < 60 || (simple && hav(ll(o), ll(d)) > 900)) && guard++ < 30) d = wpick(HUB_LIST, c => HUBS[c]);
  const rt = route(o, d); if (!rt) return null;
  const mi = Math.round(rt.miles);
  const q = rand(); const eq = q < 0.55 ? 'Dry Van' : q < 0.74 ? 'Reefer' : q < 0.86 ? 'Flatbed' : q < 0.93 ? 'Step Deck' : 'Power Only';
  const b = ri(0, BROKERS.length - 1), B = BROKERS[b];
  const rpm = marketRpm(S, eq, o, d, mi) * (0.9 + rand() * 0.22) * (B.style === 'shady' ? 1.12 : 1);
  const rate = Math.max(350, Math.round(mi * rpm / 5) * 5);
  const wt = Math.min(EQUIP[eq].maxWt + (chance(0.03) ? 2500 : 0), Math.round((eq === 'Power Only' ? 20000 + rand() * 22000 : 6000 + rand() * 39000) / 100) * 100);
  // Pickup window in shipper local time
  const di = dayIndex(postT) + (rand() < 0.35 ? 0 : rand() < 0.75 ? 1 : ri(2, 3));
  const appt = rand() < 0.6, lh = ri(5, 15);
  let puS = localToT(di, lh * 60, o); if (puS < postT + 120) puS = localToT(di + 1, lh * 60, o);
  const puE = puS + (appt ? 60 : ri(4, 8) * 60);
  // Delivery window: legal transit + buffer, aligned to receiver hours
  const drive = mi / 50, rests = Math.floor(drive / 11), transitMin = (drive + rests * 10 + (drive > 8 ? 0.5 : 0) + 2) * 60;
  const earliest = puS + transitMin + ri(1, 14) * 60;
  let dd = dayIndex(earliest), dh = ri(6, 15);
  let delS = localToT(dd, dh * 60, d); if (delS < earliest) delS = localToT(dd + 1, dh * 60, d);
  const delE = delS + (rand() < 0.55 ? 60 : ri(4, 8) * 60);
  const reqs = [];
  reqs.push(appt ? 'Appointment required' : 'FCFS (first come, first served)');
  if (chance(0.5)) reqs.push(pick(REQS.any.filter(x => !x.startsWith('Appointment') && !x.startsWith('FCFS'))));
  if (REQS[eq] && chance(0.85)) reqs.push(pick(REQS[eq]));
  const hazmat = eq === 'Dry Van' && chance(0.05), team = mi > 1400 && chance(0.12);
  if (hazmat) reqs.push(HAZMAT_REQ); if (team) reqs.push(TEAM_REQ);
  const budget = B.budget * (0.6 + rand() * 0.8);
  const id = 'DS-' + (30000 + (S.market.nextId++));
  return {
    id, br: b, o, d, eq, cm: pick(COMMODITY[eq]), wt, mi, rate, posted: rate, max: Math.round(rate * (1 + budget)), pt: postT,
    pu: [puS, puE], del: [delS, delE], reqs, hazmat, team, tolls: Math.round(rt.tolls), st: 'posted', bumped: false,
    ref: 'PO-' + ri(100000, 999999), puNo: 'PU' + ri(10000, 99999), shipper: facility(o), receiver: facility(d), neg: { rounds: 0, hist: [], ended: false },
    temp: eq === 'Reefer' ? pick([34, 36, -10, 0, 38]) : null, pieces: ri(8, 26),
  };
}

export function seedMarket(S, n) { for (let i = 0; i < n; i++) { const L = genLoad(S, S.t - ri(0, 600)); if (L) S.loads[L.id] = L; } }

// One 5-minute market step.
export function marketTick(S, dtMin, notify) {
  const wd = weekday(S.t), h = minuteOfDay(S.t) / 60;
  const posted = Object.values(S.loads).filter(l => l.st === 'posted');
  const busy = (wd === 0 || wd === 6 ? 0.35 : 1) * (h >= 6 && h <= 18 ? 1.4 : 0.45);
  const target = S.market.target || 230;
  const rate = busy * 9 * (posted.length < target ? 1.3 : 0.7); // loads per hour
  let n = rate * dtMin / 60; while (n > 0) { if (rand() < n) { const L = genLoad(S); if (L) S.loads[L.id] = L; } n -= 1; }
  const hard = S.cfg.mode === 'hardcore' ? 1.6 : S.cfg.mode === 'academy' ? 0.5 : 1;
  const comp = { soft: 0.7, balanced: 1, tight: 1.5 }[S.market.cond] * hard;
  for (const l of posted) {
    // Expire
    if (S.t > l.pu[1] - 30 || S.t - l.pt > 48 * 60) { delete S.loads[l.id]; continue; }
    // Competition: better-paying loads get covered faster
    const attract = clamp(l.rate / l.mi / 2.2, 0.5, 2.2);
    if (rand() < 0.018 * attract * comp * dtMin / 60 * 3) { l.st = 'gone'; l.goneBy = 'another dispatcher'; l.goneT = S.t; if (S.watch[l.id]) notify('normal', `${l.id} ${l.o} → ${l.d} was booked by another dispatcher.`, { tab: 'loads' }); continue; }
    // Urgent loads get rate bumps; soft markets sometimes drop
    if (!l.bumped && l.pu[0] - S.t < 8 * 60 && rand() < 0.02) { const up = 1 + 0.03 + rand() * 0.06; l.rate = Math.round(l.rate * up / 5) * 5; l.max = Math.round(l.max * up); l.bumped = true; l.rateChange = 'up'; }
    else if (!l.bumped && S.market.cond === 'soft' && rand() < 0.002) { l.rate = Math.round(l.rate * 0.96 / 5) * 5; l.bumped = true; l.rateChange = 'down'; }
  }
  // Clean gone loads after a while
  for (const l of Object.values(S.loads)) if (l.st === 'gone' && S.t - l.goneT > 90) delete S.loads[l.id];
}

export function dailyMarket(S) {
  if (S.cfg.mode === 'academy') { S.market.cond = 'balanced'; return; }
  const r = rand();
  const order = ['soft', 'balanced', 'tight'];
  let i = order.indexOf(S.market.cond);
  if (r < 0.25) i = Math.max(0, i - 1); else if (r > 0.75) i = Math.min(2, i + 1);
  if (S.cfg.mode === 'hardcore' && rand() < 0.3) i = 0;
  S.market.cond = order[i];
  for (const k in S.market.regional) S.market.regional[k] = round(clamp(S.market.regional[k] + (rand() - 0.5) * 0.08, 0.85, 1.18), 2);
}

// ---------- Truck availability & feasibility ----------
// Legs remaining for a truck's current work plus queued loads (used for availability & conflicts).
export function truckLegs(S, tr) {
  const legs = []; let pos = tr.pos, city = tr.city;
  if (tr.hold && tr.hold.until > S.t) legs.push({ miles: 0, wait: (tr.hold.until - S.t) / 60, label: 'hold' });
  const plan = [...(tr.cur ? [tr.cur] : []), ...tr.plan];
  plan.forEach((id, i) => {
    const L = S.loads[id]; if (!L) return;
    const isCur = i === 0 && tr.cur === id;
    if (!isCur || L.st === 'booked' || L.st === 'enroute_pu') {
      const miles = isCur && tr.route && tr.leg === 'pu' ? Math.max(0, tr.route.miles - tr.prog) : roadMiles(city ? city : pos, L.o);
      legs.push({ miles, winStart: L.pu[0], winEnd: L.pu[1], svc: 2, label: L.id + ' pickup', loadId: L.id, kind: 'pu' });
    }
    if (isCur && L.st === 'at_pu') legs.push({ miles: 0, svc: Math.max(0.25, (tr.svcLeft || 0) / 60), label: L.id + ' loading' });
    const delMiles = isCur && tr.route && tr.leg === 'del' ? Math.max(0, tr.route.miles - tr.prog) : L.mi;
    if (!(isCur && L.st === 'at_del')) legs.push({ miles: delMiles, winStart: L.del[0], winEnd: L.del[1], svc: 2, label: L.id + ' delivery', loadId: L.id, kind: 'del' });
    else legs.push({ miles: 0, svc: Math.max(0.25, (tr.svcLeft || 0) / 60), label: L.id + ' unloading' });
    city = L.d; pos = ll(L.d);
  });
  return { legs, endCity: city, endPos: pos };
}
export function availability(S, tr) {
  const drv = S.drivers.find(d => d.id === tr.driverId); if (!drv) return { t: S.t, city: tr.city, pos: tr.pos, hos: null };
  const { legs, endCity, endPos } = truckLegs(S, tr);
  const p = planTrip(drv.hos, S.t, legs);
  return { t: p.end, city: endCity, pos: endPos, hos: p.hos, plan: p };
}

export function compat(S, L, tr) {
  const drv = S.drivers.find(d => d.id === tr.driverId), out = [];
  if (!drv || drv.status !== 'active') out.push('No active driver assigned to this truck.');
  if (L.eq !== 'Power Only' && L.eq !== tr.eq) out.push(`Equipment mismatch: load needs ${L.eq}, truck ${tr.unit} is ${tr.eq}.`);
  if (L.wt > EQUIP[tr.eq].maxWt) out.push(`Overweight for this equipment: ${L.wt.toLocaleString()} lb exceeds ${EQUIP[tr.eq].maxWt.toLocaleString()} lb legal payload.`);
  if (L.team) out.push('Requires a team; your trucks run solo drivers.');
  if (L.hazmat && drv && !drv.hazmat) out.push(`${drv?.name.split(' ')[0]} has no hazmat endorsement.`);
  return out;
}

// Full booking feasibility for load L on truck tr.
export function checkBooking(S, L, tr) {
  const res = { ok: true, blocks: [], warns: [], risks: [] };
  const c = compat(S, L, tr); if (c.length) { res.ok = false; res.blocks.push(...c); }
  const drv = S.drivers.find(d => d.id === tr.driverId);
  if (!drv) return res;
  const av = availability(S, tr);
  const dh = roadMiles(av.city || av.pos, L.o);
  const p = planTrip(av.hos || drv.hos, av.t, [
    { miles: dh, winStart: L.pu[0], winEnd: L.pu[1], svc: 2, label: 'pickup' },
    { miles: L.mi, winStart: L.del[0], winEnd: L.del[1], svc: 2, label: 'delivery' },
  ]);
  const [pu, del] = p.legs;
  Object.assign(res, { dh, availT: av.t, availCity: av.city, puEta: pu.arrive, delEta: del.arrive, puSlack: pu.slack, delSlack: del.slack, rests: p.rests, breaks: p.breaks });
  if (pu.late) { res.ok = false; res.blocks.push(`Impossible pickup: earliest legal arrival is after the pickup window closes (${Math.round(-pu.slack / 60)}h late), including required HOS breaks and rest.`); }
  else if (del.late) { res.ok = false; res.blocks.push(`Impossible delivery: with 2h loading and legal HOS rest, the truck arrives ${Math.round(-del.slack / 60)}h after the delivery window closes.`); }
  else { if (pu.slack < 90) res.warns.push(`Tight pickup: only ${Math.round(pu.slack)} min of slack.`); if (del.slack < 120) res.warns.push(`Tight delivery: only ${Math.round(del.slack)} min of slack.`); }
  if (p.rests) res.warns.push(`Plan includes ${p.rests} mandatory 10-hour rest${p.rests > 1 ? 's' : ''} and ${p.breaks} 30-min break${p.breaks === 1 ? '' : 's'}.`);
  const est = estimate(S, L, dh);
  res.est = est;
  const B = BROKERS[L.br];
  if (est.profit < 0) res.risks.push(`Estimated loss of ${Math.round(-est.profit)} USD after operating costs.`);
  if (B.credit < 60) res.risks.push(`${B.name} has a low simulated credit score (${B.credit}). Payment risk.`);
  if (dh > 250) res.warns.push(`High deadhead: ${dh} empty miles.`);
  return res;
}

export function estimate(S, L, dh) {
  const total = L.mi + dh, days = total / 520 + 0.35;
  const cost = opCost(S, total, days, L.tolls || 0);
  return { dh, total, rpmLoaded: L.rate / L.mi, rpmTotal: L.rate / Math.max(1, total), cost: cost.total, costs: cost, profit: L.rate - cost.total, days };
}

// ---------- Negotiation ----------
const PATIENCE = { tough: 2, fair: 3, flexible: 4, rushed: 3, shady: 5 };
export function negotiate(S, L, offer) {
  const B = BROKERS[L.br], rel = S.brokerRel[L.br];
  const n = L.neg; if (n.ended) return { result: 'end', text: `${B.contact.split(' ')[0]}: We already settled this one.` };
  n.rounds++;
  const urgency = (L.pu[0] - S.t < 10 * 60 ? 0.04 : 0) + (S.t - L.pt > 6 * 60 ? 0.03 : 0) + (rel.trust - 50) / 1000;
  const hardMul = S.cfg.mode === 'hardcore' ? 0.97 : S.cfg.mode === 'academy' ? 1.03 : 1;
  const max = Math.round(L.max * (1 + urgency) * hardMul);
  const fn = B.contact.split(' ')[0];
  n.hist.push({ t: S.t, by: 'you', amt: offer });
  let out;
  if (offer <= L.rate) out = { result: 'accept', amount: offer, text: `${fn}: Sure, ${fmt$(offer)} works.` };
  else if (offer > L.posted * 1.35) { rel.trust = clamp(rel.trust - 3); out = { result: 'reject', text: `${fn}: ${fmt$(offer)} is way above market. I can't take that to my shipper.` }; if (B.style === 'tough') { n.ended = true; out.result = 'end'; out.text += ' We\'ll find another truck.'; } }
  else if (offer <= max * (B.style === 'tough' ? 0.97 : 1)) {
    if (B.style === 'tough' && n.rounds === 1 && chance(0.6)) { const c = Math.round((L.rate + offer) / 2 / 5) * 5; out = { result: 'counter', amount: c, text: `${fn}: I can't go to ${fmt$(offer)}. Meet me at ${fmt$(c)}?` }; }
    else if (chance(B.style === 'flexible' || B.style === 'shady' ? 0.92 : 0.8)) out = { result: 'accept', amount: offer, text: `${fn}: OK, ${fmt$(offer)}. Let's book it.` };
    else { const c = Math.round((L.rate + offer) / 2 / 5) * 5; out = { result: 'counter', amount: c, text: `${fn}: Shipper won't approve that. Best I can do is ${fmt$(c)}.` }; }
  } else if (offer <= max * 1.07) {
    const c = Math.round(max * (0.97 + rand() * 0.02) / 5) * 5;
    out = { result: 'counter', amount: Math.max(c, L.rate), text: `${fn}: That's more than I have. I can stretch to ${fmt$(Math.max(c, L.rate))}.` };
  } else out = { result: 'reject', text: `${fn}: Sorry, ${fmt$(offer)} doesn't work for us. Posted rate is ${fmt$(L.rate)}.` };
  if (out.result !== 'accept' && n.rounds >= PATIENCE[B.style]) { n.ended = true; if (out.result === 'counter') { out.result = 'final'; out.text += ' That is my final number.'; } else { out.result = 'end'; out.text += ` I need to move on. Rate stays ${fmt$(L.rate)}.`; } }
  if (out.result === 'accept') { L.rate = out.amount; n.ended = true; n.agreed = out.amount; }
  if (out.amount) n.hist.push({ t: S.t, by: 'broker', amt: out.amount, result: out.result });
  n.lastOffer = out.result === 'counter' || out.result === 'final' ? out.amount : null;
  return out;
}
export const fmt$ = n => '$' + Math.round(n).toLocaleString('en-US');
export { HOS_RULES };
