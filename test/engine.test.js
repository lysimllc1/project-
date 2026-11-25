import { newGame, step, bookLoad, negotiate, createInvoice, resolveEvent, serialize, deserialize, replyTo, cancelBooked } from '../src/engine/sim.js';
import { checkBooking } from '../src/engine/market.js';
import { reviewDoc } from '../src/engine/docs.js';
import { optionsFor } from '../src/engine/events.js';
import { TEMPLATES } from '../src/data/events.js';
import { simDay, fmtClock } from '../src/engine/time.js';
const out = (...a) => console.log(...a);
out('templates', TEMPLATES.length);
for (const mode of ['junior', 'professional', 'hardcore']) {
  const S = newGame({ name: 'Test', companyId: 'gpf', mode, lang: 'en' });
  out(`\n== ${mode}: trucks ${S.trucks.length}, loads ${Object.keys(S.loads).length}, ${fmtClock(S.t)}`);
  let booked = 0, negs = 0, evs = 0, blocks = 0;
  for (let i = 0; i < 12 * 24 * 10; i++) { // 10 days
    // every 2 sim hours, try to book for idle trucks with empty plan
    if (i % 24 === 0) for (const tr of S.trucks) {
      if (!tr.driverId || tr.cur || tr.plan.length) continue;
      const cands = Object.values(S.loads).filter(l => l.st === 'posted').map(l => ({ l, c: checkBooking(S, l, tr) })).filter(x => x.c.ok && !x.c.risks.length).sort((a, b) => b.c.est.profit - a.c.est.profit);
      if (!cands.length) { blocks++; continue; }
      const L = cands[0].l;
      const r = negotiate(S, L.id, Math.round(L.rate * 1.06)); negs++;
      const b = bookLoad(S, L.id, tr.id); if (b.ok) booked++; else out('book fail', b.msg);
    }
    for (const ev of [...S.events.active]) { resolveEvent(S, ev.id, 0); evs++; }
    for (const d of S.docs) if (d.status === 'pending') reviewDoc(S, d.id, d.issue ? d.issue.key : 'approve');
    for (const a of S.ar) if (a.status === 'uninvoiced') createInvoice(S, a.loadId, false);
    step(S);
    if (S.ended) { out('ENDED', S.ended.type, S.ended.reasons); break; }
  }
  const del = S.recs.filter(r => r.type === 'delivery');
  out('day', simDay(S.t), 'booked', booked, 'negs', negs, 'events', evs, 'noCandidates', blocks, 'delivered', del.length, 'late', del.filter(d => d.late).length);
  out('balance', Math.round(S.company.balance), 'AR', S.ar.length, 'paid', S.ar.filter(a => a.status === 'paid').length, 'reports', S.reports.daily.length, S.reports.weekly.length, 'scores', S.reports.daily.map(r => r.score).join(','));
  out('drivers', S.drivers.map(d => `${d.name.split(' ')[0]}:${d.status} rel${Math.round(d.stats.rel)} fat${Math.round(d.stats.fatigue)} viol${d.hos.viol.length}`).join(' | '));
  out('mgr', S.mgr.trust, 'warn', S.mgr.warnings, 'xp', S.player.xp, 'pos', S.player.position, 'events log', S.events.log.length, 'docs', S.docs.length);
  const th = S.threads['drv:d1']; out('reply:', replyTo(S, th, 'where are you and how many hours do you have?').reply);
  const lw = S.reports.weekly[0]; if (lw) out('weekly good:', lw.good.slice(0, 2), '\n bad:', lw.bad.slice(0, 2).map(b => b.text), '\n review', lw.review);
  const js = serialize(S); const S2 = deserialize(js); out('save size KB', Math.round(js.length / 1024), 'restored t', S2.t === S.t);
}
