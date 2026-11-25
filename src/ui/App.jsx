import { t, setLang } from '../i18n/index.js';
import { getS, setS, act, useVer, toasts, toast, advance, emit, loadLocal, slotMeta, initCapabilities, autosave } from './store.js';
import { Btn, Pill, go, cx, $ } from './components.jsx';
import { newGame } from '../engine/sim.js';
import { fmtClock } from '../engine/time.js';
import { unreadTotal } from '../engine/core.js';
import { Dashboard } from './pages/Dashboard.jsx';
import { LoadBoard } from './pages/LoadBoard.jsx';
import { Trucks, Drivers } from './pages/Fleet.jsx';
import { MapView } from './pages/MapView.jsx';
import { Messages } from './pages/Messages.jsx';
import { Documents } from './pages/Documents.jsx';
import { Finances } from './pages/Finances.jsx';
import { Academy } from './pages/Academy.jsx';
import { Career, Reports, Coach } from './pages/Career.jsx';
import { Events, EventModal, Wizard, EndScreen, Settings } from './pages/System.jsx';
import { DSRealMap } from './v341/atlas.js';
import { DSBoundary } from './v341/boundary.js';
import { DSLocalized } from './v341/localize.js';
import { APP_VERSION } from '../version.js';
const { useState, useEffect, useRef } = React;

const NAV = [['dashboard', 'nav.dashboard', '◧'], ['loads', 'nav.loads', '☰'], ['trucks', 'nav.trucks', '⛟'], ['drivers', 'nav.drivers', '☺'], ['map', 'nav.map', '⌖'], ['messages', 'nav.messages', '✉'], ['events', 'eventsTab', '⚠'], ['documents', 'nav.documents', '▤'], ['finances', 'nav.finances', '$'], ['academy', 'nav.academy', '✎'], ['coach', 'nav.coach', '✦'], ['career', 'nav.career', '↗'], ['reports', 'nav.reports', '▥'], ['settings', 'nav.settings', '⚙']];
const PAGES = { dashboard: Dashboard, loads: LoadBoard, trucks: Trucks, drivers: Drivers, map: DSRealMap, offlineMap: MapView, messages: Messages, events: Events, documents: Documents, finances: Finances, academy: Academy, coach: Coach, career: Career, reports: Reports, settings: Settings };
const MOBILE = ['dashboard', 'loads', 'map', 'messages'];

export function App() {
  useVer(); const S = getS(); const [wiz, setWiz] = useState(!S); const [bell, setBell] = useState(false); const [more, setMore] = useState(false);
  const evCount = useRef(0);
  useEffect(() => { initCapabilities(); const h = () => { const k = location.hash.slice(1); const S2 = getS(); if (S2 && PAGES[k] && S2.ui.tab !== k) act(s => { s.ui.tab = k; }); }; window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  useEffect(() => { if (!S) return; const n = S.events.active.length; if (n > evCount.current && S.cfg.pauseOnUrgent && !S.ui.event) act(s => { s.ui.event = s.events.active[s.events.active.length - 1].id; }); evCount.current = n; });
  useEffect(() => { if (S && S.ui.tab === 'loads' && !S.academy.tut.board) act(s => { s.academy.tut.board = true; }); }, [S?.ui.tab]);
  if (!S || wiz) return <><Boot onLoaded={() => setWiz(false)} onStart={o => { const s = newGame(o); setS(s); setWiz(false); try { history.replaceState(null, '', '#dashboard'); } catch { } }} canCancel={!!S} onCancel={() => setWiz(false)} /><Toasts /></>;
  const Page = PAGES[S.ui.tab] || Dashboard; const unread = unreadTotal(S); const nUnread = S.notifs.filter(n => !n.read).length;
  const badge = k => k === 'messages' ? unread : k === 'events' ? S.events.active.length : k === 'documents' ? S.docs.filter(d => d.status === 'pending').length : 0;
  const navBtn = ([k, l, ic], cls) => <button key={k} className={cx(cls, S.ui.tab === k && 'on')} onClick={() => { go(k); setMore(false); }} aria-current={S.ui.tab === k ? 'page' : undefined}><span className="ic" aria-hidden="true">{ic}</span><span className="lbl">{t(l)}</span>{badge(k) ? <span className="badge">{badge(k)}</span> : null}</button>;
  return <div className={cx('app', 'ts-' + S.cfg.textSize)}>
    <nav className="side-nav" aria-label="Main"><div className="brand"><span className="logo">▲</span><b>DispatchSim</b></div>{NAV.map(n => navBtn(n, 'nav-i'))}<div className="nav-foot sub">{t('m.' + S.cfg.mode)} · {S.player.name}<div className="ds-ver" data-testid="nav-version" title="DispatchSim 4.0 Pro, Phase 0 preview">v{APP_VERSION}</div></div></nav>
    <div className="main">
      <header className="topbar">
        <div className="clock"><b className="num mono">{fmtClock(S.t)}</b><span className="sub">CT</span></div>
        <div className="ctrl" role="group" aria-label="Simulation speed">
          <Btn kind={S.run ? 'sec' : 'pri'} onClick={() => act(s => { s.run = !s.run; })} disabled={!!S.ended}>{S.run ? '❚❚ ' + t('pause') : '▶ ' + t('play')}</Btn>
          {[1, 4, 12, 24].map(x => <Btn key={x} kind={cx('ghost', S.speed === x && 'on')} onClick={() => act(s => { s.speed = x; s.run = true; })}>{x}×</Btn>)}
          <Btn kind="ghost" onClick={() => advance('event')} title="Advance until something needs your attention">⏭ {t('nextEvent')}</Btn>
          <Btn kind="ghost" onClick={() => advance('day')}>⏩ {t('nextDay')}</Btn>
        </div>
        <div className="tb-right">
          <Pill tone={S.company.balance < 0 ? 'crit' : 'n'}>{$(S.company.balance)}</Pill>
          <button className="bell" onClick={() => setBell(b => !b)} aria-label={t('notifications')}>🔔{nUnread ? <span className="badge">{nUnread > 99 ? '99+' : nUnread}</span> : null}</button>
        </div>
      </header>
      {S.ui.tab !== 'dashboard' && S.cfg.mode === 'academy' && <HintBar />}
      <main className="content" id="main"><DSBoundary key={S.ui.tab}><Page onNew={() => setWiz(true)} /></DSBoundary></main>
    </div>
    <nav className="bottom-nav" aria-label="Main (mobile)">{NAV.filter(n => MOBILE.includes(n[0])).map(n => navBtn(n, 'bn'))}<button className={cx('bn', more && 'on')} onClick={() => setMore(m => !m)}><span className="ic">⋯</span><span className="lbl">{t('more')}</span>{NAV.filter(n => !MOBILE.includes(n[0])).some(n => badge(n[0])) ? <span className="badge dot" /> : null}</button></nav>
    {more && <div className="sheet" onClick={() => setMore(false)}><div className="sheet-b" onClick={e => e.stopPropagation()}>{NAV.filter(n => !MOBILE.includes(n[0])).map(n => navBtn(n, 'sheet-i'))}</div></div>}
    {bell && <Notifs onClose={() => setBell(false)} />}
    <EventModal /><EndScreen /><Toasts />
  </div>;
}

function HintBar() {
  const S = getS(); const tips = { loads: 'Pick your truck at the top, then sort by estimated profit. Open a load to see feasibility, negotiate and book.', messages: 'Write naturally. Use 💡 for suggested phrases; grammar tips appear under the box.', documents: 'Compare each document with the load. Approve it, or report the field that is wrong.', map: 'Drag to pan, scroll or pinch to zoom. Click a truck to see its route.', events: 'Choose the safe option that also keeps the broker informed.', finances: 'Revenue counts when a load is delivered; cash arrives when the broker pays your invoice.', drivers: 'Every decision changes these values. The history explains why.', trucks: 'Check HOS before planning. Service trucks while idle to prevent breakdowns.' };
  const tip = tips[S.ui.tab]; if (!tip || !S.cfg.hints) return null;
  return <div className="hintbar">💡 {tip}</div>;
}
function Notifs({ onClose }) {
  const S = getS(); const [f, setF] = useState('all');
  const list = S.notifs.filter(n => f === 'all' || n.pri === f).slice(0, 80);
  const open = n => { act(s => { const x = s.notifs.find(y => y.id === n.id); if (x) x.read = true; }); if (n.link) { const L = n.link; go(L.tab, L.tab === 'messages' ? { openThread: L.id } : L.tab === 'loads' ? { load: L.id } : L.tab === 'trucks' ? { truck: L.id } : L.tab === 'drivers' ? { driver: L.id } : L.tab === 'reports' ? { report: L.id } : L.tab === 'events' && L.id ? { event: L.id } : {}); } onClose(); };
  return <div className="notifs" role="dialog" aria-label={t('notifications')}><header className="row between"><b>{t('notifications')}</b><div className="row gap"><button className="lnk" onClick={() => act(s => s.notifs.forEach(n => { n.read = true; }))}>Mark all read</button><button className="x" onClick={onClose} aria-label={t('close')}>✕</button></div></header>
    <div className="kind-f">{['all', 'critical', 'urgent', 'important', 'normal', 'info'].map(p => <button key={p} className={f === p ? 'on' : ''} onClick={() => setF(p)}>{p}</button>)}</div>
    <ul>{list.map(n => <li key={n.id} className={cx('pri-' + n.pri, !n.read && 'unread')}><button onClick={() => open(n)}><span className={'pdot2 ' + n.pri} /><span className="grow"><DSLocalized text={n.text} /><span className="sub">{fmtClock(n.t)}</span></span></button></li>)}</ul></div>;
}
function Toasts() { useVer(); return <div className="toasts" aria-live="polite">{toasts.map(x => <div key={x.id} className={'toast ' + x.kind}>{x.text}</div>)}</div>; }

function Boot({ onStart, canCancel, onCancel, onLoaded }) {
  const m = slotMeta('auto');
  return <>{m && !canCancel && <div className="resume"><div><b>Continue your career?</b><div className="sub">{m.name} · {m.company} · day {m.day} · {m.mode}</div></div><Btn kind="pri" onClick={() => { try { loadLocal('auto'); onLoaded(); } catch (e) { toast(e.message, 'warn'); } }}>{t('load')}</Btn></div>}<Wizard onStart={onStart} canCancel={canCancel} onCancel={onCancel} /></>;
}
