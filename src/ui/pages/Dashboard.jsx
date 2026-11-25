import { t } from '../../i18n/index.js';
import { getS } from '../store.js';
import { Card, Stat, Meter, Pill, go, $, TruckStatus, Term, Btn } from '../components.jsx';
import { metrics, fleetCounts, upcoming } from '../metrics.js';
import { fmtClock, fmtLocal, fmtCT } from '../../engine/time.js';
import { unreadTotal, driverOf, firstName } from '../../engine/core.js';
import { terminationRisk, position } from '../../engine/career.js';
import { hosLeft } from '../../engine/hos.js';
import { Tutorial } from './Academy.jsx';
import { DSRealMap } from '../v341/atlas.js';
import { DSBoundary } from '../v341/boundary.js';

export function Dashboard() {
  const S = getS(), m = metrics(S), c = fleetCounts(S), risk = terminationRisk(S);
  const urgent = S.notifs.filter(n => ['urgent', 'critical'].includes(n.pri) && !n.read).slice(0, 6);
  const up = upcoming(S);
  return <div className="page dash"><DSBoundary><DSRealMap compact /></DSBoundary>
    {S.cfg.mode === 'academy' && <Tutorial />}
    <div className="dash-head">
      <div><div className="eyebrow">{t('simTime')}</div><div className="big-clock num">{fmtClock(S.t)} CT</div></div>
      <div><div className="eyebrow">{t('company')}</div><b>{S.company.name}</b></div>
      <div><div className="eyebrow">{t('position')}</div><b>{position(S).name}</b></div>
      <div><div className="eyebrow">{t('marketCond')}</div><Pill tone={S.market.cond === 'tight' ? 'good' : S.market.cond === 'soft' ? 'warn' : 'n'}>{t(S.market.cond)}</Pill></div>
      <div><div className="eyebrow">{t('balance')}</div><b className="num">{$(S.company.balance)}</b></div>
    </div>
    <div className="stats s6">
      <Stat label={t('activeTrucks')} value={c.active} sub={`${S.trucks.length} total`} onClick={() => go('trucks')} />
      <Stat label={t('availableTrucks')} value={c.available} tone={c.available ? 'warn' : ''} sub={c.available ? 'need loads' : ''} onClick={() => go('loads')} />
      <Stat label={t('inTransit')} value={c.transit} />
      <Stat label={t('atPickup')} value={c.pu} />
      <Stat label={t('atDelivery')} value={c.del} />
      <Stat label={t('problems')} value={c.problems} tone={c.problems ? 'crit' : ''} onClick={() => go('events')} />
    </div>
    <div className="stats s6">
      <Stat label={t('grossRevenue')} value={$(m.gross)} sub={`${t('collected')}: ${$(m.collected)}`} onClick={() => go('finances')} />
      <Stat label={t('netProfit')} value={$(m.net)} tone={m.net < 0 ? 'crit' : 'good'} />
      <Stat label={t('expenses')} value={$(m.expenses)} />
      <Stat label={t('avgRpm')} value={m.rpm ? '$' + m.rpm.toFixed(2) : '–'} sub="all-in" />
      <Stat label={t('loadedMiles')} value={Math.round(m.loaded).toLocaleString()} />
      <Stat label={<Term k="deadhead">{t('deadheadMiles')}</Term>} value={Math.round(m.dh).toLocaleString()} sub={m.loaded + m.dh ? Math.round(m.dh / (m.loaded + m.dh) * 100) + '%' : ''} />
    </div>
    <div className="dash-grid">
      <Card title={t('fleet')} right={<Btn kind="ghost sm" onClick={() => go('map')}>{t('nav.map')} →</Btn>} pad={false}>
        <div className="tw"><table className="tbl"><thead><tr><th>Unit</th><th>{t('driver')}</th><th>{t('status')}</th><th>{t('currentLoad')}</th><th><Term k="hos">HOS</Term></th></tr></thead><tbody>
          {S.trucks.map(tr => { const d = driverOf(S, tr.driverId), L = tr.cur && S.loads[tr.cur], h = d ? hosLeft(d.hos, S.t) : null; return <tr key={tr.id} className="click" onClick={() => go('trucks', { truck: tr.id })}>
            <td><b className="mono">{tr.unit}</b><div className="sub">{tr.eq}</div></td><td>{d ? firstName(d.name) : '—'}</td><td><TruckStatus tr={tr} /></td>
            <td>{L ? <><span className="mono">{L.id}</span><div className="sub">{L.o} → {L.d}</div></> : tr.plan.length ? <span className="sub">next: {tr.plan[0]}</span> : <span className="sub">—</span>}</td>
            <td className="num">{h ? `${h.drive.toFixed(1)}h / ${h.window.toFixed(1)}h` : '—'}</td></tr>; })}
        </tbody></table></div>
      </Card>
      <Card title={t('upcoming')}>
        {up.length ? <ul className="list">{up.map((u, i) => <li key={i} className="click" onClick={() => go('loads', { load: u.L.id })}><Pill tone={u.kind === 'pickup' ? 'blue' : 'amber'}>{t(u.kind)}</Pill> <b className="mono">{u.L.id}</b> · {u.kind === 'pickup' ? u.L.o : u.L.d}<div className="sub">{fmtLocal(u.t, u.kind === 'pickup' ? u.L.o : u.L.d)} · Truck {u.tr.unit}</div></li>)}</ul> : <p className="muted">No booked appointments. Book a load to see pickups and deliveries here.</p>}
      </Card>
      <Card title={t('urgent')} right={<Pill tone={unreadTotal(S) ? 'blue' : 'n'}>{t('unreadMessages')}: {unreadTotal(S)}</Pill>}>
        {urgent.length ? <ul className="list">{urgent.map(n => <li key={n.id} className={'click pri-' + n.pri} onClick={() => n.link && go(n.link.tab === 'events' ? 'events' : n.link.tab, n.link.id ? (n.link.tab === 'messages' ? { openThread: n.link.id } : n.link.tab === 'loads' ? { load: n.link.id } : {}) : {})}><b>{n.text}</b><div className="sub">{fmtCT(n.t)}</div></li>)}</ul> : <p className="muted">No urgent notifications.</p>}
      </Card>
      <Card title={t('people') === 'people' ? 'People & reputation' : t('people')}>
        <Meter label={t('driverSatisfaction')} value={m.driverSat} />
        <Meter label={t('companyReputation')} value={S.company.rep} />
        <Meter label={t('managerSatisfaction')} value={S.mgr.trust} />
        <Meter label={t('terminationRisk')} value={risk} invert />
        <div className="row gap sub" style={{ marginTop: 8 }}><span>{t('completed')}: <b className="num">{m.completed}</b></span><span>{t('lateDeliveries')}: <b className="num">{m.late}</b></span><span>{t('warnings')}: <b className="num">{S.mgr.warnings}</b></span></div>
      </Card>
      <Card title={t('activity')} className="span2">
        <ul className="log">{S.log.slice(0, 40).map((l, i) => <li key={i} className={'k-' + l.kind}><span className="mono">{fmtCT(l.t)}</span>{l.text}</li>)}</ul>
      </Card>
    </div>
  </div>;
}
