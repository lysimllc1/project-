import { t } from '../../i18n/index.js';
import { getS, act, toast } from '../store.js';
import { Btn, Pill, Card, Term, Empty, $, cx } from '../components.jsx';
import { DOC_TYPES, ISSUE_LABEL, reviewDoc } from '../../engine/docs.js';
import { createInvoice, requestAccessorial } from '../../engine/sim.js';
import { fmtCT, fmtDate } from '../../engine/time.js';
import { uid } from '../../engine/util.js';
const { useState } = React;

const HOWTO = {
  ratecon: 'Compare every field with what you agreed: rate, pickup/delivery windows and addresses, reference numbers, commodity, weight, equipment and the broker\'s signature. Fix errors BEFORE signing: the broker pays what the signed rate con says.',
  bol: 'Check pieces, weight, commodity, reference/PO number, seal number and both signatures (shipper and driver). A wrong weight can be illegal; a missing signature causes claims.',
  pod: 'The receiver must sign and print a name. Any shortage, damage or refusal must be written as an exception. Brokers pay only with a clean signed POD.',
  repair: 'Compare the invoice total with the approved estimate. Overcharges are common; ask the shop to explain any difference.',
  invoice: 'Your bill to the broker: linehaul plus approved accessorials, with rate con, BOL and POD attached.',
  assignment: 'Instructions for the driver: addresses, windows, PU number and special requirements.',
  carrier_packet: 'Documents a broker needs before working with you: authority (MC), insurance, W-9 and contacts.',
  detention: 'Request detention with arrival/departure timestamps. Brokers rarely pay without real-time notice.', tonu: 'Truck Ordered Not Used request after a cancellation post-dispatch.', layover: 'Request when the truck is held overnight.', settlement: 'Driver pay statement for the period.',
};

export function Documents() {
  const S = getS(); const [type, setType] = useState(''); const [st, setSt] = useState(''); const sel = S.docs.find(d => d.id === S.ui.doc) || S.docs[0];
  const list = S.docs.filter(d => (!type || d.type === type) && (!st || d.status === st));
  const uninv = S.ar.filter(a => a.status === 'uninvoiced');
  return <div className="page split">
    <div className="split-l">
      <h1>{t('nav.documents')}</h1>
      <div className="row gap wrap"><select aria-label="Type" value={type} onChange={e => setType(e.target.value)}><option value="">{t('all')}</option>{Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><select aria-label={t('status')} value={st} onChange={e => setSt(e.target.value)}><option value="">{t('all')}</option><option value="pending">{t('pending')}</option><option value="approved">{t('approved')}</option><option value="flagged">{t('flagged')}</option></select></div>
      {uninv.length > 0 && <Card title={`${t('createInvoice')} (${uninv.length})`}>{uninv.map(a => { const L = S.loads[a.loadId]; const hasPod = S.docs.some(d => d.loadId === a.loadId && d.type === 'pod'); return <div key={a.id} className="inv-row"><div><b className="mono">{a.loadId}</b> {L?.o}→{L?.d} · {$(a.amt)}<div className="sub">POD {hasPod ? 'received' : 'missing'}{L?.detMin >= 15 && !L.detClaimed ? ` · ${Math.round(L.detMin / 6) / 10}h detention possible` : ''}</div></div><div className="row gap wrap">
        {L?.detMin >= 15 && !L.detClaimed && <Btn kind="ghost sm" onClick={() => { const r = act(s => requestAccessorial(s, L, 'detention')); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('requestDetention')}</Btn>}
        <Btn kind="sec sm" onClick={() => { const r = act(s => createInvoice(s, a.loadId, false)); toast(r.msg, 'good'); }}>{t('createInvoice')}</Btn><Btn kind="ghost sm" onClick={() => { const r = act(s => createInvoice(s, a.loadId, true)); toast(r.msg, 'good'); }}><Term k="quickpay">{t('quickPay')}</Term></Btn></div></div>; })}</Card>}
      <SettlementMaker />
      <div className="doc-list">{list.length ? list.map(d => <button key={d.id} className={cx('drow', sel?.id === d.id && 'on')} onClick={() => act(s => { s.ui.doc = d.id; })}><span className="grow"><b>{d.title}</b><span className="sub">{fmtCT(d.t)}</span></span>{d.status === 'pending' ? <Pill tone="warn">{t('pending')}</Pill> : d.status === 'flagged' ? <Pill tone="good">{t('flagged')}</Pill> : d.status === 'approved' ? <Pill>{t('approved')}</Pill> : null}</button>) : <Empty>No documents yet. Book a load to receive a rate confirmation.</Empty>}</div>
    </div>
    <div className="split-r">{sel ? <DocView d={sel} /> : <Empty>Select a document.</Empty>}</div>
  </div>;
}

function DocView({ d }) {
  const S = getS(); const [issue, setIssue] = useState(''); const [res, setRes] = useState(null); const L = d.loadId && S.loads[d.loadId];
  const keys = [...new Set(d.fields.filter(f => f[2]).map(f => f[2] === 'appt_pu' ? null : f[2]).filter(Boolean))];
  return <div>
    <div className="paper" aria-label={d.title}>
      <div className="wm" aria-hidden="true">FICTIONAL · TRAINING</div>
      <div className="paper-h"><div><b>{DOC_TYPES[d.type]}</b><div className="sub">{d.title} · v{d.ver}</div></div><div className="sub r">{fmtDate(d.t)}<br />{t('fictional')}</div></div>
      <table className="ptbl"><tbody>{d.fields.map((f, i) => <tr key={i}><th>{f[0]}</th><td className={cx(f[1] === '' && 'blank')}>{f[1] === '' ? '(blank)' : f[1]}</td></tr>)}</tbody></table>
      <div className="paper-f sub">This document is generated by DispatchSim for training. Companies, people and numbers are fictional.</div>
    </div>
    <p className="sub"><b>{t('howToRead')}:</b> {HOWTO[d.type]}</p>
    {d.status === 'pending' && <Card title={t('review')}>
      <p className="sub">Compare with the load you booked{L ? ` (${L.id}: rate $${L.rate}, ${L.wt.toLocaleString()} lb, ${L.cm})` : ''}. Approve if correct, or report the field that is wrong.</p>
      <div className="row gap wrap"><Btn kind="pri" onClick={() => { const r = act(s => reviewDoc(s, d.id, 'approve')); setRes(r); }}>{t('approve')}</Btn>
        <select aria-label={t('reportIssue')} value={issue} onChange={e => setIssue(e.target.value)}><option value="">{t('reportIssue')}…</option>{keys.map(k => <option key={k} value={k}>{ISSUE_LABEL[k] || k}</option>)}</select>
        <Btn disabled={!issue} onClick={() => { const r = act(s => reviewDoc(s, d.id, issue)); setRes(r); }}>{t('reportIssue')}</Btn></div>
      {res && <p className={res.ok ? 'pos' : 'neg'}>{res.msg}</p>}
    </Card>}
    {d.status !== 'pending' && d.issue && <p className={d.missed ? 'neg' : 'pos'}>{d.missed ? `This document had an error (${ISSUE_LABEL[d.issue.key]}) that was approved.` : `You caught: ${ISSUE_LABEL[d.issue.key]}.`}</p>}
    {L && ['delivered', 'cancelled'].includes(L.st) && <div className="row gap wrap">{L.st === 'cancelled' && <Btn kind="ghost sm" onClick={() => { const r = act(s => requestAccessorial(s, L, 'tonu')); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('requestTonu')}</Btn>}<Btn kind="ghost sm" onClick={() => { const r = act(s => requestAccessorial(s, L, 'layover')); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('requestLayover')}</Btn></div>}
  </div>;
}

function SettlementMaker() {
  const S = getS(); const [drv, setDrv] = useState(S.drivers[0]?.id);
  const make = () => act(s => {
    const d = s.drivers.find(x => x.id === drv); const from = s.week.start; const dels = s.recs.filter(r => r.type === 'delivery' && r.t >= from && s.loads[r.loadId]?.truckId === d.truckId);
    const miles = dels.reduce((a, r) => a + r.mi + r.dh, 0), bonus = s.ledger.filter(l => l.t >= from && l.cat === 'driver pay' && /Bonus to/.test(l.note) && l.note.includes(d.name)).reduce((a, l) => a - l.amt, 0);
    s.docs.unshift({ id: uid('doc'), type: 'settlement', t: s.t, driverId: d.id, title: `Driver Settlement · ${d.name}`, status: 'info', ver: 1, fields: [['Driver', d.name], ['Period', `${fmtCT(from)} → ${fmtCT(s.t)}`], ['Loads', dels.map(r => r.loadId).join(', ') || 'None'], ['Paid miles', miles.toLocaleString()], ['Rate', `$${d.pay.toFixed(2)}/mi`], ['Mileage pay', '$' + Math.round(miles * d.pay).toLocaleString()], ['Bonuses', '$' + Math.round(bonus)], ['Gross pay', '$' + Math.round(miles * d.pay + bonus).toLocaleString()], ['Deductions', 'None (fictional)']] });
    s.ui.doc = s.docs[0].id;
  });
  return <div className="row gap wrap settle"><select aria-label={t('driver')} value={drv} onChange={e => setDrv(e.target.value)}>{S.drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select><Btn kind="ghost sm" onClick={make}>Generate driver settlement (this week)</Btn></div>;
}
