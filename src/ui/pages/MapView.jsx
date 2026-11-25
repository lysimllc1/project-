import { t } from '../../i18n/index.js';
import { getS, act } from '../store.js';
import { Card, Pill, Btn, Field, go, $, cx, TruckStatus } from '../components.jsx';
import { CITIES, OUTLINE, LAKES, BORDERS, HIGHWAYS, HUBS, project, MAP_W, MAP_H } from '../../data/geo.js';
import { route, slice, POIS, ll } from '../../engine/route.js';
import { planTrip, newHos } from '../../engine/hos.js';
import { trafficZones } from '../../engine/sim.js';
import { driverOf, firstName } from '../../engine/core.js';
import { fmtLocal, hrs } from '../../engine/time.js';
import { hav } from '../../engine/util.js';
import { DSHotMap, DSZoneGuide } from '../v341/atlas.js';
const { useState, useMemo, useRef } = React;

const P = pts => pts.map(p => project(p).map(v => v.toFixed(1)).join(',')).join(' ');
export const STATIC = (() => ({
  outline: P(OUTLINE), lakes: LAKES.map(P), borders: BORDERS.map(P),
  hw: HIGHWAYS.map(([n, ch, toll]) => ({ n, toll: !!toll, pts: P(ch.filter(c => CITIES[c]).map(ll)), mid: project(ll(ch[Math.floor(ch.length / 2)])) })),
  cities: Object.entries(CITIES).map(([n, c]) => ({ n, xy: project([c[0], c[1]]), hub: HUBS[n] || 0 })),
  pois: POIS.map(p => ({ ...p, xy: project(p.pos) })),
}))();
const pxPerMile = (() => { const a = project([39, -95]), b = project([39, -94]); return Math.hypot(a[0] - b[0], a[1] - b[1]) / hav([39, -95], [39, -94]); })();
const POI_ICON = { stop: '⛽', fuel: 'F', repair: '🔧', rest: 'P' };

export function MapView() {
  const S = getS();
  const [vb, setVb] = useState({ x: 0, y: 0, w: MAP_W, h: MAP_H });
  const [layers, setLayers] = useState({ borders: true, hw: true, cities: true, pois: false, traffic: true, weather: true, routes: true });
  const [tab, setTab] = useState('truck'); const [hot, setHot] = useState(false); const [zone, setZone] = useState('WI'); const [plan, setPlan] = useState({ from: 'truck', stops: ['Indianapolis'] });
  const svg = useRef(null), drag = useRef(null), pts = useRef(new Map());
  const selId = S.ui.mapTruck || S.trucks[0]?.id; const tr = S.trucks.find(x => x.id === selId);
  const zoom = MAP_W / vb.w;
  const toSvg = (cx, cy) => { const r = svg.current.getBoundingClientRect(); return [vb.x + (cx - r.left) / r.width * vb.w, vb.y + (cy - r.top) / r.height * vb.h]; };
  const zoomAt = (f, cx, cy) => setVb(v => { const w = Math.min(MAP_W, Math.max(80, v.w / f)), h = w * MAP_H / MAP_W; const [px, py] = cx != null ? toSvg(cx, cy) : [v.x + v.w / 2, v.y + v.h / 2]; const fx = (px - v.x) / v.w, fy = (py - v.y) / v.h; return { x: px - fx * w, y: py - fy * h, w, h }; });
  const onWheel = e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY); };
  const onDown = e => { svg.current.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, [e.clientX, e.clientY]); drag.current = { x: e.clientX, y: e.clientY, vb, d: null }; };
  const onMove = e => {
    if (!pts.current.has(e.pointerId)) return; pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.current.d) zoomAt(d / drag.current.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); drag.current.d = d; return; }
    const r = svg.current.getBoundingClientRect(), d0 = drag.current; setVb({ ...d0.vb, x: d0.vb.x - (e.clientX - d0.x) / r.width * d0.vb.w, y: d0.vb.y - (e.clientY - d0.y) / r.height * d0.vb.h });
  };
  const onUp = e => { pts.current.delete(e.pointerId); if (pts.current.size < 2 && drag.current) drag.current.d = null; };
  React.useEffect(() => { const el = svg.current; el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); });

  // Routes for the selected truck: completed (history + current progress), remaining, and future booked legs
  const routes = useMemo(() => {
    if (!tr) return null; const out = { done: tr.trail.map(x => x.pts), cur: null, rem: null, future: [], marks: [] };
    if (tr.route) { out.cur = slice(tr.route, 0, tr.prog); out.rem = slice(tr.route, tr.prog, tr.route.miles); }
    let from = tr.route ? tr.route.to : tr.city || tr.pos; const L = tr.cur && S.loads[tr.cur];
    if (L) { out.marks.push(['P', L.o], ['D', L.d]); if (tr.leg === 'pu') { const r2 = route(L.o, L.d); if (r2) out.future.push(r2.pts); } from = L.d; }
    for (const id of tr.plan) { const Q = S.loads[id]; if (!Q) continue; const a = route(from, Q.o), b = route(Q.o, Q.d); if (a) out.future.push(a.pts); if (b) out.future.push(b.pts); out.marks.push(['P', Q.o], ['D', Q.d]); from = Q.d; }
    return out;
  }, [selId, tr?.prog, tr?.plan.length, tr?.cur, Math.floor(S.t / 30)]);

  const planRes = useMemo(() => {
    if (tab !== 'plan') return null; const d = tr && driverOf(S, tr.driverId);
    let start = plan.from === 'truck' ? (tr ? (tr.city || tr.pos) : 'Chicago') : plan.from; const legs = []; const polys = []; let miles = 0, tolls = 0, hws = new Set();
    for (const s of plan.stops) { if (!s) continue; const r = route(start, s); if (!r) continue; legs.push({ miles: r.miles, label: s, svc: 1 }); polys.push(r.pts); miles += r.miles; tolls += r.tolls; r.hws.forEach(h => hws.add(h)); start = s; }
    const p = planTrip(d ? d.hos : newHos(), S.t, legs, 52);
    const c = S.cfg.costs; const gal = miles / c.mpg;
    return { polys, miles, tolls, hws: [...hws], p, gal, fuel: gal * c.fuel, legs };
  }, [tab, plan, selId, Math.floor(S.t / 60)]);

  const lb = (x, y, s) => <text x={x} y={y} className="mlabel" style={{ fontSize: s / zoom }}>{''}</text>;
  const r = 1 / Math.sqrt(zoom);
  return <div className="page mappage">
    <div className="map-wrap">
      <div className="map-tools"><Btn kind="ghost sm" onClick={() => zoomAt(1.4)} aria-label="Zoom in">＋</Btn><Btn kind="ghost sm" onClick={() => zoomAt(0.7)} aria-label="Zoom out">－</Btn><Btn kind="ghost sm" onClick={() => setVb({ x: 0, y: 0, w: MAP_W, h: MAP_H })}>{t('reset')}</Btn><button onClick={() => setHot(v => !v)} className={hot ? 'on' : ''}>Hot zones</button>
        {Object.keys(layers).map(k => <label key={k} className="chk sm"><input type="checkbox" checked={layers[k]} onChange={e => setLayers(l => ({ ...l, [k]: e.target.checked }))} />{{ borders: 'States', hw: 'Highways', cities: 'Cities', pois: 'Stops & shops', traffic: 'Traffic', weather: 'Weather', routes: 'Routes' }[k]}</label>)}</div>
      <svg ref={svg} className="map" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} role="img" aria-label="Map of the United States with trucks and routes">
        <rect x="-500" y="-500" width="2000" height="1600" className="sea" />
        <polygon points={STATIC.outline} className="land" />
        {STATIC.lakes.map((l, i) => <polygon key={i} points={l} className="lake" />)}
        {layers.borders && STATIC.borders.map((b, i) => <polyline key={i} points={b} className="border" style={{ strokeWidth: 0.7 * r }} />)}
        {layers.hw && STATIC.hw.map((h, i) => <polyline key={i} points={h.pts} className={cx('hw', h.toll && 'toll')} style={{ strokeWidth: 1.4 * r }} />)}
        {layers.hw && zoom > 1.8 && STATIC.hw.map((h, i) => <text key={'s' + i} x={h.mid[0]} y={h.mid[1]} className="shield" style={{ fontSize: 9 / zoom }}>{h.n.split(' ')[0]}</text>)}
        {hot && <DSHotMap onPick={setZone} zoom={zoom} />}
        {layers.traffic && trafficZones(S).map(c => { const xy = project(ll(c)); return <circle key={c} cx={xy[0]} cy={xy[1]} r={25 * pxPerMile} className="traffic" />; })}
        {layers.weather && S.weather.map(w => { const xy = project(w.pos); return <g key={w.id}><circle cx={xy[0]} cy={xy[1]} r={w.r * pxPerMile} className={'wx wx-' + w.kind} /><text x={xy[0]} y={xy[1]} className="wxl" style={{ fontSize: 10 / Math.sqrt(zoom) }}>{w.kind}</text></g>; })}
        {layers.cities && STATIC.cities.map(c => (c.hub >= 6 || zoom > 1.6 || (zoom > 1.2 && c.hub >= 3)) && <g key={c.n}><circle cx={c.xy[0]} cy={c.xy[1]} r={2.2 * r} className="city" /><text x={c.xy[0] + 4 * r} y={c.xy[1] + 3 * r} className="clabel" style={{ fontSize: 9 / Math.sqrt(zoom) }}>{c.n}</text></g>)}
        {layers.pois && zoom > 1.5 && STATIC.pois.map(p => <text key={p.id} x={p.xy[0]} y={p.xy[1]} className={'poi poi-' + p.type} style={{ fontSize: 8 / Math.sqrt(zoom) }}><title>{p.name} ({p.type}) · {p.hw} · {p.phone}</title>{POI_ICON[p.type]}</text>)}
        {layers.routes && routes && <g>
          {routes.done.map((pl, i) => <polyline key={'d' + i} points={P(pl)} className="r-done" style={{ strokeWidth: 2 * r }} />)}
          {routes.future.map((pl, i) => <polyline key={'f' + i} points={P(pl)} className="r-future" style={{ strokeWidth: 2 * r }} />)}
          {routes.cur && <polyline points={P(routes.cur)} className="r-done cur" style={{ strokeWidth: 2.4 * r }} />}
          {routes.rem && <polyline points={P(routes.rem)} className="r-rem" style={{ strokeWidth: 2.6 * r }} />}
          {routes.marks.map(([k, c], i) => { const xy = project(ll(c)); return <g key={'m' + i}><circle cx={xy[0]} cy={xy[1]} r={6 * r} className={'mk mk-' + k} /><text x={xy[0]} y={xy[1] + 2.5 * r} className="mkt" style={{ fontSize: 7 * r }}>{k}</text></g>; })}
        </g>}
        {planRes && planRes.polys.map((pl, i) => <polyline key={'pl' + i} points={P(pl)} className="r-plan" style={{ strokeWidth: 2.6 * r }} />)}
        {S.trucks.map(x => { const xy = project(x.pos), on = x.id === selId; return <g key={x.id} className={cx('truck', on && 'on', 'ts-' + x.status)} onPointerDown={e => e.stopPropagation()} onClick={() => act(s => { s.ui.mapTruck = x.id; })} style={{ cursor: 'pointer' }}><circle cx={xy[0]} cy={xy[1]} r={(on ? 9 : 7) * r} /><text x={xy[0]} y={xy[1] + 3 * r} style={{ fontSize: 7 * r }}>{x.unit.slice(-2)}</text></g>; })}
      </svg>
      <div className="map-legend sub"><span><i className="lg r-rem" />Planned route</span><span><i className="lg r-future" />Booked next</span><span><i className="lg r-done" />Completed</span><span><i className="lg toll" />Toll road</span><span>Routes are estimated on an offline highway graph (simplified map; not for real navigation).</span></div>
    </div>
    <aside className="map-side">{hot && <DSZoneGuide selected={zone} onPick={setZone} />}
      <div className="tabs"><button className={tab === 'truck' ? 'on' : ''} onClick={() => setTab('truck')}>Truck</button><button className={tab === 'plan' ? 'on' : ''} onClick={() => setTab('plan')}>Route planner</button></div>
      {tab === 'truck' && tr && <TruckPanel tr={tr} />}
      {tab === 'plan' && <div className="planner">
        <Field label="Start"><select value={plan.from} onChange={e => setPlan(p => ({ ...p, from: e.target.value }))}><option value="truck">Truck {tr?.unit} current position</option>{Object.keys(CITIES).sort().map(c => <option key={c}>{c}</option>)}</select></Field>
        {plan.stops.map((s, i) => <div key={i} className="row gap"><Field label={`Stop ${i + 1}`}><select value={s} onChange={e => setPlan(p => ({ ...p, stops: p.stops.map((x, j) => j === i ? e.target.value : x) }))}>{Object.keys(CITIES).sort().map(c => <option key={c}>{c}</option>)}</select></Field><Btn kind="ghost sm" onClick={() => setPlan(p => ({ ...p, stops: p.stops.filter((_, j) => j !== i) }))} aria-label="Remove stop">✕</Btn></div>)}
        <Btn kind="ghost sm" onClick={() => setPlan(p => ({ ...p, stops: [...p.stops, 'Columbus'] }))}>+ Add stop</Btn>
        {planRes && <div className="plan-res">
          <div className="kv2"><span>Distance</span><b className="num">{Math.round(planRes.miles).toLocaleString()} mi (est.)</b><span>Driving time</span><b className="num">{hrs(planRes.miles / 52 * 60)}</b><span>Arrival (HOS-legal)</span><b>{planRes.legs.length ? fmtLocal(planRes.p.legs[planRes.p.legs.length - 1].arrive, planRes.legs[planRes.legs.length - 1].label) : '—'}</b>
            <span>Required rest stops</span><b className="num">{planRes.p.rests} × 10h, {planRes.p.breaks} × 30 min</b><span>Fuel</span><b className="num">{Math.round(planRes.gal)} gal · {$(planRes.fuel)}</b><span>Tolls</span><b className="num">{$(planRes.tolls)}</b><span>Highways</span><b>{planRes.hws.join(', ') || '—'}</b></div>
          <ol className="sub">{planRes.p.legs.map((l, i) => <li key={i}>{l.label}: arrive {fmtLocal(l.arrive, planRes.legs[i].label)}</li>)}</ol>
          <p className="sub">Estimates use 52 mph average, {S.cfg.costs.mpg} MPG and ${S.cfg.costs.fuel}/gal diesel (editable in Settings). Prepared for a future truck-routing API.</p>
        </div>}
      </div>}
    </aside>
  </div>;
}
function TruckPanel({ tr }) {
  const S = getS(), d = driverOf(S, tr.driverId), L = tr.cur && S.loads[tr.cur];
  const eta = tr.route ? S.t + (tr.route.miles - tr.prog) / 52 * 60 : null;
  return <div className="tpanel"><div className="row between"><h3 className="mono">Truck {tr.unit}</h3><TruckStatus tr={tr} /></div>
    <div className="kv2"><span>{t('driver')}</span><b>{d ? d.name : '—'}</b><span>{t('equipment')}</span><b>{tr.eq}</b>
      {L && <><span>Load</span><b className="mono">{L.id}</b><span>Lane</span><b>{L.o} → {L.d}</b></>}
      {tr.route && <><span>To</span><b>{tr.route.to} · {Math.round(tr.route.miles - tr.prog)} mi</b><span>ETA (no stops)</span><b>{fmtLocal(eta, tr.route.to)}</b><span>Via</span><b>{tr.route.hws.join(', ')}</b></>}
    </div>
    <div className="row gap wrap"><Btn kind="sec sm" onClick={() => go('trucks', { truck: tr.id })}>{t('nav.trucks')}</Btn>{d && <Btn kind="ghost sm" onClick={() => go('messages', { openThread: 'drv:' + d.id })}>💬 {firstName(d.name)}</Btn>}{L && <Btn kind="ghost sm" onClick={() => go('loads', { load: L.id })}>Load</Btn>}</div>
    <h4>All trucks</h4><ul className="list">{S.trucks.map(x => <li key={x.id} className={cx('click', x.id === tr.id && 'sel')} onClick={() => act(s => { s.ui.mapTruck = x.id; })}><b className="mono">{x.unit}</b> <TruckStatus tr={x} /></li>)}</ul></div>;
}
