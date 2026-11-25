// Derived metrics shared by Dashboard, Finances and Reports. All values come from state records/ledger.
import { sum } from '../engine/util.js';
export function metrics(S) {
  const del = S.recs.filter(r => r.type === 'delivery');
  const freight = sum(del, d => d.rate);
  const access = sum(S.ledger.filter(l => l.amt > 0 && l.cat !== 'freight payment'), l => l.amt) + sum(Object.values(S.loads).filter(l => l.accApproved), l => l.accApproved);
  const expenses = -sum(S.ledger.filter(l => l.amt < 0), l => l.amt);
  const loaded = sum(del, d => d.mi), dh = sum(del, d => d.dh);
  const collected = sum(S.ledger.filter(l => l.cat === 'freight payment'), l => l.amt);
  const ar = sum(S.ar.filter(a => a.status !== 'paid'), a => a.amt);
  const byCat = {}; for (const l of S.ledger) if (l.amt < 0) byCat[l.cat] = (byCat[l.cat] || 0) - l.amt;
  const incCat = { 'freight (earned)': freight }; for (const l of S.ledger) if (l.amt > 0 && l.cat !== 'freight payment') incCat[l.cat] = (incCat[l.cat] || 0) + l.amt;
  const active = S.drivers.filter(d => d.status === 'active');
  return {
    gross: freight + access, freight, access, expenses, net: freight + access - expenses, collected, ar, loaded, dh, rpm: loaded + dh ? (freight / (loaded + dh)) : null,
    completed: del.length, late: del.filter(d => d.late).length, byCat, incCat,
    driverSat: active.length ? sum(active, d => d.stats.sat) / active.length : 0,
  };
}
export function fleetCounts(S) {
  const c = { active: 0, available: 0, transit: 0, pu: 0, del: 0, problems: 0 };
  for (const tr of S.trucks) {
    if (!tr.driverId) { c.problems++; continue; }
    c.active++;
    const held = tr.hold && tr.hold.until > S.t, prob = held && /Breakdown|Out of service|Repair|Detour|Weather|Rest break|delay/i.test(tr.hold.reason) || S.events.active.some(e => e.truckId === tr.id);
    if (prob) c.problems++;
    if (!tr.cur && tr.status === 'idle') c.available++;
    else if (tr.status === 'at_pu') c.pu++; else if (tr.status === 'at_del') c.del++; else if (tr.cur) c.transit++;
  }
  return c;
}
export function upcoming(S, n = 8) {
  const out = [];
  for (const tr of S.trucks) for (const id of [tr.cur, ...tr.plan].filter(Boolean)) { const L = S.loads[id]; if (!L) continue; if (['booked', 'enroute_pu', 'at_pu'].includes(L.st)) out.push({ t: L.pu[0], kind: 'pickup', L, tr }); if (!['delivered', 'invoiced', 'paid', 'cancelled'].includes(L.st)) out.push({ t: L.del[0], kind: 'delivery', L, tr }); }
  return out.sort((a, b) => a.t - b.t).slice(0, n);
}
