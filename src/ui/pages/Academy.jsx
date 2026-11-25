import { t, L as Lc, getLang, Lhas } from '../../i18n/index.js';
import { getS, act, toast } from '../store.js';
import { Card, Btn, Pill, Tabs, Field, go, cx, Empty } from '../components.jsx';
import { LESSONS, PHRASES } from '../../data/academy.js';
import { GLOSSARY } from '../../data/glossary.js';
import { addXp, award } from '../../engine/career.js';
const { useState } = React;

const TUT = [
  ['board', 'Open the Load Board and pick your truck', 'loads'], ['negotiate', 'Send a counter offer to a broker', 'loads'], ['book', 'Book a feasible, profitable load', 'loads'],
  ['ratecon', 'Review the Rate Confirmation (approve or report an error)', 'documents'], ['message', 'Message your driver in your own words', 'messages'], ['pickup', 'Watch the truck reach the pickup (press Play or Next event)', 'map'],
  ['event', 'Resolve an unexpected problem', 'events'], ['deliver', 'Complete a delivery', 'dashboard'], ['pod', 'Review the Proof of Delivery', 'documents'], ['invoice', 'Send the invoice', 'documents'],
  ['report', 'Read your daily report (Next day)', 'reports'], ['save', 'Save your game', 'settings'],
];
export function tutDone(S) {
  const r = k => S.recs.some(x => x.type === k);
  return { board: !!S.academy.tut.board, negotiate: Object.values(S.loads).some(l => l.neg?.rounds) || r('neg'), book: r('book'), ratecon: S.docs.some(d => d.type === 'ratecon' && d.status !== 'pending'), message: Object.values(S.threads).some(th => th.kind === 'driver' && th.msgs.some(m => m.from === 'me' && !m.auto)), pickup: r('pickup'), event: S.events.log.length > 0, deliver: r('delivery'), pod: S.docs.some(d => d.type === 'pod' && d.status !== 'pending'), invoice: S.ar.some(a => a.status !== 'uninvoiced'), report: S.reports.daily.length > 0, save: !!S.academy.tut.saved };
}
export function Tutorial() {
  const S = getS(); const d = tutDone(S); const n = TUT.filter(x => d[x[0]]).length; const next = TUT.find(x => !d[x[0]]);
  if (S.academy.tut.hidden) return null;
  return <div className="tut"><div className="row between"><b>{t('tutorial')} · {n}/{TUT.length}</b><button className="lnk" onClick={() => act(s => { s.academy.tut.hidden = true; })}>Hide</button></div>
    <div className="meter-t"><i className="good" style={{ width: n / TUT.length * 100 + '%' }} /></div>
    {next ? <div className="row between wrap"><span>Next: <b>{next[1]}</b></span><Btn kind="sec sm" onClick={() => go(next[2])}>Go →</Btn></div> : <span className="pos">Tutorial complete. You know the full dispatch cycle.</span>}
    <ol className="tut-l">{TUT.map(x => <li key={x[0]} className={d[x[0]] ? 'done' : ''}>{x[1]}</li>)}</ol></div>;
}

export function Academy() {
  const S = getS(); const [tab, setTab] = useState(S.cfg.mode === 'academy' ? 'tutorial' : 'lessons'); const [cur, setCur] = useState(LESSONS[0].id); const [q, setQ] = useState('');
  if (S.exam && !S.exam.done) return <div className="page"><Empty>{t('coachDisabled')}</Empty></div>;
  const done = S.academy.done; const L = LESSONS.find(x => x.id === cur);
  return <div className="page">
    <h1>{t('nav.academy')} <span className="sub">{Object.keys(done).length}/{LESSONS.length} {t('lessons').toLowerCase()}</span></h1>
    <Tabs value={tab} onChange={setTab} tabs={[['tutorial', t('tutorial')], ['lessons', t('lessons')], ['glossary', t('glossary')], ['phrases', t('phrases')]]} />
    {tab === 'tutorial' && <><Tutorial /><Card title="How a dispatch day works"><ol className="steps"><li>Find where each truck will be empty, then search the load board from there.</li><li>Call or message the broker: ask about the freight, then negotiate.</li><li>Check feasibility (HOS, deadhead, appointment windows) before booking.</li><li>Review the rate confirmation, then send the driver a clear load assignment.</li><li>Monitor pickup and delivery; tell the broker about any delay early.</li><li>Get the signed POD, send the invoice, track payment.</li></ol></Card></>}
    {tab === 'lessons' && <div className="split"><div className="split-l">{LESSONS.map((x, i) => <button key={x.id} className={cx('drow', cur === x.id && 'on')} onClick={() => setCur(x.id)}><span className="num sub">{i + 1}</span><span className="grow"><b>{Lc(x.title)}</b></span>{done[x.id] && <Pill tone="good">✓</Pill>}</button>)}</div>
      <div className="split-r"><Lesson L={L} key={L.id} /></div></div>}
    {tab === 'glossary' && <><input type="search" aria-label={t('search')} placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} /><div className="gloss">{Object.entries(GLOSSARY).filter(([k, g]) => !q || (g.term + Lc(g)).toLowerCase().includes(q.toLowerCase())).map(([k, g]) => <div key={k} className="gl"><b>{g.term}</b><p>{Lc(g)}</p>{getLang() !== 'en' && <p className="sub">{g.en}</p>}</div>)}</div></>}
    {tab === 'phrases' && <div className="gloss">{PHRASES.map((p, i) => <div key={i} className="gl"><Pill>{p.k}</Pill><p><b>{p.en}</b></p>{getLang() !== 'en' && <p>{p[getLang()]}</p>}<Btn kind="ghost sm" onClick={() => { try { navigator.clipboard.writeText(p.en).then(() => toast('Copied')); } catch { toast(p.en); } }}>Copy</Btn></div>)}</div>}
  </div>;
}
function Lesson({ L }) {
  const S = getS(); const [ans, setAns] = useState(''); const [pr, setPr] = useState(null); const [qa, setQa] = useState({});
  const complete = () => act(s => { if (s.academy.done[L.id]) return; s.academy.done[L.id] = s.t; addXp(s, 25, `Lesson: ${L.title.en}`); if (Object.keys(s.academy.done).length >= LESSONS.length) award(s, 'scholar'); });
  return <Card title={Lc(L.title)}>
    {!Lhas(L.body) && <p className="sub">This lesson is not yet translated into your language; showing English.</p>}
    <p className="lesson">{Lc(L.body)}</p>
    {L.practice && <div className="practice"><h4>{t('practice')}</h4><p>{L.practice.q}</p><div className="row gap"><input type="number" inputMode="decimal" step="any" aria-label="Answer" value={ans} onChange={e => setAns(e.target.value)} /><Btn onClick={() => { const ok = Math.abs(+ans - L.practice.a) <= L.practice.tol + 1e-9; setPr(ok); if (ok) act(s => { if (!s.academy.quiz[L.id + ':p']) { s.academy.quiz[L.id + ':p'] = 1; addXp(s, 10, 'Practice exercise'); } }); }}>{t('check')}</Btn></div>{pr != null && <p className={pr ? 'pos' : 'neg'}>{pr ? t('correct') : `${t('tryAgain')}`}</p>}</div>}
    <h4>{t('quiz')}</h4>
    {L.quiz.map((q, qi) => <div key={qi} className="quiz"><p><b>{q.q}</b></p>{q.o.map((o, oi) => <button key={oi} className={cx('qopt', qa[qi] === oi && (oi === q.a ? 'right' : 'wrong'))} onClick={() => { setQa(x => ({ ...x, [qi]: oi })); if (oi === q.a) act(s => { const k = L.id + ':' + qi; if (!s.academy.quiz[k]) { s.academy.quiz[k] = 1; addXp(s, 10, 'Quiz answer'); } }); }}>{o}</button>)}{qa[qi] != null && <p className={qa[qi] === q.a ? 'pos' : 'neg'}>{qa[qi] === q.a ? t('correct') : t('tryAgain')} {qa[qi] === q.a && q.why}</p>}</div>)}
    <Btn kind="pri" disabled={!!S.academy.done[L.id]} onClick={complete}>{S.academy.done[L.id] ? '✓ ' + t('approved') : t('markDone')}</Btn>
  </Card>;
}
