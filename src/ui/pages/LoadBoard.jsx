import { t } from '../../i18n/index.js';
import { getS, act, toast, emit } from '../store.js';
import { Card, Pill, Btn, Field, Term, go, $, cx, Empty, Modal } from '../components.jsx';
import { CITIES } from '../../data/geo.js';
import { BROKERS, EQ_LIST, brokerEmail } from '../../data/world.js';
import { availability, compat, estimate, checkBooking } from '../../engine/market.js';
import { roadMiles } from '../../engine/route.js';
import { fmtWindow, fmtLocal, dayIndex, fmtDate, hrs, DAYS } from '../../engine/time.js';
import { negotiate, acceptCounter, bookLoad, cancelBooked, reassign } from '../../engine/sim.js';
import { brokerThread, driverOf, firstName } from '../../engine/core.js';
import { PHRASES } from '../../data/academy.js';
import { DSMentor } from '../v341/mentor.js';
const { useState, useMemo } = React;

const F0 = { o: '', d: '', st: '', radius: 0, day: '', dday: '', minRate: '', minRpm: 0, maxDh: 0, eq: '', maxWt: 0, minCredit: 0, minProfit: '', compat: true, sort: 'profit' };
const f0For = S => ({ ...F0, minCredit: ['academy', 'junior'].includes(S.cfg.mode) ? 60 : 0 });
const STATES = [...new Set(Object.values(CITIES).map(c => c[2]))].sort();

export function LoadBoard() {
  const S = getS();
  const [f, setF] = useState(() => ({ ...f0For(S), eq: S.trucks[0]?.eq || '' }));
  const [limit, setLimit] = useState(60); const [showF, setShowF] = useState(false);
  const truckId = S.ui.planTruck && S.trucks.find(x => x.id === S.ui.planTruck) ? S.ui.planTruck : (S.trucks.find(x => x.driverId && !x.cur && !x.plan.length) || S.trucks.find(x => x.driverId) || S.trucks[0])?.id;
  const tr = S.trucks.find(x => x.id === truckId);
  const av = useMemo(() => tr ? availability(S, tr) : null, [truckId, S.t - S.t % 30, tr?.plan.length, tr?.cur]);
  const u = (k, v) => setF(x => ({ ...x, [k]: v }));
  const today = dayIndex(S.t);
  const rows = useMemo(() => {
    const out = [];
    for (const L of Object.values(S.loads)) {
      if (L.st !== 'posted') continue;
      const mo = (L.o + ', ' + CITIES[L.o][2]).toLowerCase(), md = (L.d + ', ' + CITIES[L.d][2]).toLowerCase();
      if (f.o && !mo.includes(f.o.toLowerCase())) continue; if (f.d && !md.includes(f.d.toLowerCase())) continue;
      if (f.st && CITIES[L.o][2] !== f.st) continue; if (f.eq && L.eq !== f.eq && !(f.eq !== 'Power Only' && L.eq === 'Power Only' && f.compat)) continue;
      if (f.day !== '' && dayIndex(L.pu[0]) - today !== +f.day) continue; if (f.dday !== '' && dayIndex(L.del[0]) - today !== +f.dday) continue;
      if (f.minRate && L.rate < +f.minRate) continue; if (f.minRpm && L.rate / L.mi < f.minRpm) continue; if (f.maxWt && L.wt > f.maxWt) continue;
      if (f.minCredit && BROKERS[L.br].credit < f.minCredit) continue;
      const dh = av ? roadMiles(av.city || av.pos, L.o) : 0;
      if (f.maxDh && dh > f.maxDh) continue; if (f.radius && dh / 1.07 > f.radius) continue;
      if (f.compat && tr) { if (compat(S, L, tr).length) continue; if (av && av.t + dh / 50 * 60 > L.pu[1]) continue; }
      const est = estimate(S, L, dh);
      if (f.minProfit !== '' && est.profit < +f.minProfit) continue;
      out.push({ L, dh, est });
    }
    const key = { profit: r => -r.est.profit, ppd: r => -r.est.profit / r.est.days, rpm: r => -r.est.rpmLoaded, rpmt: r => -r.est.rpmTotal, rate: r => -r.L.rate, dh: r => r.dh, pu: r => r.L.pu[0], new: r => -r.L.pt }[f.sort];
    return out.sort((a, b) => key(a) - key(b));
  }, [f, S.t, Object.keys(S.loads).length, av]);
  const sel = S.ui.load && S.loads[S.ui.load];
  const open = id => act(s => { s.ui.load = id; s.watch[id] = true; });
  const dayLabel = i => fmtDate((today + i) * 1440 - 360 + 720).split(',').slice(0, 2).join(',');
  const days = [0, 1, 2, 3, 4].map(i => [String(i), (i === 0 ? 'Today · ' : i === 1 ? 'Tomorrow · ' : '') + dayLabel(i)]);
  const booked = Object.values(S.loads).filter(L => ['booked', 'enroute_pu', 'at_pu', 'enroute_del', 'at_del'].includes(L.st) || L.unassigned);
  return <div className={cx('page lb', sel && 'with-side')}>
    <div className="lb-main"><DSMentor rows={rows} tr={tr} open={open} />
      <div className="lb-top">
        <h1>{t('nav.loads')} <span className="sub">{rows.length} / {Object.values(S.loads).filter(l => l.st === 'posted').length} {t('loads')}</span></h1>
        <div className="row gap wrap">
          <Field label={t('chooseTruck')}><select value={truckId || ''} onChange={e => act(s => { s.ui.planTruck = e.target.value; const nt = s.trucks.find(x => x.id === e.target.value); if (nt) setF(x => ({ ...x, eq: nt.eq })); })}>{S.trucks.map(x => <option key={x.id} value={x.id}>Truck {x.unit} · {x.eq}{x.driverId ? '' : ' (no driver)'}</option>)}</select></Field>
          {av && <div className="avail sub">{t('availableAt')}: <b>{av.city || 'en route'}</b> · {fmtLocal(av.t, av.city || 'Chicago')}{av.hos ? '' : ''}</div>}
          <Btn kind="ghost" className="only-m" onClick={() => setShowF(x => !x)}>{t('filters')} {showF ? '▲' : '▼'}</Btn>
        </div>
      </div>
      <div className={cx('filters', showF && 'open')}>
        <Field label={t('origin')}><input value={f.o} onChange={e => u('o', e.target.value)} placeholder="City or ST" /></Field>
        <Field label={t('destination')}><input value={f.d} onChange={e => u('d', e.target.value)} placeholder="City or ST" /></Field>
        <Field label={t('state')}><select value={f.st} onChange={e => u('st', e.target.value)}><option value="">{t('all')}</option>{STATES.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label={t('equipment')}><select value={f.eq} onChange={e => u('eq', e.target.value)}><option value="">{t('all')}</option>{EQ_LIST.map(e => <option key={e}>{e}</option>)}</select></Field>
        <Field label={t('pickupDate')}><select value={f.day} onChange={e => u('day', e.target.value)}><option value="">{t('anyDay')}</option>{days.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label={t('deliveryDate')}><select value={f.dday} onChange={e => u('dday', e.target.value)}><option value="">{t('anyDay')}</option>{days.concat([5, 6].map(i => [String(i), dayLabel(i)])).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label={`${t('radius')}: ${f.radius ? f.radius + ' mi' : t('all')}`}><input type="range" min="0" max="1000" step="25" value={f.radius} onChange={e => u('radius', +e.target.value)} /></Field>
        <Field label={`${t('maxDh')}: ${f.maxDh ? f.maxDh + ' mi' : t('all')}`}><input type="range" min="0" max="1000" step="25" value={f.maxDh} onChange={e => u('maxDh', +e.target.value)} /></Field>
        <Field label={t('minRate')}><input type="number" inputMode="numeric" value={f.minRate} onChange={e => u('minRate', e.target.value)} placeholder="$" /></Field>
        <Field label={`${t('minRpm')}: ${f.minRpm ? '$' + f.minRpm.toFixed(2) : t('all')}`}><input type="range" min="0" max="4" step="0.05" value={f.minRpm} onChange={e => u('minRpm', +e.target.value)} /></Field>
        <Field label={`${t('maxWeight')}: ${f.maxWt ? f.maxWt.toLocaleString() + ' lb' : t('all')}`}><input type="range" min="0" max="48000" step="1000" value={f.maxWt} onChange={e => u('maxWt', +e.target.value)} /></Field>
        <Field label={`${t('minCredit')}: ${f.minCredit || t('all')}`}><input type="range" min="0" max="95" step="5" value={f.minCredit} onChange={e => u('minCredit', +e.target.value)} /></Field>
        <Field label={t('minProfit')}><input type="number" inputMode="numeric" value={f.minProfit} onChange={e => u('minProfit', e.target.value)} placeholder="$" /></Field>
        <Field label={t('sort')}><select value={f.sort} onChange={e => u('sort', e.target.value)}><option value="profit">{t('profit')}</option><option value="ppd">Profit per day</option><option value="rpmt">{t('rpmTotal')}</option><option value="rpm">{t('rpm')}</option><option value="rate">{t('rate')}</option><option value="dh">{t('deadhead')}</option><option value="pu">{t('pickup')}</option><option value="new">Newest</option></select></Field>
        <label className="chk"><input type="checkbox" checked={f.compat} onChange={e => u('compat', e.target.checked)} /> {t('compatibleOnly')}</label>
        <Btn kind="ghost" onClick={() => setF({ ...f0For(S), eq: tr?.eq || '' })}>{t('reset')}</Btn>
      </div>
      {booked.length > 0 && <div className="booked-strip">{booked.map(L => <button key={L.id} className={cx('chip', L.unassigned && 'crit')} onClick={() => open(L.id)}><span className="mono">{L.id}</span> {L.o}→{L.d} · {L.unassigned ? 'NEEDS TRUCK' : t('st.' + ({ booked: 'idle', enroute_pu: 'driving', at_pu: 'at_pu', enroute_del: 'driving', at_del: 'at_del' }[L.st] || 'idle'))}</button>)}</div>}
      {!rows.length ? <Empty>{t('noLoads')} {f.compat && 'Try turning off "compatible only" or widening the radius.'}</Empty> : <>
        <div className="tw lb-table"><table className="tbl"><thead><tr><th>Load</th><th>{t('pickup')}</th><th>{t('delivery')}</th><th className="hs">{t('equipment')}</th><th className="r hs">{t('weight')}</th><th className="r">Mi / <Term k="deadhead">DH</Term></th><th className="r">{t('rate')}</th><th className="r"><Term k="rpm">$/mi</Term></th><th className="r">{t('rpmTotal')}</th><th className="r">{t('profit')}</th><th>{t('broker')}</th></tr></thead><tbody>
          {rows.slice(0, limit).map(({ L, dh, est }) => { const B = BROKERS[L.br]; return <tr key={L.id} className={cx('click', sel?.id === L.id && 'sel')} onClick={() => open(L.id)}>
            <td><b className="mono">{L.id}</b>{S.t - L.pt < 60 && <Pill tone="amber">NEW</Pill>}{L.rateChange && <span className={L.rateChange === 'up' ? 'up' : 'down'}>{L.rateChange === 'up' ? '▲' : '▼'}</span>}<div className="sub">{Math.max(0, Math.round((S.t - L.pt) / 60))}h ago</div></td>
            <td><b>{L.o}, {CITIES[L.o][2]}</b><div className="sub">{fmtWindow(L.pu[0], L.pu[1], L.o)}</div></td>
            <td><b>{L.d}, {CITIES[L.d][2]}</b><div className="sub">{fmtWindow(L.del[0], L.del[1], L.d)}</div></td>
            <td className="hs">{L.eq}<div className="sub">{L.cm}</div></td><td className="r num hs">{(L.wt / 1000).toFixed(1)}k</td>
            <td className="r num">{L.mi} / {dh}<div className="sub">{L.mi + dh} total</div></td>
            <td className="r num"><b>{$(L.rate)}</b></td><td className="r num">${(L.rate / L.mi).toFixed(2)}</td>
            <td className="r num"><Pill tone={est.rpmTotal >= 2.2 ? 'good' : est.rpmTotal >= 1.8 ? 'n' : 'warn'}>${est.rpmTotal.toFixed(2)}</Pill></td>
            <td className={cx('r num', est.profit < 0 ? 'neg' : 'pos')}>{$(est.profit)}</td>
            <td>{B.name}<div className="sub"><Pill tone={B.credit >= 85 ? 'good' : B.credit >= 65 ? 'n' : 'crit'}>{B.credit}</Pill> net {B.days}</div></td></tr>; })}
        </tbody></table></div>
        <div className="lb-cards">{rows.slice(0, limit).map(({ L, dh, est }) => <button key={L.id} className="lcard" onClick={() => open(L.id)}>
          <div className="lc-top"><b>{L.o}, {CITIES[L.o][2]} → {L.d}, {CITIES[L.d][2]}</b>{S.t - L.pt < 60 && <Pill tone="amber">NEW</Pill>}</div>
          <div className="lc-rate"><b className="num">{$(L.rate)}</b><Pill tone="good">${(L.rate / L.mi).toFixed(2)}/mi</Pill><span className="sub num">${est.rpmTotal.toFixed(2)} all-in</span></div>
          <div className="sub">{L.mi} mi · DH {dh} mi · {L.eq} · {(L.wt / 1000).toFixed(1)}k lb · est. <span className={est.profit < 0 ? 'neg' : 'pos'}>{$(est.profit)}</span></div>
          <div className="sub">PU {fmtWindow(L.pu[0], L.pu[1], L.o)} · {BROKERS[L.br].name} ({BROKERS[L.br].credit})</div>
        </button>)}</div>
        {rows.length > limit && <div className="center"><Btn onClick={() => setLimit(l => l + 60)}>Show more ({rows.length - limit})</Btn></div>}
      </>}
    </div>
    {sel && <LoadDetail L={sel} defaultTruck={truckId} onClose={() => act(s => { s.ui.load = null; })} />}
  </div>;
}

export function LoadDetail({ L, defaultTruck, onClose }) {
  const S = getS(); const B = BROKERS[L.br];
  const [truckId, setTruckId] = useState(L.truckId || defaultTruck);
  const [counter, setCounter] = useState(''); const [risk, setRisk] = useState(false); const [msg, setMsg] = useState(null); const [confirmCancel, setCC] = useState(false);
  const tr = S.trucks.find(x => x.id === truckId);
  const chk = useMemo(() => tr && (L.st === 'posted' || L.unassigned) ? checkBooking(S, { ...L, st: 'posted' }, tr) : null, [L.id, truckId, L.rate, S.t - S.t % 15]);
  const est = chk?.est || estimate(S, L, L.dhActual ?? L.dhPlanned ?? 0);
  const n = L.neg, posted = L.st === 'posted', advanced = ['professional', 'hardcore', 'sandbox'].includes(S.cfg.mode);
  const sendCounter = () => { const v = Math.round(+counter); if (!v) return; const r = act(s => negotiate(s, L.id, v)); setMsg({ k: r.result, text: r.text }); setCounter(''); };
  const book = () => { const r = act(s => bookLoad(s, L.id, truckId, { acceptRisk: risk })); if (r.ok) { toast(r.msg, r.refused ? 'warn' : 'good'); setMsg({ k: r.refused ? 'reject' : 'accept', text: r.msg }); } else setMsg({ k: 'reject', text: r.msg }); };
  const chat = () => act(s => { const th = brokerThread(s, L.br, L.id); th.ref = { loadId: L.id }; s.ui.tab = 'messages'; s.ui.openThread = th.id; th.unread = 0; s.ui.draft = PHRASES[0].en.replace('{id}', L.id); });
  const copy = txt => { try { navigator.clipboard.writeText(txt).then(() => toast('Copied: ' + txt), () => toast(txt)); } catch { toast(txt); } };
  const verdict = !chk ? null : !chk.ok ? ['crit', t('planImpossible')] : chk.warns.some(w => /Tight/.test(w)) ? ['warn', t('planTight')] : ['good', t('planFeasible')];
  return <aside className="side" aria-label={t('loadDetails')}>
    <header className="side-h"><div><h2 className="mono">{L.id}</h2><div className="sub">{L.o}, {CITIES[L.o][2]} → {L.d}, {CITIES[L.d][2]}</div></div><button className="x" onClick={onClose} aria-label={t('close')}>✕</button></header>
    <div className="side-b">
      {!posted && !L.unassigned && <div className="banner">{L.st === 'gone' ? `Booked by ${L.goneBy}.` : `Status: ${L.st.replace('_', ' ')}${L.truckId ? ` · Truck ${S.trucks.find(x => x.id === L.truckId)?.unit}` : ''}`}</div>}
      {L.unassigned && <div className="banner crit">The driver refused this load. Reassign it, persuade the driver in Messages (offer a bonus), or cancel with the broker.</div>}
      <div className="rate-hero"><b className="num">{$(L.rate)}</b><Pill tone="good">${(L.rate / L.mi).toFixed(2)}/mi</Pill><Pill>${est.rpmTotal.toFixed(2)} all-in</Pill>{L.rate !== L.posted && <span className="sub">posted {$(L.posted)}</span>}</div>
      <dl className="kv">
        <dt>{t('pickup')}</dt><dd>{L.shipper.name}<br /><span className="sub">{L.shipper.addr}</span><br />{fmtWindow(L.pu[0], L.pu[1], L.o)} · PU# {L.puNo}</dd>
        <dt>{t('delivery')}</dt><dd>{L.receiver.name}<br /><span className="sub">{L.receiver.addr}</span><br />{fmtWindow(L.del[0], L.del[1], L.d)}</dd>
        <dt>{t('equipment')}</dt><dd>{L.eq}{L.temp != null ? ` · ${L.temp}°F` : ''}</dd><dt>{t('commodity')}</dt><dd>{L.cm} · {L.pieces} pcs</dd><dt>{t('weight')}</dt><dd className="num">{L.wt.toLocaleString()} lb</dd>
        <dt>Miles</dt><dd className="num">{L.mi} loaded + {est.dh} <Term k="deadhead">DH</Term> = {L.mi + est.dh}</dd>
        <dt>{t('requirements')}</dt><dd>{L.reqs.join(' · ')}</dd><dt>{t('posted')}</dt><dd>{Math.max(0, Math.round((S.t - L.pt) / 60))}h ago · Ref {L.ref}</dd>
      </dl>
      <h4>{t('opCost')} <span className="sub">(estimate)</span></h4>
      <div className="costs num"><span>Fuel {$(est.costs.fuel)}</span><span>Driver {$(est.costs.driver)}</span><span>Maint. {$(est.costs.maint)}</span><span>Fixed {$(est.costs.fixed)}</span><span>Tolls {$(est.costs.tolls)}</span><b className={est.profit < 0 ? 'neg' : 'pos'}>{t('profit')} {$(est.profit)}</b></div>
      <h4>{t('contactBroker')}</h4>
      <div className="contact"><div className="row gap wrap"><b>{B.name}</b><Pill tone={B.credit >= 85 ? 'good' : B.credit >= 65 ? 'n' : 'crit'}>credit {B.credit}</Pill></div><div>{B.contact}</div>
        <div className="row gap wrap"><span className="sel">{B.phone}</span><Btn kind="ghost sm" onClick={() => copy(B.phone)}>Copy</Btn><span className="sel">{brokerEmail(B)}</span><Btn kind="ghost sm" onClick={() => copy(brokerEmail(B))}>Copy</Btn></div>
        <div className="sub">{t('terms')}: net {B.days} · <Term k="quickpay">quick pay</Term> {B.quick}% · style: {B.style}</div>
        <Btn kind="sec" onClick={chat}>💬 {t('messageBroker')}</Btn></div>
      {(posted || L.unassigned) && <>
        <h4>{t('feasibility')}</h4>
        <Field label={t('chooseTruck')}><select value={truckId} onChange={e => setTruckId(e.target.value)}>{S.trucks.map(x => { const d = driverOf(S, x.driverId); return <option key={x.id} value={x.id}>Truck {x.unit} · {x.eq} · {d ? firstName(d.name) : 'no driver'}</option>; })}</select></Field>
        {chk && <div className={'feas ' + verdict[0]}><b>{verdict[1]}</b>
          <div className="sub">Truck free {chk.availCity || 'en route'} {chk.availT != null && fmtLocal(chk.availT, chk.availCity || L.o)} · {chk.dh} mi deadhead</div>
          {chk.ok && <div className="sub">ETA pickup {fmtLocal(chk.puEta, L.o)} ({hrs(chk.puSlack)} slack) · delivery {fmtLocal(chk.delEta, L.d)} ({hrs(chk.delSlack)} slack)</div>}
          <ul>{chk.blocks.map((b, i) => <li key={'b' + i} className="neg">{b}</li>)}{chk.warns.map((w, i) => <li key={'w' + i}>{w}</li>)}{chk.risks.map((w, i) => <li key={'r' + i} className="warnt">⚠ {w}</li>)}</ul>
          <div className="sub">Includes 2h loading/unloading and legal <Term k="hos">HOS</Term> breaks. Estimated route (offline highway graph).</div>
        </div>}
      </>}
      {posted && <>
        <h4>{t('negotiate')} <span className="sub">· {n.rounds} round{n.rounds === 1 ? '' : 's'}</span></h4>
        {n.hist.length > 0 && <ul className="neg-h">{n.hist.map((h, i) => <li key={i} className={h.by}>{h.by === 'you' ? 'You' : B.contact.split(' ')[0]}: {$(h.amt)}{h.result ? ` (${h.result})` : ''}</li>)}</ul>}
        {msg && <div className={'nmsg ' + msg.k}>{msg.text}</div>}
        {!n.ended && <div className="row gap"><input type="number" inputMode="numeric" aria-label={t('counterOffer')} placeholder={t('counterOffer')} value={counter} onChange={e => setCounter(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendCounter()} /><Btn onClick={sendCounter}>{t('sendCounter')}</Btn></div>}
        {n.lastOffer && <Btn kind="sec" onClick={() => { act(s => acceptCounter(s, L.id)); setMsg({ k: 'accept', text: `Accepted ${$(L.rate)}.` }); }}>{t('acceptCounter')} {$(n.lastOffer)}</Btn>}
        {chk?.risks.length > 0 && advanced && <label className="chk"><input type="checkbox" checked={risk} onChange={e => setRisk(e.target.checked)} /> {t('acceptRisk')}</label>}
        <div className="side-actions"><Btn kind="pri" disabled={!chk?.ok || (chk.risks.length && (!advanced || !risk))} onClick={book}>{tr?.cur || tr?.plan.length ? t('bookLater') : t('book')} · {$(L.rate)}</Btn></div>
        {chk && !chk.ok && <p className="sub">Booking is blocked because the schedule is impossible. The simulator never creates invalid bookings.</p>}
        {chk?.risks.length > 0 && !advanced && <p className="sub">In {S.cfg.mode} mode, commercially risky loads are blocked. Advanced modes allow them with confirmation.</p>}
      </>}
      {L.unassigned && <div className="side-actions"><Btn kind="pri" disabled={!chk?.ok} onClick={() => { const r = act(s => reassign(s, L.id, truckId)); toast(r.msg, r.ok ? 'good' : 'warn'); }}>{t('reassign')} → Truck {tr?.unit}</Btn></div>}
      {['booked', 'enroute_pu'].includes(L.st) || L.unassigned ? <div className="side-actions"><Btn kind="danger" onClick={() => setCC(true)}>{t('cancelLoad')}</Btn></div> : null}
      {confirmCancel && <Modal title={`${t('cancelLoad')} ${L.id}?`} onClose={() => setCC(false)} footer={<><Btn onClick={() => setCC(false)}>{t('back')}</Btn><Btn kind="danger" onClick={() => { const r = act(s => cancelBooked(s, L.id)); toast(r.msg || 'Cancelled', 'warn'); setCC(false); }}>{t('confirm')}</Btn></>}><p>Cancelling a booked load damages your relationship with {B.name}, lowers company reputation and is recorded as your decision. TONU does not apply when you cancel.</p></Modal>}
    </div>
  </aside>;
}
