// Simulation clock. `t` = minutes since the career's start (Central Time based).
import { CITIES } from '../data/geo.js';
import { z2 } from './util.js';

let EPOCH = Date.UTC(2026, 10, 30, 12, 0); // Mon Nov 30 2026 06:00 CT (stored as UTC instant of CT+6h)
export const setEpoch = iso => { EPOCH = Date.parse(iso); };
export const getEpoch = () => new Date(EPOCH).toISOString();
// Next Monday 06:00 CT after the given date.
export function epochFor(date = new Date(), month) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), month != null ? month : date.getUTCMonth(), month != null ? 1 : date.getUTCDate()));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return new Date(d.getTime() + 12 * 3600e3).toISOString(); // 06:00 CST == 12:00 UTC (CDT shift ignored for simplicity of epoch)
}
const ctDate = t => new Date(EPOCH + t * 60e3 - 6 * 3600e3); // Date whose UTC fields read as CT wall clock

// US DST: 2nd Sunday of March to 1st Sunday of November.
export function isDST(t) {
  const d = ctDate(t), y = d.getUTCFullYear();
  const nth = (m, k) => { const x = new Date(Date.UTC(y, m, 1)); let c = 0; while (true) { if (x.getUTCDay() === 0 && ++c === k) return x; x.setUTCDate(x.getUTCDate() + 1); } };
  return d >= nth(2, 2) && d < nth(10, 1);
}
// Offset of a zone relative to Central, in hours.
export const tzOff = (tz, t) => ({ E: 1, C: 0, M: -1, P: -2, A: isDST(t) ? -2 : -1 }[tz] ?? 0);
export const tzName = (tz, t) => { const d = isDST(t); return { E: d ? 'EDT' : 'EST', C: d ? 'CDT' : 'CST', M: d ? 'MDT' : 'MST', P: d ? 'PDT' : 'PST', A: 'MST' }[tz]; };
export const cityTz = c => (CITIES[c] || [])[3] || 'C';

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayIndex = t => Math.floor((t + 360) / 1440); // day 0 = first day (starts 00:00 CT; clock starts 06:00)
export const simDay = t => dayIndex(t) + 1;
export const minuteOfDay = t => ((t + 360) % 1440 + 1440) % 1440;
export const weekday = t => ctDate(t).getUTCDay();
export const month = t => ctDate(t).getUTCMonth();
export const fmtClock = t => { const d = ctDate(t); return `${DAYS[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${d.getUTCDate()} · ${z2(d.getUTCHours())}:${z2(d.getUTCMinutes())}`; };
export const fmtCT = t => { const d = ctDate(t); return `${DAYS[d.getUTCDay()]} ${z2(d.getUTCHours())}:${z2(d.getUTCMinutes())}`; };
export const fmtDate = t => { const d = ctDate(t); return `${DAYS[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
// Local wall-clock time at a city, with zone abbreviation.
export const fmtLocal = (t, city) => { const tz = cityTz(city), d = ctDate(t + tzOff(tz, t) * 60); return `${DAYS[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${d.getUTCDate()} ${z2(d.getUTCHours())}:${z2(d.getUTCMinutes())} ${tzName(tz, t)}`; };
export const fmtLocalShort = (t, city) => { const tz = cityTz(city), d = ctDate(t + tzOff(tz, t) * 60); return `${DAYS[d.getUTCDay()]} ${z2(d.getUTCHours())}:${z2(d.getUTCMinutes())} ${tzName(tz, t).slice(0, 1)}T`; };
export const fmtWindow = (a, b, city) => { const s = fmtLocalShort(a, city), e = fmtLocalShort(b, city); return s.slice(0, 3) === e.slice(0, 3) ? `${s.slice(0, 9)}–${e.slice(4)}` : `${s} – ${e}`; };
// Convert a local time (day index from start, minutes after local midnight) at a city to sim t.
export const localToT = (dayIdx, localMin, city) => { const base = dayIdx * 1440 - 360 + localMin; return base - tzOff(cityTz(city), base) * 60; };
export const localMinute = (t, city) => minuteOfDay(t + tzOff(cityTz(city), t) * 60);
export const hrs = m => { const h = Math.floor(Math.abs(m) / 60), mm = Math.round(Math.abs(m) % 60); return (m < 0 ? '−' : '') + (h ? `${h}h ` : '') + `${z2(mm)}m`; };
