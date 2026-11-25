import { newGame, step, bookLoad } from '../src/engine/sim.js';
import { checkBooking } from '../src/engine/market.js';
import { fmtClock } from '../src/engine/time.js';
const S = newGame({ name: 'T', companyId: 'gpf', mode: 'junior' });
const cnt = {}; let lastSt = '';
for (let i = 0; i < 12 * 24 * 6; i++) {
  const tr = S.trucks[0];
  if (!tr.cur && !tr.plan.length && i % 6 === 0) {
    const c = Object.values(S.loads).filter(l => l.st === 'posted').map(l => ({ l, c: checkBooking(S, l, tr) })).filter(x => x.c.ok && !x.c.risks.length).sort((a, b) => (a.l.pu[0] - b.l.pu[0]));
    if (c.length) { const b = bookLoad(S, c[0].l.id, tr.id); console.log(fmtClock(S.t), 'book', c[0].l.id, c[0].l.o, '->', c[0].l.d, 'pu in', Math.round((c[0].l.pu[0] - S.t) / 60), 'h', b.msg); }
  }
  for (const ev of [...S.events.active]) { console.log(fmtClock(S.t), 'EVENT', ev.title); }
  step(S);
  const st = tr.status + (tr.hold && tr.hold.until > S.t ? '(hold:' + tr.hold.reason + ')' : '');
  cnt[tr.status] = (cnt[tr.status] || 0) + 1;
  if (st !== lastSt) { console.log(fmtClock(S.t), st, tr.cur || '', tr.route ? Math.round(tr.prog) + '/' + Math.round(tr.route.miles) : ''); lastSt = st; }
}
console.log(cnt);
