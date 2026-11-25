import { t } from '../../i18n/index.js';
import { getS, act, toast } from '../store.js';
import { Card, Pill, Btn, Meter, Term, go, $, cx, TruckStatus, Empty } from '../components.jsx';
import { CITIES, REGIONS } from '../../data/geo.js';
import { DRIVER_POOL, EQ_LIST } from '../../data/world.js';
import { driverOf, firstName } from '../../engine/core.js';
import { hosLeft, cycleUsed, HOS_RULES } from '../../engine/hos.js';
import { availability } from '../../engine/market.js';
import { nearestCity } from '../../engine/route.js';
import { fmtLocal, fmtCT, hrs } from '../../engine/time.js';
import { serviceTruck, sendHome, startRest, hireDriver, buyTruck } from '../../engine/sim.js';
const { useState } = React;

function HosBars({ d }) {
  const S = getS(), h = hosLeft(d.hos, S.t);
  const bar = (label, left, max, k) => <div className="hosb"><span>{label}</span><div className="meter-t"><i className={left / max < 0.15 ? 'crit' : left / max < 0.35 ? 'warn' : 'good'} style={{ width: Math.max(2, left / max * 100) + '%' }} /></div><b className="num">{left.toFixed(1)}h</b></div>;
  return <div className="hos">{bar(t('driveLeft'), h.drive, 11)}{bar(t('windowLeft'), h.window, 14)}{bar(t('breakIn'), h.breakIn, 8)}{bar(t('cycleLeft'), h.cycle, 70)}<div className="sub">Duty status: <b>{({ D: 'Driving', ON: 'On duty', OFF: 'Off duty', SB: 'Sleeper berth' })[d.hos.st]}</b>{d.hos.viol.length ? <> · <span className="neg">{d.hos.viol.length} violation(s)</span></> : null}</div></div>;
}
// Simple ELD-style 24h grid from the duty-status log.
function Eld({ d }) {
  const S = getS(); const from = S.t - 24 * 60; const rows = ['OFF', 'SB', 'D', 'ON'];
  const segs = []; const log = [...d.hos.log].filter(x => x.t <= S.t); let cur = log.filter(x => x.t <= from).pop()?.st || 'OFF', ct = from;
  for (const e of log.filter(x => x.t > from)) { segs.push({ st: cur, a: ct, b: e.t }); cur = e.st; ct = e.t; } segs.push({ st: cur, a: ct, b: S.t });
  const X = v => (v - from) / (24 * 60) * 100;
  return <div className="eld" aria-label="Last 24 hours duty status"><div className="eld-l">{rows.map(r => <span key={r}>{r}</span>)}</div><svg viewBox="0 0 100 40" preserveAspectRatio="none">{[0, 25, 50, 75, 100].map(x => <line key={x} x1={x} x2={x} y1="0" y2="40" className="grid" />)}{segs.map((s, i) => <rect key={i} x={X(s.a)} width={Math.max(0.3, X(s.b) - X(s.a))} y={rows.indexOf(s.st) * 10 + 2} height="6" rx="1" className={'eld-' + s.st} />)}</svg><div className="sub">Last 24 h · {fmtCT(from)} → now</div></div>;
}

export function Trucks() {
  const S = getS(); const [hire, setHire] = useState(null);
  return <div className="page"><div className="row between wrap"><h1>{t('nav.trucks')}</h1>{(S.player.owner || S.cfg.mode === 'sandbox') && <div className="row gap">{EQ_LIST.slice(0, 4).map(e => <Btn key={e} kind="ghost sm" onClick={() => { const r = act(s => buyTruck(s, e)); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('buyTruck')}: {e}</Btn>)}</div>}</div>
    <div className="cards-grid">{S.trucks.map(tr => { const d = driverOf(S, tr.driverId), L = tr.cur && S.loads[tr.cur], av = d ? availability(S, tr) : null, near = nearestCity(tr.pos);
      return <Card key={tr.id} className={cx(S.ui.truck === tr.id && 'hl')} title={<><span className="mono">Truck {tr.unit}</span> <span className="sub">{tr.year} {tr.make}</span></>} right={<TruckStatus tr={tr} />}>
        <div className="kv2"><span>{t('equipment')}</span><b>53′ {tr.eq}</b><span>{t('driver')}</span><b>{d ? <a className="lnk" onClick={() => go('drivers', { driver: d.id })}>{d.name}</a> : <span className="neg">—</span>}</b>
          <span>{t('location')}</span><b>{near.mi < 15 ? near.city + ', ' + CITIES[near.city][2] : `${Math.round(near.mi)} mi from ${near.city}`}</b>
          <span>{t('currentLoad')}</span><b>{L ? <a className="lnk mono" onClick={() => go('loads', { load: L.id })}>{L.id} {L.o}→{L.d}</a> : '—'}</b>
          {tr.route && <><span>Leg</span><b className="num">{Math.round(tr.prog)} / {Math.round(tr.route.miles)} mi to {tr.route.to}</b></>}
          <span>{t('nextLoads')}</span><b>{tr.plan.length ? tr.plan.map(id => <a key={id} className="lnk mono" onClick={() => go('loads', { load: id })}>{id} </a>) : '—'}</b>
          {av && <><span>{t('availableAt')}</span><b>{av.city || '—'} · {fmtLocal(av.t, av.city || 'Chicago')}</b></>}
          <span>Odometer</span><b className="num">{Math.round(tr.odo).toLocaleString()} mi · fuel {Math.round(tr.fuelPct)}%</b>
          <span>{t('milesSinceService')}</span><b className={cx('num', tr.sinceService > 12000 && 'neg')}>{Math.round(tr.sinceService).toLocaleString()}</b></div>
        {d && <HosBars d={d} />}
        <div className="row gap wrap"><Btn kind="sec sm" onClick={() => act(s => { s.ui.planTruck = tr.id; s.ui.tab = 'loads'; })}>Find load</Btn><Btn kind="ghost sm" onClick={() => go('map', { mapTruck: tr.id })}>{t('nav.map')}</Btn><Btn kind="ghost sm" onClick={() => { const r = act(s => serviceTruck(s, tr)); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('service')}</Btn>{d && <Btn kind="ghost sm" onClick={() => go('messages', { openThread: 'drv:' + d.id })}>💬</Btn>}{!d && <Btn kind="pri sm" onClick={() => setHire(tr.id)}>{t('hire')}</Btn>}</div>
        {hire === tr.id && <HirePanel tr={tr} onDone={() => setHire(null)} />}
      </Card>; })}</div></div>;
}
function HirePanel({ tr, onDone }) {
  const S = getS(); const used = new Set(S.drivers.filter(d => d.status === 'active').map(d => d.name)); const left = new Set(S.drivers.filter(d => d.status !== 'active').map(d => d.name));
  const cands = DRIVER_POOL.filter(p => !used.has(p.name) && !left.has(p.name)).slice(0, 4);
  return <div className="hire">{cands.length ? cands.map(p => <div key={p.name} className="row between"><div><b>{p.name}</b>, {p.age} · {p.exp} yrs · {p.pers.join(', ')} · home {p.home}<div className="sub">Expects ${p.pay.toFixed(2)}/mi · recruiting cost $1,500</div></div><Btn kind="pri sm" onClick={() => { const r = act(s => hireDriver(s, tr.id, p.name)); toast(r.msg, r.ok ? 'good' : 'warn'); onDone(); }}>{t('hire')}</Btn></div>) : <p className="muted">No candidates available right now.</p>}</div>;
}

export function Drivers() {
  const S = getS(); const sel = S.drivers.find(d => d.id === S.ui.driver) || S.drivers[0];
  return <div className="page split">
    <div className="split-l"><h1>{t('nav.drivers')}</h1>{S.drivers.map(d => <button key={d.id} className={cx('drow', sel?.id === d.id && 'on')} onClick={() => act(s => { s.ui.driver = d.id; })}>
      <span className="av">{d.name.split(' ').map(x => x[0]).join('')}</span><span className="grow"><b>{d.name}</b><span className="sub">{d.status === 'active' ? `Truck ${S.trucks.find(x => x.id === d.truckId)?.unit || '—'} · ${d.pers.join(', ')}` : 'Left the company'}</span></span>
      <span className="mini"><Pill tone={d.stats.rel >= 60 ? 'good' : d.stats.rel >= 35 ? 'n' : 'crit'}>{Math.round(d.stats.rel)}</Pill></span></button>)}</div>
    <div className="split-r">{sel ? <DriverProfile d={sel} /> : <Empty>No drivers.</Empty>}</div>
  </div>;
}
function DriverProfile({ d }) {
  const S = getS(); const tr = S.trucks.find(x => x.id === d.truckId);
  const st = d.stats;
  return <div className="profile">
    <div className="prof-h"><span className="av lg">{d.name.split(' ').map(x => x[0]).join('')}</span><div><h2>{d.name}</h2><div className="sub">{d.age} · {d.exp} years · {t('home')}: {d.home}, {CITIES[d.home][2]} · {t('pay')}: ${d.pay.toFixed(2)}/mi{d.hazmat ? ' · Hazmat' : ''}</div><div className="row gap wrap">{d.pers.map(p => <Pill key={p}>{p}</Pill>)}<Pill tone="muted">prefers {d.prefs.map(r => REGIONS[r]).join(', ')}</Pill></div></div></div>
    {d.status !== 'active' && <div className="banner crit">{d.name} left the company.</div>}
    <p className="sub">{t('family')}: {d.family}</p>
    <div className="row gap wrap">{d.status === 'active' && <><Btn kind="pri sm" onClick={() => go('messages', { openThread: 'drv:' + d.id })}>💬 Message</Btn><Btn kind="sec sm" onClick={() => { const r = act(s => startRest(s, d)); toast(r.ok ? `${firstName(d.name)} is taking a 10-hour rest.` : r.msg, r.ok ? 'good' : 'warn'); }}>Approve 10h rest</Btn><Btn kind="ghost sm" onClick={() => { const r = act(s => sendHome(s, d)); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('sendHome')}</Btn></>}</div>
    {d.homeReq && <div className="banner warn">{t('homeRequest')}: home in {d.home} by {fmtLocal(d.homeReq.by, d.home)}</div>}
    <div className="g2">
      <Card title="Wellbeing & relationship">
        <Meter label={t('mood')} value={st.mood} /><Meter label={t('energy')} value={st.energy} /><Meter label={t('fatigue')} value={st.fatigue} invert /><Meter label={t('stress')} value={st.stress} invert />
        <Meter label={t('trust')} value={st.trust} /><Meter label={t('relationship')} value={st.rel} /><Meter label={t('satisfaction')} value={st.sat} /><Meter label={t('loyalty')} value={st.loyal} /><Meter label={t('resignRisk')} value={st.resign} invert />
      </Card>
      <Card title={<Term k="hos">{t('hos')}</Term>}>{d.status === 'active' ? <><HosBars d={d} /><Eld d={d} /><p className="sub">Rules: {HOS_RULES.maxDrive}h driving / {HOS_RULES.window}h window / {HOS_RULES.breakLen * 60}-min break after {HOS_RULES.breakAfter}h / {HOS_RULES.cycleHours}h in {HOS_RULES.cycleDays} days / {HOS_RULES.restart}h restart. Split sleeper and adverse-conditions exceptions are not modeled.</p></> : '—'}</Card>
    </div>
    <div className="g2">
      <Card title={t('history')}>{d.hist.length ? <ul className="hist">{d.hist.slice(0, 40).map((h, i) => <li key={i} className={h.kind}><span className="mono sub">{fmtCT(h.t)}</span> {h.why} <span className="deltas">{Object.entries(h.d).filter(([, v]) => v).map(([k, v]) => <span key={k} className={v > 0 ? (['fatigue', 'stress'].includes(k) ? 'neg' : 'pos') : (['fatigue', 'stress'].includes(k) ? 'pos' : 'neg')}>{t(k === 'rel' ? 'relationship' : k === 'sat' ? 'satisfaction' : k === 'loyal' ? 'loyalty' : k)} {v > 0 ? '+' : ''}{v}</span>)}</span></li>)}</ul> : <p className="muted">No changes yet. Your decisions and messages will show up here with the reason.</p>}</Card>
      <Card title={`${t('memory')} · ${t('promises')}`}>{d.mem.length || d.promises.length ? <ul className="hist">{d.promises.map((p, i) => <li key={'p' + i} className={p.done ? 'pos' : p.broken ? 'neg' : ''}>Promise: {p.what} · by {fmtCT(p.by)} · {p.done ? 'kept' : p.broken ? 'broken' : 'open'}</li>)}{d.mem.slice(0, 15).map((m, i) => <li key={i}><span className="mono sub">{fmtCT(m.t)}</span> {m.text}</li>)}</ul> : <p className="muted">Nothing remembered yet.</p>}</Card>
    </div>
  </div>;
}
