import { t, L as Lc, getLang, tl } from '../../i18n/index.js';
import { getS, act, emit, queueReply, toast } from '../store.js';
import { Btn, Pill, go, cx, Empty } from '../components.jsx';
import { postMsg, ensureThread, brokerThread, driverOf, truckOfDriver } from '../../engine/core.js';
import { presence, AI } from '../../engine/agents.js';
import { fmtCT } from '../../engine/time.js';
import { BROKERS } from '../../data/world.js';
import { PHRASES, grammarCheck } from '../../data/academy.js';
import { GLOSSARY } from '../../data/glossary.js';
const { useState, useEffect, useRef } = React;

const KINDS = [['all', 'All'], ['driver', 'Drivers'], ['broker', 'Brokers'], ['manager', 'Manager'], ['team', 'Team'], ['facility', 'Shippers/Receivers'], ['shop', 'Repair shops']];
const kindOf = th => th.kind === 'shipper' || th.kind === 'receiver' ? 'facility' : th.kind;
const dot = st => ({ online: 'good', busy: 'warn', away: 'muted', unavailable: 'crit', offline: 'crit' }[st]);

export function Messages() {
  const S = getS(); const [q, setQ] = useState(''); const [kind, setKind] = useState('all'); const [newOpen, setNew] = useState(false);
  const list = Object.values(S.threads).filter(th => (kind === 'all' || kindOf(th) === kind) && (!q || (th.name + ' ' + (th.sub || '') + ' ' + th.msgs.map(m => m.text).join(' ')).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (b.last || 0) - (a.last || 0));
  const cur = S.threads[S.ui.openThread];
  const open = id => act(s => { s.ui.openThread = id; if (s.threads[id]) s.threads[id].unread = 0; });
  return <div className={cx('page msgs', cur && 'has-thread')}>
    <div className="th-list">
      <div className="th-tools"><input type="search" aria-label={t('search')} placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} /><Btn kind="ghost sm" onClick={() => setNew(x => !x)}>+ {t('newChat')}</Btn></div>
      {newOpen && <div className="newchat">{S.drivers.filter(d => d.status === 'active').map(d => <button key={d.id} className="chip" onClick={() => { setNew(false); open('drv:' + d.id); }}>{d.name}</button>)}{BROKERS.map((b, i) => <button key={i} className="chip" onClick={() => { act(s => brokerThread(s, i)); setNew(false); open('brk:' + i); }}>{b.contact} · {b.name}</button>)}<button className="chip" onClick={() => { setNew(false); open('mgr'); }}>Manager</button><button className="chip" onClick={() => { setNew(false); open('team'); }}>Dispatch team</button></div>}
      <div className="kind-f">{KINDS.map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div>
      <div className="th-scroll">{list.length ? list.map(th => { const last = th.msgs[th.msgs.length - 1], pr = presence(S, th); return <button key={th.id} className={cx('th', th.id === S.ui.openThread && 'on')} onClick={() => open(th.id)}>
        <span className="av">{th.name.split(' ').map(x => x[0]).slice(0, 2).join('')}<i className={'pdot ' + dot(pr.st)} /></span>
        <span className="grow"><b>{th.name}</b><span className="sub one">{th.typing ? t('typing') : last ? (last.from === 'me' ? 'You: ' : '') + last.text : th.sub}</span></span>
        <span className="th-meta"><span className="sub">{last ? fmtCT(last.t).slice(4) : ''}</span>{th.unread ? <span className="badge">{th.unread}</span> : null}</span></button>; }) : <Empty>No conversations match.</Empty>}</div>
    </div>
    <div className="chat-pane">{cur ? <Chat th={cur} /> : <Empty>{t('noThread')}</Empty>}</div>
  </div>;
}

function Chat({ th }) {
  const S = getS(); const [text, setText] = useState(() => S.ui.draft || ''); const [showP, setShowP] = useState(false); const [tr, setTr] = useState({}); const box = useRef(null);
  useEffect(() => { if (S.ui.draft) act(s => { s.ui.draft = null; }); }, []);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [th.id, th.msgs.length, th.typing]);
  useEffect(() => { if (th.unread) act(() => { th.unread = 0; }); }, [th.msgs.length]);
  const pr = presence(S, th); const learning = S.cfg.hints || ['academy', 'junior'].includes(S.cfg.mode);
  const gc = S.cfg.grammar && text.trim().length > 2 ? grammarCheck(text) : null;
  const send = e => { e?.preventDefault(); const v = text.trim(); if (!v) return; act(s => { postMsg(s, th.id, 'me', v); if (th.kind === 'driver') { const d = driverOf(s, th.driverId); if (d) d.lastUnanswered = null; } }); queueReply(th.id, v); setText(''); };
  const ref = th.ref || {}; const L = ref.loadId && S.loads[ref.loadId]; const trk = ref.truckId && S.trucks.find(x => x.id === ref.truckId) || (th.kind === 'driver' && truckOfDriver(S, driverOf(S, th.driverId)));
  const translate = async m => {
    const ph = PHRASES.find(p => m.text.includes(p.en.split('{')[0].trim()) && p.en.split('{')[0].trim().length > 8);
    if (ph && ph[getLang()]) return setTr(x => ({ ...x, [m.id]: ph[getLang()] }));
    if (AI.sample && AI.mode === 'claude') { setTr(x => ({ ...x, [m.id]: '…' })); try { const r = await AI.sample(`Translate this trucking message into the language with code "${getLang()}". Keep load IDs, money and times unchanged. Reply with the translation only.\n\n${m.text}`, { modelTier: 'quick' }); setTr(x => ({ ...x, [m.id]: r.text.trim() })); } catch { setTr(x => ({ ...x, [m.id]: 'Translation unavailable.' })); } return; }
    const terms = Object.values(GLOSSARY).filter(g => m.text.toLowerCase().includes(g.term.toLowerCase().split(' (')[0].split(' /')[0].toLowerCase()));
    setTr(x => ({ ...x, [m.id]: terms.length ? 'Vocabulary: ' + terms.map(g => `${g.term} = ${Lc(g)}`).join(' · ') : 'Offline mode translates phrasebook sentences and trucking terms only. Turn on Claude AI in Settings for full translation.' }));
  };
  const phrases = PHRASES.filter(p => p.k === (th.kind === 'driver' ? 'driver' : 'broker'));
  const fill = s => s.replace('{id}', L?.id || 'DS-30000').replace('{amt}', L ? String(Math.round(L.rate * 1.07 / 50) * 50) : '2,000').replace('{dh}', '45').replace('{city}', L?.o || 'Chicago');
  return <div className="chat">
    <header className="chat-h">
      <Btn kind="ghost sm" className="only-m" onClick={() => act(s => { s.ui.openThread = null; })}>← {t('back')}</Btn>
      <div className="grow"><b>{th.name}</b><div className="sub"><i className={'pdot inline ' + dot(pr.st)} />{pr.label} · {th.sub}</div></div>
      <div className="ctx">{L && <button className="chip" onClick={() => go('loads', { load: L.id })}><span className="mono">{L.id}</span> {L.o}→{L.d} · ${L.rate}</button>}{trk && <button className="chip" onClick={() => go('trucks', { truck: trk.id })}>Truck {trk.unit}</button>}</div>
    </header>
    <div className="ai-note sub">{AI.mode === 'claude' ? '✦ ' + t('aiOn') : '⚙ ' + t('scripted')}</div>
    <div className="chat-b" ref={box} aria-live="polite">
      {th.msgs.map(m => <div key={m.id} className={cx('bub', m.from === 'me' ? 'me' : 'them', m.auto && 'auto')}>
        <div className="bub-t">{m.text}</div>
        {tr[m.id] && <div className="bub-tr">{tr[m.id]}</div>}
        <div className="bub-m"><span>{fmtCT(m.t)}</span>{m.from === 'me' && <span>✓</span>}{m.ai && <span title="Phrased by Claude; facts from the simulation">✦ AI</span>}{m.from === 'them' && getLang() !== 'en' && <button className="lnk" onClick={() => translate(m)}>{t('translate')}</button>}{m.from === 'them' && getLang() === 'en' && S.cfg.bilingual && <button className="lnk" onClick={() => translate(m)}>{t('translate')}</button>}{m.eventId && S.events.active.some(e => e.id === m.eventId) && <button className="lnk strong" onClick={() => act(s => { s.ui.event = m.eventId; })}>{t('respond')} →</button>}</div>
      </div>)}
      {th.typing && <div className="bub them typing"><span /><span /><span /></div>}
      {th.waitNote && !th.typing && <div className="sub center">{th.name} is {pr.label.toLowerCase()}. Your message will be answered when they're available.</div>}
    </div>
    {learning && showP && <div className="phrases">{phrases.map((p, i) => <button key={i} className="phr" onClick={() => { setText(fill(p.en)); setShowP(false); }}><span>{fill(p.en)}</span>{getLang() !== 'en' && <em>{fill(p[getLang()] || '')}</em>}</button>)}</div>}
    {gc && gc.fixes.length > 0 && <div className="gram"><span>✎ {t('grammarTip')}: <b>{gc.fixed}</b> <span className="sub">({gc.fixes.join(' ')})</span></span><Btn kind="ghost sm" onClick={() => setText(gc.fixed)}>{t('applyFix')}</Btn></div>}
    <form className="composer" onSubmit={send}>{learning && <Btn kind="ghost sm" onClick={() => setShowP(x => !x)} aria-label={t('suggested')} title={t('suggested')}>💡</Btn>}
      <textarea rows="1" aria-label={t('typeMessage')} placeholder={t('typeMessage')} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
      <Btn kind="pri" type="submit" disabled={!text.trim()}>{t('send')}</Btn></form>
  </div>;
}
