import { t } from '../../i18n/index.js';
import { getS, act } from '../store.js';
import { Card, Stat, Pill, Term, go, $, cx, Btn } from '../components.jsx';
import { metrics } from '../metrics.js';
import { BROKERS } from '../../data/world.js';
import { fmtCT } from '../../engine/time.js';
const { useState } = React;

export function Finances() {
  const S = getS(), m = metrics(S); const [show, setShow] = useState(40);
  const maxExp = Math.max(1, ...Object.values(m.byCat));
  const dels = S.recs.filter(r => r.type === 'delivery').slice().reverse();
  return <div className="page">
    <h1>{t('nav.finances')}</h1>
    <div className="stats s6">
      <Stat label={t('earned')} value={$(m.freight)} sub="revenue is recognized at delivery" /><Stat label="Accessorial income" value={$(m.access)} />
      <Stat label={t('expenses')} value={$(m.expenses)} /><Stat label={t('netProfit')} value={$(m.net)} tone={m.net < 0 ? 'crit' : 'good'} />
      <Stat label={t('collected')} value={$(m.collected)} sub="cash received" /><Stat label={t('receivables')} value={$(m.ar)} sub="earned, not yet paid" />
    </div>
    <div className="g2">
      <Card title={t('pnl')}>
        <table className="tbl"><tbody>
          {Object.entries(m.incCat).map(([k, v]) => <tr key={k}><td>{k}</td><td className="r num pos">{$(v)}</td></tr>)}
          {Object.entries(m.byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => <tr key={k}><td>{k}<div className="hbar" title={`${k}: ${$(v)}`}><i style={{ width: v / maxExp * 100 + '%' }} /></div></td><td className="r num neg">−{$(v).slice(1)}</td></tr>)}
          <tr className="tot"><td><b>{t('netProfit')}</b></td><td className={cx('r num', m.net < 0 ? 'neg' : 'pos')}><b>{$(m.net)}</b></td></tr>
          <tr><td>{t('balance')}{S.cfg.unlimitedMoney ? ' (unlimited money on)' : ''}</td><td className="r num"><b>{$(S.company.balance)}</b></td></tr>
        </tbody></table>
        <p className="sub">Fuel, maintenance and tolls are charged as miles are driven; insurance and equipment payments daily; driver pay at delivery. <Btn kind="ghost sm" onClick={() => go('settings')}>{t('costsTitle')} →</Btn></p>
      </Card>
      <Card title={t('receivables')}>
        {S.ar.length ? <div className="tw"><table className="tbl"><thead><tr><th>Load</th><th>{t('broker')}</th><th className="r">Amount</th><th>{t('status')}</th><th>Due</th></tr></thead><tbody>{S.ar.slice().reverse().map(a => <tr key={a.id}><td className="mono">{a.loadId}</td><td>{BROKERS[a.br].name}</td><td className="r num">{$(a.amt)}</td><td><Pill tone={a.status === 'paid' ? 'good' : a.status === 'invoiced' ? 'blue' : 'warn'}>{a.status}{a.quick ? ' · quick pay' : a.factored ? ' · factored' : ''}</Pill></td><td className="sub">{a.status === 'invoiced' ? fmtCT(a.due) : a.status === 'paid' ? fmtCT(a.paidT) : <Btn kind="ghost sm" onClick={() => go('documents')}>Invoice →</Btn>}</td></tr>)}</tbody></table></div> : <p className="muted">Deliver a load and send the invoice to create receivables. Brokers pay on their terms (net 15–60) or faster with <Term k="quickpay">quick pay</Term>/<Term k="factoring">factoring</Term>.</p>}
      </Card>
    </div>
    <Card title={t('perLoad')} pad={false}>
      {dels.length ? <div className="tw"><table className="tbl"><thead><tr><th>Load</th><th>Lane</th><th className="r">Rate</th><th className="r">Loaded / DH</th><th className="r">$/mi all-in</th><th className="r">Est. cost</th><th className="r">Est. profit</th><th>On time</th></tr></thead><tbody>{dels.slice(0, show).map(r => { const L = S.loads[r.loadId], e = L?.estAtBooking; return <tr key={r.loadId}><td className="mono">{r.loadId}</td><td>{L?.o} → {L?.d}</td><td className="r num">{$(r.rate)}</td><td className="r num">{r.mi} / {r.dh}</td><td className="r num">${(r.rate / Math.max(1, r.mi + r.dh)).toFixed(2)}</td><td className="r num">{e ? $(e.cost) : '–'}</td><td className={cx('r num', e && e.profit < 0 ? 'neg' : 'pos')}>{e ? $(r.rate - e.cost - (r.penalty || 0)) : '–'}</td><td>{r.late ? <Pill tone="crit">late {Math.round(r.mins / 6) / 10}h</Pill> : <Pill tone="good">on time</Pill>}</td></tr>; })}</tbody></table></div> : <p className="muted card-b">No completed loads yet.</p>}
    </Card>
    <Card title="Ledger" pad={false}><div className="tw ledger"><table className="tbl"><tbody>{S.ledger.slice().reverse().slice(0, show).map(l => <tr key={l.id}><td className="mono sub">{fmtCT(l.t)}</td><td>{l.cat}</td><td>{l.note}</td><td className={cx('r num', l.amt < 0 ? 'neg' : 'pos')}>{$(l.amt)}</td></tr>)}</tbody></table></div>{S.ledger.length > show && <div className="center"><Btn kind="ghost sm" onClick={() => setShow(s => s + 60)}>Show more</Btn></div>}</Card>
  </div>;
}
