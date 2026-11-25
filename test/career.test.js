import { newGame, step, bookLoad, cancelBooked, replyTo, serialize, deserialize } from '../src/engine/sim.js';
import { checkBooking } from '../src/engine/market.js';
import { offerJob, terminationRisk } from '../src/engine/career.js';
import { acceptJob } from '../src/engine/sim.js';
import { simDay } from '../src/engine/time.js';
// 1) Bad player in hardcore: insults, ignores events, cancels loads
let S = newGame({ name: 'Bad', companyId: 'lsc', mode: 'hardcore' });
for (let i = 0; i < 12 * 24 * 12 && !S.ended; i++) {
  if (i % 36 === 0) for (const tr of S.trucks) { if (!tr.driverId || tr.cur || tr.plan.length) continue; const c = Object.values(S.loads).filter(l => l.st === 'posted').map(l => ({ l, c: checkBooking(S, l, tr) })).find(x => x.c.ok); if (c) { const r = bookLoad(S, c.l.id, tr.id, { acceptRisk: true }); if (r.ok && i % 72 === 0) cancelBooked(S, c.l.id); } }
  if (i % 50 === 0) { const d = S.drivers.find(x => x.status === 'active'); if (d) replyTo(S, S.threads['drv:' + d.id], 'you are a useless idiot'); }
  step(S);
}
console.log('hardcore bad: ended', S.ended?.type, 'day', simDay(S.t), 'warnings', S.mgr.warnings, 'trust', S.mgr.trust, 'risk', terminationRisk(S));
console.log(' reasons:', S.ended?.reasons, '\n discipline:', S.mgr.discipline.map(d => d.level).join(' > '));
console.log(' career report bad items:', S.ended?.report?.bad.length, 'drivers lost', S.recs.filter(r => r.type === 'driver_lost').length);
// 2) Exam mode
S = newGame({ name: 'Ex', companyId: 'gpf', mode: 'exam' });
for (let i = 0; i < 12 * 50; i++) step(S);
console.log('exam done', S.exam.done, 'score', S.exam.report?.score, 'grade', S.exam.report?.grade);
// 3) Job offer + accept
S = newGame({ name: 'Job', companyId: 'gpf', mode: 'junior' }); offerJob(S); const o = S.player.offers[0]; acceptJob(S, o.id); console.log('job switched to', S.company.name, 'history', S.player.history[0].text);
// 4) Academy never fires
S = newGame({ name: 'A', companyId: 'lsc', mode: 'academy' }); for (let i = 0; i < 12 * 24 * 5; i++) { if (i % 30 === 0) replyTo(S, S.threads['drv:d1'], 'shut up idiot'); step(S); } console.log('academy ended?', !!S.ended, 'warnings', S.mgr.warnings);
const js = serialize(S); console.log('roundtrip ok', deserialize(js).t === S.t);
