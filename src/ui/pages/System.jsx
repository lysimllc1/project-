import { t, LANGS, coverage, setLang, getLang } from '../../i18n/index.js';
import { getS, setS, act, toast, emit, saveLocal, loadLocal, slotMeta, storageOk, cloud, cloudSave, cloudLoad, cloudMeta, exportSave, importSave, canUndo, undo } from '../store.js';
import { Card, Btn, Pill, Field, Modal, Confirm, Empty, go, $, cx } from '../components.jsx';
import { COMPANIES, MODES } from '../../data/world.js';
import { optionsFor } from '../../engine/events.js';
import { resolveEvent, newGame } from '../../engine/sim.js';
import { AI } from '../../engine/agents.js';
import { HOS_RULES } from '../../engine/hos.js';
import { fmtCT, hrs } from '../../engine/time.js';
import { driverOf, truckOf, firstName } from '../../engine/core.js';
import { ReportView, Interview } from './Career.jsx';
import { V2AISettings } from '../v341/aisettings.js';
import { SaveBackups } from '../SaveBackups.jsx';
import { versionLabel } from '../../version.js';
const { useState, useEffect } = React;

const learning = S => ['academy', 'junior', 'sandbox'].includes(S.cfg.mode) || S.cfg.hints;

// ---------- Problems (events) ----------
export function Events() {
  const S = getS();
  return <div className="page"><h1>{t('eventsTab')}</h1>
    {S.events.active.length ? <div className="cards-grid">{S.events.active.map(ev => <EventCard key={ev.id} ev={ev} />)}</div> : <Empty>No open problems. When something happens on the road you'll be notified here.</Empty>}
    <Card title="History" pad={false}>{S.events.log.length ? <div className="tw"><table className="tbl"><thead><tr><th>Time</th><th>Problem</th><th>Your decision</th><th>Cause</th><th className="r">Cost</th>{learning(S) && <th>Quality</th>}</tr></thead><tbody>{S.events.log.map(e => <tr key={e.id}><td className="mono sub">{fmtCT(e.t)}</td><td><b>{e.title}</b><div className="sub">{e.text}</div></td><td>{e.auto ? <span className="neg">No response (expired)</span> : e.choice}<div className="sub">{e.out}</div>{learning(S) && <div className="sub coachline">Coach: {e.explain}</div>}</td><td><Pill tone={e.cause === 'unavoidable' ? 'n' : e.cause === 'preventable' ? 'warn' : 'crit'}>{e.cause === 'unavoidable' ? 'Unavoidable' : e.cause === 'preventable' ? 'Preventable' : 'Caused by player'}</Pill></td><td className="r num">{e.cost ? $(e.cost) : '–'}</td>{learning(S) && <td><Pill tone={e.q >= 80 ? 'good' : e.q >= 50 ? 'n' : 'crit'}>{e.q}</Pill></td>}</tr>)}</tbody></table></div> : <p className="muted card-b">No problems handled yet.</p>}
      {!learning(S) && <p className="sub card-b">Professional and Hardcore modes don't grade decisions during play. Feedback arrives in your daily and weekly reports.</p>}</Card>
  </div>;
}
function EventCard({ ev, onDone }) {
  const S = getS(); const tr = truckOf(S, ev.truckId), d = driverOf(S, ev.driverId); const opts = optionsFor(S, ev);
  const choose = i => { const r = act(s => resolveEvent(s, ev.id, i)); if (r) toast(`${r.choice}. ${r.out}`, r.q >= 70 ? 'good' : 'warn'); onDone && onDone(); };
  return <Card className="ev" title={<><span className={'sev ' + (ev.severe ? 'crit' : 'warn')} />{ev.title}</>} right={<span className="sub">{t('expiresIn')} {hrs(ev.expires - S.t)}</span>}>
    <p className="ev-t">“{ev.text}”</p><div className="sub">Truck {tr?.unit} · {d?.name}{ev.loadId ? ` · ${ev.loadId}` : ''}</div>
    <div className="opts">{opts.map((o, i) => <button key={i} className="opt" onClick={() => choose(i)}><span>{o.label}</span>{learning(S) && S.cfg.hints && <small className={o.tag === 'safe' ? 'pos' : o.tag === 'unsafe' ? 'neg' : 'sub'}>{o.tag === 'unsafe' ? 'Unsafe' : o.tag === 'neglect' ? 'Risky / passive' : o.tag === 'risky' ? 'Risky' : ''}</small>}</button>)}</div>
    <div className="row gap"><Btn kind="ghost sm" onClick={() => go('messages', { openThread: ev.cat === 'broker' ? 'brk:' + ev.brokerIdx : 'drv:' + ev.driverId })}>💬 Talk first</Btn>{ev.loadId && <Btn kind="ghost sm" onClick={() => go('loads', { load: ev.loadId })}>Load</Btn>}</div>
  </Card>;
}
export function EventModal() {
  const S = getS(); const ev = S.events.active.find(e => e.id === S.ui.event); if (!ev) return null;
  return <Modal title={t('decisionNeeded')} onClose={() => act(s => { s.ui.event = null; })}><EventCard ev={ev} onDone={() => act(s => { s.ui.event = null; })} /></Modal>;
}

// ---------- New career wizard ----------
export function Wizard({ onStart, canCancel, onCancel }) {
  const [o, setO] = useState({ name: '', companyId: 'gpf', mode: 'academy', difficulty: null, hints: null, lang: getLang(), trucks: 2, budget: 60000, eventFreq: 1, unlimited: false, termination: false, month: '' });
  const u = (k, v) => setO(x => ({ ...x, [k]: v })); const M = MODES[o.mode];
  useEffect(() => { setLang(o.lang); emit(); }, [o.lang]);
  const desc = { academy: getLang() === 'uk' ? "Покрокове навчання, необмежені підказки, дружні водії, простий ринок, без звільнення, скасування помилок." : "Step-by-step tutorial, unlimited hints, friendly drivers, simple market, no firing, undo mistakes.", junior: getLang() === 'uk' ? "Одна вантажівка, підказки за бажанням, простий ринок, дружній менеджер, оцінки та попередження." : "One truck, optional hints, simple market, friendly manager, performance reviews and warnings.", professional: getLang() === 'uk' ? "Три вантажівки, реалістичний ринок, без підказок, суворі терміни та цілі. Можливе звільнення." : "Three trucks, realistic market, no hints, strict appointments, real targets. You can be fired.", hardcore: getLang() === 'uk' ? "П’ять вантажівок, одночасні проблеми, вимогливі брокери й менеджери, без підказок. Можливе звільнення." : "Five trucks, frequent overlapping problems, tough brokers and managers, no hints. You can be fired.", sandbox: getLang() === 'uk' ? "Твої правила: вантажівки, бюджет, складність, частота подій, необмежені гроші та звільнення за бажанням." : "Your rules: trucks, budget, difficulty, event frequency, unlimited money, optional firing.", exam: getLang() === 'uk' ? "48 ігрових годин, дві вантажівки, без підказок. Підсумкова оцінка." : "48 simulated hours, two trucks, no hints or coach. Graded report at the end." };
  return <div className="wizard"><div className="wiz-card">
    <div className="brand"><span className="logo">▲</span><div><h1>DispatchSim</h1><div className="sub">{t('tagline')}</div><div className="sub ds-ver" data-testid="wizard-version">{versionLabel()}</div></div></div>
    <div className="wiz-grid">
      <Field label={t('language')}><select value={o.lang} onChange={e => u('lang', e.target.value)}>{LANGS.map(l => <option key={l.id} value={l.id}>{l.native} ({l.name}) · {coverage(l.id)}%</option>)}</select></Field>
      <Field label={getLang() === 'uk' ? 'Твоє ім’я' : 'Your name'}><input value={o.name} onChange={e => u('name', e.target.value)} placeholder="Dispatcher" maxLength={30} /></Field>
      <Field label={t('company')}><select value={o.companyId} onChange={e => u('companyId', e.target.value)}>{COMPANIES.filter(c => c.id !== 'own').map(c => <option key={c.id} value={c.id}>{c.name} · {getLang() === 'uk' ? { direct: "прямолінійний", demanding: "вимогливий", supportive: "доброзичливий", analytical: "аналітичний" }[c.mgr.style] || c.mgr.style : c.mgr.style}{getLang() === 'uk' ? ' менеджер' : ' manager'}</option>)}</select><small>{COMPANIES.find(c => c.id === o.companyId)?.blurb}</small></Field>
    </div>
    <h3>{t('mode')}</h3>
    <div className="modes">{Object.keys(MODES).map(m => <button key={m} className={cx('mode', o.mode === m && 'on')} onClick={() => u('mode', m)}><b>{t('m.' + m)}</b><span>{desc[m]}</span></button>)}</div>
    <div className="wiz-grid">
      <Field label={`${t('difficulty')}: ${o.difficulty ?? { academy: 1, junior: 2, professional: 3, hardcore: 5, sandbox: 3, exam: 3 }[o.mode]}/5`}><input type="range" min="1" max="5" value={o.difficulty ?? { academy: 1, junior: 2, professional: 3, hardcore: 5, sandbox: 3, exam: 3 }[o.mode]} onChange={e => u('difficulty', +e.target.value)} /></Field>
      <label className="chk"><input type="checkbox" checked={o.hints ?? M.hints} disabled={o.mode === 'exam'} onChange={e => u('hints', e.target.checked)} /> {t('hints')}</label>
      {o.mode === 'sandbox' && <><Field label={`Trucks: ${o.trucks}`}><input type="range" min="1" max="10" value={o.trucks} onChange={e => u('trucks', +e.target.value)} /></Field><Field label="Starting budget"><input type="number" inputMode="numeric" value={o.budget} onChange={e => u('budget', +e.target.value)} /></Field>
        <Field label={`${t('eventFreq')}: ×${o.eventFreq}`}><input type="range" min="0" max="3" step="0.25" value={o.eventFreq} onChange={e => u('eventFreq', +e.target.value)} /></Field>
        <Field label="Start month (seasonality)"><select value={o.month} onChange={e => u('month', e.target.value)}><option value="">Next Monday (today's season)</option>{['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => <option key={m} value={i}>{m}</option>)}</select></Field>
        <label className="chk"><input type="checkbox" checked={o.unlimited} onChange={e => u('unlimited', e.target.checked)} /> Unlimited money</label><label className="chk"><input type="checkbox" checked={o.termination} onChange={e => u('termination', e.target.checked)} /> Allow termination</label></>}
    </div>
    <p className="sub">All companies, brokers, drivers, loads and documents are fictional. No real brokers or drivers are contacted.</p>
    <div className="row gap">{canCancel && <Btn onClick={onCancel}>{t('cancel')}</Btn>}<Btn kind="pri lg" onClick={() => onStart({ ...o, name: o.name.trim() || 'Dispatcher' })}>{t('start')} →</Btn></div>
  </div></div>;
}

// ---------- End screens ----------
export function EndScreen() {
  const S = getS(); const [apply, setApply] = useState(null);
  if (S.exam?.done && S.exam.report && !S.exam.ack) return <Modal title={t('examDone')} wide onClose={() => act(s => { s.exam.ack = true; })}><p className={S.exam.report.passed ? 'pos' : 'neg'}><b>{S.exam.report.passed ? 'Passed.' : 'Not passed.'}</b> Score {S.exam.report.score ?? 0}/100 · grade {S.exam.report.grade}. Detailed explanation below.</p><ReportView r={S.exam.report} /></Modal>;
  if (!S.ended) return null; const E = S.ended;
  const restart = mode => { const s = newGame({ name: S.player.name, companyId: S.company.id === 'own' ? 'gpf' : S.company.id, mode, lang: S.cfg.lang }); setS(s); };
  return <Modal title={E.type === 'fired' ? t('fired') : 'Company bankrupt'} wide>
    <div className="banner crit"><b>{t('reasons')}:</b> {E.reasons.join(' ')}</div>
    <div className="kv2"><span>{t('company')}</span><b>{E.company || S.company.name}</b><span>{t('position')}</span><b>{E.position}</b><span>Days worked</span><b>{E.days}</b><span>Average daily score</span><b>{E.avgScore ?? '–'}</b><span>Company cash</span><b>{$(S.company.balance)}</b><span>Your earnings</span><b>{$(S.player.earnings)}</b></div>
    {E.report && <ReportView r={E.report} />}
    <h3>{t('recommendations')}</h3><ul className="bul">{E.report?.focus?.map(k => <li key={k}>Improve <b>{k}</b>: review the related Academy lesson.</li>)}<li>Respond to every driver and broker message; report delays early.</li><li>Never give unsafe or illegal instructions.</li></ul>
    <div className="row gap wrap"><Btn kind="pri" onClick={() => restart(S.cfg.mode)}>{t('restart')}</Btn><Btn onClick={() => restart('academy')}>{t('backToAcademy')}</Btn>
      {COMPANIES.filter(c => c.id !== S.company.id && c.id !== 'own').map(c => <Btn key={c.id} kind="ghost" onClick={() => setApply(c)}>{t('applyElsewhere')}: {c.name}</Btn>)}</div>
    {apply && <Interview offer={{ name: apply.name }} onClose={() => setApply(null)} onPass={() => { const s = newGame({ name: S.player.name, companyId: apply.id, mode: S.cfg.mode, lang: S.cfg.lang }); s.player.history = [{ t: 0, text: `Hired by ${apply.name} after termination from ${E.company}` }, ...S.player.history]; s.player.rep = Math.max(30, S.player.rep); s.player.achievements = S.player.achievements; setTimeout(() => setS(s), 600); }} />}
  </Modal>;
}

// ---------- Settings ----------
export function Settings({ onNew }) {
  const S = getS(); const c = S.cfg; const [conf, setConf] = useState(false); const [exp, setExp] = useState(null); const [imp, setImp] = useState(''); const [cm, setCm] = useState({});
  const set = (k, v) => act(s => { s.cfg[k] = v; if (k === 'lang') setLang(v); if (k === 'ai') AI.mode = v === 'claude' && AI.sample ? 'claude' : 'offline'; });
  const cost = (k, v) => act(s => { s.cfg.costs[k] = v; });
  useEffect(() => { if (cloud.ready) Promise.all([1, 2].map(i => cloudMeta('c' + i).catch(() => null))).then(r => setCm({ c1: r[0], c2: r[1] })); }, [cloud.ready]);
  const slots = ['1', '2', '3'];
  return <div className="page settings"><h1>{t('nav.settings')}</h1><V2AISettings />
    <div className="g2">
      <Card title={t('language')}>
        <Field label={t('language')}><select value={c.lang} onChange={e => set('lang', e.target.value)}>{LANGS.map(l => <option key={l.id} value={l.id}>{l.native} ({l.name})</option>)}</select></Field>
        <Field label={t('commLanguage')} hint="Brokers and drivers communicate in American English, as in the real US market."><select value={c.commLang} onChange={e => set('commLang', e.target.value)}><option value="en">English (US)</option></select></Field>
        <label className="chk"><input type="checkbox" checked={c.bilingual} onChange={e => set('bilingual', e.target.checked)} /> {t('bilingual')}</label>
        <label className="chk"><input type="checkbox" checked={c.grammar} onChange={e => set('grammar', e.target.checked)} /> {t('grammar')} <span className="sub">(basic rule-based checker)</span></label>
        <h4>{t('coverage')}</h4><div className="cov">{LANGS.map(l => <div key={l.id}><span>{l.native}</span><div className="meter-t"><i className={coverage(l.id) > 90 ? 'good' : 'warn'} style={{ width: coverage(l.id) + '%' }} /></div><b className="num">{coverage(l.id)}%</b></div>)}</div>
        <p className="sub">Navigation, buttons, dashboard, settings, notifications headers and the glossary/phrasebook are translated into all 12 languages. Lessons and extended screens are fully translated in English, Ukrainian, Spanish and Russian; other languages show English for those parts.</p>
      </Card>
      <Card title={`${t('mode')}: ${t('m.' + c.mode)}`}>
        <label className="chk"><input type="checkbox" checked={c.hints} disabled={c.mode === 'exam'} onChange={e => set('hints', e.target.checked)} /> {t('hints')}</label>
        <Field label={`${t('difficulty')}: ${c.difficulty}/5`}><input type="range" min="1" max="5" value={c.difficulty} onChange={e => set('difficulty', +e.target.value)} disabled={c.mode !== 'sandbox'} /></Field>
        <Field label={`${t('eventFreq')}: ×${c.eventFreq}`}><input type="range" min="0" max="3" step="0.25" value={c.eventFreq} onChange={e => set('eventFreq', +e.target.value)} disabled={!['sandbox', 'academy'].includes(c.mode)} /></Field>
        <label className="chk"><input type="checkbox" checked={c.pauseOnUrgent} onChange={e => set('pauseOnUrgent', e.target.checked)} /> {t('pauseUrgent')}</label>
        <label className="chk"><input type="checkbox" checked={c.autoInvoice} onChange={e => set('autoInvoice', e.target.checked)} /> {t('autoInvoice')}</label>
        <Field label={t('textSize')}><select value={c.textSize} onChange={e => set('textSize', e.target.value)}><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option></select></Field>
        {canUndo(S) && <Btn onClick={undo}>{t('undo')}</Btn>}
        <p className="sub">Difficulty and event frequency are fixed by the mode except in Sandbox (and frequency in Academy).</p>
      </Card>
    </div>
    <div className="g2">
      <Card title={t('aiProvider')}>
        <label className="chk"><input type="radio" name="ai" checked={c.ai === 'offline'} onChange={() => set('ai', 'offline')} /> {t('offline')}</label>
        <label className="chk"><input type="radio" name="ai" disabled={!AI.sample} checked={c.ai === 'claude'} onChange={() => set('ai', 'claude')} /> {getLang() === 'uk' ? 'AI через сервер' : 'AI via server'} {!AI.sample && <span className="sub">(not available in this view)</span>}</label>
        <p className="sub">In both modes the simulation engine decides every outcome (rates, bookings, appointments, payments, repairs). Claude mode only writes the characters' wording and the coach's answers, using your own Claude account with your consent. No API keys are stored in this page. A custom server-side AI provider can be added later through the same agent interface.</p>
        {AI.lastError && <p className="neg sub">Last AI error: {AI.lastError}. Falling back to offline replies.</p>}
      </Card>
      <Card title={t('costsTitle')}>
        <div className="costgrid">{[['fuel', 'Diesel $/gal', 0.01], ['mpg', 'MPG', 0.1], ['drvCpm', 'Driver pay $/mi (new drivers)', 0.01], ['maint', 'Maintenance $/mi', 0.01], ['insDay', 'Insurance $/truck/day', 1], ['truckDay', 'Truck payment $/day', 1], ['trailerDay', 'Trailer payment $/day', 1], ['overheadDay', 'Overhead $/truck/day', 1], ['factorPct', 'Factoring fee %', 0.1]].map(([k, l, st]) => <Field key={k} label={l}><input type="number" inputMode="decimal" step={st} value={c.costs[k]} onChange={e => cost(k, +e.target.value || 0)} /></Field>)}</div>
        <label className="chk"><input type="checkbox" checked={c.costs.factoring} onChange={e => cost('factoring', e.target.checked)} /> {t('factoring')}</label>
        <p className="sub">Fictional but realistic values. Individual driver pay is set per driver.</p>
      </Card>
    </div>
    <Card title={t('saves')}>
      {!storageOk && <p className="neg">Browser storage is blocked here. Use Export to keep your progress.</p>}
      <div className="slots">{slots.map(sl => { const m = slotMeta(sl); return <div key={sl} className="slot"><b>{t('slot')} {sl}</b><span className="sub">{m ? `${m.name} · ${m.company} · day ${m.day} · ${m.mode} · ${new Date(m.saved).toLocaleString()}` : t('empty')}</span><div className="row gap"><Btn kind="sec sm" disabled={!storageOk} onClick={() => { if (saveLocal(sl)) { act(s => { s.academy.tut.saved = true; }); toast('Saved to slot ' + sl, 'good'); } else toast('Save failed (storage full or blocked).', 'warn'); }}>{t('save')}</Btn><Btn kind="ghost sm" disabled={!m} onClick={() => { try { loadLocal(sl); toast('Loaded slot ' + sl); } catch (e) { toast(e.message, 'warn'); } }}>{t('load')}</Btn></div></div>; })}
        {(() => { const m = slotMeta('auto'); return <div className="slot"><b>{t('autosave')}</b><span className="sub">{m ? `day ${m.day} · ${new Date(m.saved).toLocaleString()}` : t('empty')}</span><Btn kind="ghost sm" disabled={!m} onClick={() => { try { loadLocal('auto'); toast('Autosave loaded'); } catch (e) { toast(e.message, 'warn'); } }}>{t('load')}</Btn></div>; })()}
      </div>
      <h4>{t('cloud')}</h4>
      {cloud.ready ? <div className="slots">{['c1', 'c2'].map(sl => <div key={sl} className="slot"><b>Account slot {sl.slice(1)}</b><span className="sub">{cm[sl]?.meta ? `${cm[sl].meta.name} · day ${cm[sl].meta.day} · ${new Date(cm[sl].meta.saved).toLocaleString()}` : t('empty')}</span><div className="row gap"><Btn kind="sec sm" onClick={async () => { try { await cloudSave(sl); toast('Saved to your claude.ai account.', 'good'); setCm(x => ({ ...x, [sl]: { meta: { name: S.player.name, day: Math.floor((S.t + 360) / 1440) + 1, saved: Date.now() } } })); } catch (e) { toast('Account save failed: ' + (e.code || e.message), 'warn'); } }}>{t('save')}</Btn><Btn kind="ghost sm" disabled={!cm[sl]} onClick={async () => { try { await cloudLoad(sl); toast('Loaded from account.'); } catch (e) { toast('Load failed: ' + (e.code || e.message), 'warn'); } }}>{t('load')}</Btn></div></div>)}<p className="sub">Stored privately in your claude.ai account for this artifact, so you can continue on another device where you're signed in.</p></div> : <p className="sub">{t('notConnected')}: account saves need you to be signed in to claude.ai while viewing this artifact. Local slots and export still work. Other cloud sync (your own backend) is not connected.</p>}
      <h4>{t('export')} / {t('import')}</h4>
      <div className="row gap wrap"><Btn onClick={async () => { const r = await exportSave(); if (r.ok) toast('Save file offered for download.', 'good'); else { setExp(r.json || null); if (r.msg) toast(r.msg, 'warn'); } }}>{t('export')}</Btn>
        <label className="btn ghost">{t('import')} file<input type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files[0]; if (!f) return; try { importSave(await f.text()); toast('Save imported.', 'good'); } catch (er) { toast(er.message, 'warn'); } }} /></label></div>
      {exp && <><p className="sub">Copy this text and keep it somewhere safe. Paste it below to import later.</p><textarea className="mono exp" readOnly value={exp} onFocus={e => e.target.select()} /></>}
      <details><summary>Import from text</summary><textarea className="mono exp" value={imp} onChange={e => setImp(e.target.value)} placeholder="Paste save JSON" /><Btn disabled={!imp} onClick={() => { try { importSave(imp); toast('Save imported.', 'good'); } catch (er) { toast(er.message, 'warn'); } }}>{t('import')}</Btn></details>
      <div className="row gap" style={{ marginTop: 12 }}><Btn kind="danger" onClick={() => setConf(true)}>{t('newCareer')}</Btn></div>
    </Card>
    <SaveBackups />
    <Card title="About the rules"><p className="sub">HOS: {HOS_RULES.source}. Maps are simplified offline approximations; distances and tolls are estimates. Prepared for future integrations (server AI, routing APIs, accounts) without requiring paid services.</p></Card>
    {conf && <Confirm title={t('resetTitle')} body={t('resetBody')} onNo={() => setConf(false)} onYes={() => { setConf(false); onNew(); }} />}
  </div>;
}
