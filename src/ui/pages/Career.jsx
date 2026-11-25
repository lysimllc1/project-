import { t, getLang } from '../../i18n/index.js';
import { getS, act, toast } from '../store.js';
import { Card, Btn, Pill, Meter, Stat, Modal, Field, Empty, go, $, cx } from '../components.jsx';
import { POSITIONS, COMPANIES } from '../../data/world.js';
import { INTERVIEW } from '../../data/academy.js';
import { SKILLS, ACHIEVEMENTS, position, nextPosition, terminationRisk } from '../../engine/career.js';
import { acceptJob, startOwnCompany } from '../../engine/sim.js';
import { analyze, answerOffline, answerAI } from '../../engine/coach.js';
import { AI } from '../../engine/agents.js';
import { fmtCT, fmtDate } from '../../engine/time.js';
import { pick } from '../../engine/util.js';
const { useState, useRef, useEffect } = React;

export const SKILL_NAMES = { loadSelection: 'Load selection', negotiation: 'Negotiation', routePlanning: 'Route planning', profitability: 'Profitability', timeManagement: 'Time management', hosCompliance: 'HOS compliance', driverRelations: 'Driver relationships', brokerComm: 'Broker communication', problemSolving: 'Problem solving', onTimePickups: 'On-time pickups', onTimeDeliveries: 'On-time deliveries', documentation: 'Documentation accuracy', riskManagement: 'Risk management' };
const TIPS = { loadSelection: 'Compare loads by estimated profit and all-in $/mi, not posted rate.', negotiation: 'Counter 5–10% with a reason; accept fair counters.', routePlanning: 'Measure deadhead from where the truck will be empty; keep it under ~12%.', profitability: 'Avoid idle days and loads below your cost per mile.', timeManagement: 'Leave 2+ hours of slack and respond to problems before they expire.', hosCompliance: 'Never ask a driver to drive without hours or while exhausted.', driverRelations: 'Answer quickly, respect rest and home time, keep promises.', brokerComm: 'Report delays early; never cancel booked freight casually.', problemSolving: 'Pick the safe option that also informs the broker.', onTimePickups: 'Check pickup windows in local time zones.', onTimeDeliveries: 'Watch late-risk alerts and move appointments early.', documentation: 'Read every rate con, BOL and POD field before approving.', riskManagement: 'Avoid low-credit brokers and unprofitable loads.' };

export function Career() {
  const S = getS(), pos = position(S), nx = nextPosition(S); const [iv, setIv] = useState(null); const [own, setOwn] = useState('');
  const pct = nx ? Math.min(100, (S.player.xp - pos.xp) / (nx.xp - pos.xp) * 100) : 100;
  return <div className="page">
    <h1>{t('nav.career')}</h1>
    <div className="stats s6">
      <Stat label={t('position')} value={pos.name} sub={S.company.name} /><Stat label={t('xp')} value={S.player.xp.toLocaleString()} sub={nx ? `${nx.xp - S.player.xp} to ${nx.name}` : 'Top'} />
      <Stat label={t('salary')} value={S.player.owner ? 'Owner' : $(pos.salary) + '/wk'} sub={`Earned ${$(S.player.earnings)}`} /><Stat label="Professional reputation" value={S.player.rep} />
      <Stat label={t('warnings')} value={S.mgr.warnings} tone={S.mgr.warnings ? 'crit' : ''} /><Stat label={t('terminationRisk')} value={terminationRisk(S) + '%'} tone={terminationRisk(S) >= 50 ? 'crit' : ''} />
    </div>
    <Card title={t('nextPosition')}><div className="ladder">{POSITIONS.map(p => <div key={p.id} className={cx('rung', p.id === pos.id && 'on', S.player.xp >= p.xp && 'reached')}><b>{p.name}</b><span className="sub">{p.xp.toLocaleString()} XP · {p.trucks} truck{p.trucks > 1 ? 's' : ''}{p.salary ? ` · ${$(p.salary)}/wk` : ''}</span></div>)}</div>
      <div className="meter-t"><i className="good" style={{ width: pct + '%' }} /></div><p className="sub">Promotions happen at the weekly review: enough XP, weekly score 70+, at most one warning. Each promotion can add trucks to your fleet.</p>
      {pos.id === 'ops' && S.player.rep >= 70 && !S.player.owner && <div className="row gap"><input aria-label="Company name" placeholder="Your company name" value={own} onChange={e => setOwn(e.target.value)} /><Btn kind="pri" onClick={() => { const r = act(s => startOwnCompany(s, own)); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('ownCompany')}</Btn></div>}
    </Card>
    <div className="g2">
      <Card title={t('skills')}>{SKILLS.map(k => <Meter key={k} label={SKILL_NAMES[k]} value={S.player.skills[k] ?? 0} />)}<p className="sub">Updated from weekly reports.</p></Card>
      <Card title={t('achievements')}><div className="ach">{Object.entries(ACHIEVEMENTS).map(([k, v]) => <div key={k} className={cx('a', S.player.achievements[k] && 'on')}><b>{S.player.achievements[k] ? '★' : '☆'}</b> {v}</div>)}</div></Card>
    </div>
    <div className="g2">
      <Card title={t('offers')}>{S.player.offers.filter(o => !o.done).length ? S.player.offers.filter(o => !o.done).map(o => <div key={o.id} className="row between wrap"><div><b>{o.name}</b> · {POSITIONS.find(p => p.id === o.position).name} · {$(o.salary)}/wk<div className="sub">Expires {fmtCT(o.expires)}</div></div><Btn kind="sec sm" onClick={() => setIv(o)}>{t('interview')}</Btn></div>) : <p className="muted">No open offers. Offers come when your professional reputation is 70+.</p>}</Card>
      <Card title={t('employment')}><ul className="hist">{S.player.history.map((h, i) => <li key={i}><span className="mono sub">{fmtCT(h.t)}</span> {h.text}</li>)}</ul>{S.mgr.discipline.length > 0 && <><h4>{t('warnings')}</h4><ul className="hist">{S.mgr.discipline.map((d, i) => <li key={i} className="neg"><b>{d.level}</b> · {fmtCT(d.t)} · {d.reasons.join(' ')}</li>)}</ul></>}</Card>
    </div>
    {iv && <Interview offer={iv} onClose={() => setIv(null)} />}
  </div>;
}
export function Interview({ offer, onClose, onPass }) {
  const [qs] = useState(() => [...INTERVIEW].sort(() => Math.random() - 0.5).slice(0, 3)); const [a, setA] = useState({}); const [res, setRes] = useState(null);
  const submit = () => { const n = qs.filter((q, i) => a[i] === q.a).length; const pass = n >= 2; setRes({ n, pass }); if (pass) { if (onPass) onPass(); else { act(s => acceptJob(s, offer.id)); toast(`You joined ${offer.name}!`, 'good'); } } };
  return <Modal title={`${t('interview')}: ${offer.name}`} onClose={onClose} footer={res ? <Btn kind="pri" onClick={onClose}>{t('close')}</Btn> : <Btn kind="pri" disabled={Object.keys(a).length < 3} onClick={submit}>{t('confirm')}</Btn>}>
    {qs.map((q, i) => <div key={i} className="quiz"><p><b>{i + 1}. {q.q}</b></p>{q.o.map((o, oi) => <button key={oi} disabled={!!res} className={cx('qopt', a[i] === oi && 'sel', res && oi === q.a && 'right')} onClick={() => setA(x => ({ ...x, [i]: oi }))}>{o}</button>)}</div>)}
    {res && <p className={res.pass ? 'pos' : 'neg'}>{res.n}/3 correct. {res.pass ? 'Offer accepted.' : 'Not hired this time. Study in the Academy and try again with the next offer.'}</p>}
  </Modal>;
}

export function Reports() {
  const S = getS(); const all = [...S.reports.weekly.map(r => ({ ...r })), ...S.reports.daily].sort((a, b) => b.t - a.t);
  const sel = all.find(r => r.id === S.ui.report) || all[0];
  return <div className="page split">
    <div className="split-l"><h1>{t('nav.reports')}</h1>{all.length ? all.map(r => <button key={r.id} className={cx('drow', sel?.id === r.id && 'on')} onClick={() => act(s => { s.ui.report = r.id; })}><span className="grow"><b>{r.kind === 'weekly' ? t('weekly') : r.kind === 'exam' ? 'Exam' : t('daily')}</b><span className="sub">{r.label}</span></span><Pill tone={r.score == null ? 'n' : r.score >= 80 ? 'good' : r.score >= 60 ? 'n' : 'crit'}>{r.score ?? '–'}</Pill></button>) : <Empty>Reports appear at midnight each simulated day (use "Next day").</Empty>}</div>
    <div className="split-r">{sel ? <ReportView r={sel} /> : null}</div>
  </div>;
}
export function ReportView({ r }) {
  return <div className="report">
    <div className="rep-h"><div><div className="eyebrow">{r.kind === 'weekly' ? t('weekly') : r.kind === 'daily' ? t('daily') : r.label}</div><h2>{r.label}</h2></div><div className={cx('score', r.score >= 80 ? 'good' : r.score >= 60 ? '' : 'crit')}><b className="num">{r.score ?? '–'}</b><span>/100{r.grade ? ` · ${t('grade')} ${r.grade}` : ''}</span></div></div>
    {r.noData && <p className="muted">{t('noData')}</p>}
    <div className="stats s6"><Stat label={t('grossRevenue')} value={$(r.fin.gross + r.fin.accessorial)} /><Stat label={t('netProfit')} value={$(r.fin.net)} tone={r.fin.net < 0 ? 'crit' : 'good'} /><Stat label={t('expenses')} value={$(r.fin.expenses)} /><Stat label="Deadhead %" value={r.fin.dhPct != null ? r.fin.dhPct + '%' : '–'} /><Stat label={t('avgRpm')} value={r.fin.rpm ? '$' + r.fin.rpm.toFixed(2) : '–'} /><Stat label={t('completed')} value={`${r.fin.completed} · late ${r.fin.late} · cancelled ${r.fin.cancelled}`} /></div>
    {r.review && <Card title={t('managerReview')}><div className="kv2"><span>Gross vs target</span><b className="num">{$(r.review.gross)} / {$(r.review.target)}</b><span>On-time vs target</span><b className="num">{r.review.ontime}% / {r.review.ontimeTarget}%</b><span>$/mi vs target</span><b className="num">${r.review.rpm.toFixed(2)} / ${r.review.rpmTarget.toFixed(2)}</b><span>Targets met</span><b>{r.review.met}/3</b></div></Card>}
    <div className="g2">
      <Card title={t('skills')}>{Object.entries(r.skills).map(([k, v]) => <Meter key={k} label={SKILL_NAMES[k]} value={v} />)}</Card>
      <Card title="Drivers & reputation">{r.drivers.map(d => <div key={d.name} className="row between"><span>{d.name}</span><span className="num">sat {d.sat} <span className={d.dSat >= 0 ? 'pos' : 'neg'}>({d.dSat >= 0 ? '+' : ''}{d.dSat})</span></span></div>)}<div className="row between"><span>{t('companyReputation')}</span><span className={r.repDelta >= 0 ? 'pos num' : 'neg num'}>{r.repDelta >= 0 ? '+' : ''}{r.repDelta}</span></div></Card>
    </div>
    <Card title={'AI Coach · ' + t('didWell')}>{r.good.length ? <ul className="bul">{r.good.map((g, i) => <li key={i} className="pos">{g}</li>)}</ul> : <p className="muted">No standout successes recorded in this period.</p>}</Card>
    <Card title={t('mistakes')}>{r.bad.length ? <ul className="bul">{r.bad.map((b, i) => <li key={i}><b>{b.text}</b><div className="sub">{t('whyMatters')}: {b.why}{b.cost ? ` · cost ${$(b.cost)}` : ''}</div></li>)}</ul> : <p className="muted">No mistakes recorded in this period.</p>}</Card>
    {r.losses.length > 0 && <Card title={t('losses')}><ul className="bul">{r.losses.map((l, i) => <li key={i}>{l.what}: <b className="neg">{$(l.amt)}</b></li>)}</ul></Card>}
    {r.alts.length > 0 && <Card title={t('couldHave')}><ul className="bul">{r.alts.map((a, i) => <li key={i}>{a}</li>)}</ul></Card>}
    <Card title={t('improveNext')}>{r.focus.length ? <ul className="bul">{r.focus.map(k => <li key={k}><b>{SKILL_NAMES[k]}</b> ({r.skills[k]}): {TIPS[k]}</li>)}</ul> : <p className="muted">{t('noData')}</p>}<p className="sub">Every item above is generated from recorded simulation events and decisions.</p></Card>
  </div>;
}

export function Coach() {
  const S = getS(); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const box = useRef(null);
  S.coachLog = S.coachLog || [{ from: 'coach', text: 'Hi! I\'m your dispatch coach. Ask me about any term or task, or tap "Analyze my situation".' }];
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [S.coachLog.length]);
  if (S.exam && !S.exam.done) return <div className="page"><Empty>{t('coachDisabled')}</Empty></div>;
  const ask = async (text) => { const v = (text ?? q).trim(); if (!v) return; setQ(''); act(s => s.coachLog.push({ from: 'me', text: v })); setBusy(true); let a = null, ai = false; if (AI.mode === 'claude') { a = await answerAI(S, v); ai = !!a; } if (!a) a = answerOffline(S, v); if (getS() === S) act(s => s.coachLog.push({ from: 'coach', text: a, ai })); setBusy(false); };
  return <div className="page coach"><h1>{t('nav.coach')}</h1>
    <div className="ai-note sub">{AI.mode === 'claude' ? '✦ AI answers using your simulation state.' : '⚙ Offline coach: rule-based answers from the lessons, glossary and your live simulation. Not AI. Connect your AI server in Settings for open-ended answers.'}</div>
    <div className="row gap wrap"><Btn kind="pri" onClick={() => ask('What should I do now?')}>{t('analyze')}</Btn>{['What is detention?', 'How do I negotiate?', 'Explain HOS', 'How is profit calculated?', 'How do I spot a scam load?'].map(x => <Btn key={x} kind="ghost sm" onClick={() => ask(x)}>{x}</Btn>)}</div>
    <div className="chat-b coach-b" ref={box}>{S.coachLog.map((m, i) => <div key={i} className={cx('bub', m.from === 'me' ? 'me' : 'them')}><div className="bub-t pre">{m.text}</div>{m.ai && <div className="bub-m"><span>✦ AI</span></div>}</div>)}{busy && <div className="bub them typing"><span /><span /><span /></div>}</div>
    <form className="composer" onSubmit={e => { e.preventDefault(); ask(); }}><textarea rows="1" aria-label={t('ask')} placeholder={t('ask')} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} /><Btn kind="pri" type="submit">{t('send')}</Btn></form>
  </div>;
}
