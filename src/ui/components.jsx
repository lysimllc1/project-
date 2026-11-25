// Reusable UI components.
import { t, L } from '../i18n/index.js';
import { GLOSSARY } from '../data/glossary.js';
import { getS, act, emit } from './store.js';
import { money } from '../engine/util.js';
const { useState, useEffect, useRef } = React;

export const cx = (...a) => a.filter(Boolean).join(' ');
export const $ = n => money(n);
export const Pill = ({ tone = 'n', children, title }) => <span className={'pill ' + tone} title={title}>{children}</span>;
export const Btn = ({ kind = '', className = '', ...p }) => <button type="button" className={cx('btn', kind, className)} {...p} />;
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Card = ({ title, right, children, className = '', pad = true }) => <section className={cx('card', className)}>{(title || right) && <header className="card-h"><h3>{title}</h3>{right}</header>}<div className={pad ? 'card-b' : ''}>{children}</div></section>;

// Meter for 0-100 driver/company values. invert = higher is worse (fatigue, stress, risk).
export function Meter({ label, value, invert, compact }) {
  const v = Math.round(value ?? 0), bad = invert ? v >= 70 : v < 35, warn = invert ? v >= 45 : v < 55;
  const tone = bad ? 'crit' : warn ? 'warn' : 'good';
  return <div className={cx('meter', compact && 'compact')}><div className="meter-l"><span>{label}</span><b className="num">{v}</b></div><div className="meter-t" role="meter" aria-valuenow={v} aria-valuemin="0" aria-valuemax="100" aria-label={label}><i className={tone} style={{ width: Math.max(2, v) + '%' }} /></div></div>;
}
export function Stat({ label, value, sub, tone, onClick }) {
  return <div className={cx('stat', onClick && 'click')} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}><span className="stat-l">{label}</span><b className={cx('stat-v num', tone)}>{value}</b>{sub != null && <span className="stat-s">{sub}</span>}</div>;
}
export function Tabs({ tabs, value, onChange }) { return <div className="tabs" role="tablist">{tabs.map(([k, l, n]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}{n ? <span className="badge">{n}</span> : null}</button>)}</div>; }

// Clickable professional term with a plain-language explanation (disabled during exams).
export function Term({ k, children }) {
  const [open, setOpen] = useState(false); const S = getS(); const g = GLOSSARY[k];
  if (!g || (S?.exam && !S.exam.done)) return <>{children || g?.term}</>;
  return <span className="term-w"><button className="term" onClick={e => { e.stopPropagation(); setOpen(o => !o); }} aria-expanded={open}>{children || g.term}</button>{open && <span className="term-pop" role="tooltip" onClick={() => setOpen(false)}><b>{g.term}</b>{L(g)}{S?.cfg.lang !== 'en' && <em>{g.en}</em>}</span>}</span>;
}

export function Modal({ title, onClose, children, wide, footer }) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return <div className="ov" onMouseDown={e => e.target === e.currentTarget && onClose && onClose()}><div className={cx('modal', wide && 'wide')} role="dialog" aria-modal="true" aria-label={title}><header className="modal-h"><h2>{title}</h2>{onClose && <button className="x" onClick={onClose} aria-label={t('close')}>✕</button>}</header><div className="modal-b">{children}</div>{footer && <footer className="modal-f">{footer}</footer>}</div></div>;
}
export function Confirm({ title, body, onYes, onNo, yes }) { return <Modal title={title} onClose={onNo} footer={<><Btn onClick={onNo}>{t('cancel')}</Btn><Btn kind="pri" onClick={onYes}>{yes || t('confirm')}</Btn></>}><p>{body}</p></Modal>; }

export function Field({ label, children, hint }) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }
export const go = (tab, extra = {}) => act(S => { S.ui.tab = tab; if (tab === 'messages' && !Object.prototype.hasOwnProperty.call(extra, 'openThread')) S.ui.openThread = null; Object.assign(S.ui, extra); if (tab === 'messages' && S.ui.openThread && S.threads[S.ui.openThread]) S.threads[S.ui.openThread].unread = 0; try { history.replaceState(null, '', '#' + tab); } catch { } });

export const statusTone = st => ({ idle: 'n', driving: 'blue', at_pu: 'amber', at_del: 'amber', break: 'muted', rest: 'muted', no_driver: 'crit' }[st] || 'n');
export function TruckStatus({ tr }) {
  const S = getS(); const held = tr.hold && tr.hold.until > S.t;
  return held ? <Pill tone={/Breakdown|Out of service|Repair/i.test(tr.hold.reason) ? 'crit' : 'warn'} title={tr.hold.reason}>{t('st.hold')}: {tr.hold.reason.length > 26 ? tr.hold.reason.slice(0, 24) + '…' : tr.hold.reason}</Pill> : <Pill tone={statusTone(tr.status)}>{t('st.' + tr.status)}</Pill>;
}
