// Shared helpers: RNG, math, time formatting, ids.
export const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const round = (v, d = 0) => { const m = 10 ** d; return Math.round(v * m) / m; };
export const sum = (a, f = x => x) => a.reduce((s, x) => s + (f(x) || 0), 0);

// Deterministic RNG (mulberry32). The simulation keeps its seed in state so saves replay consistently.
export function rng(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.wpick = (arr, w) => { const tot = sum(arr, w); let x = r() * tot; for (const it of arr) { x -= w(it); if (x <= 0) return it; } return arr[arr.length - 1]; };
  r.state = () => a;
  return r;
}
// Global sim RNG bound to state.seed; re-created on load.
let R = rng(1);
export const setRng = seed => { R = rng(seed); };
export const rand = () => R();
export const ri = (a, b) => R.int(a, b);
export const pick = a => R.pick(a);
export const chance = p => R.chance(p);
export const wpick = (a, w) => R.wpick(a, w);
export const rngState = () => R.state();

export const hav = (a, b) => {
  const r = x => x * Math.PI / 180, q = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(q));
};
export const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

let _id = 1;
export const uid = (p = 'x') => p + (Date.now() % 1e7).toString(36) + (_id++).toString(36);

export const money = (n, cents = false) => {
  if (n == null || isNaN(n)) return '–';
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  return (n < 0 ? '−$' : '$') + s;
};
export const z2 = n => String(n).padStart(2, '0');
export const deepClone = o => JSON.parse(JSON.stringify(o));
