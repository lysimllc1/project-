// Route planning on the offline interstate graph. Interface is provider-shaped so a real
// truck-routing API can replace `ROUTER.route()` later (same return shape).
import { CITIES, HIGHWAYS } from '../data/geo.js';
import { hav, rng } from './util.js';

export const ROAD_FACTOR = 1.07;
export const ll = c => [CITIES[c][0], CITIES[c][1]];

// Build adjacency graph once.
const G = {}; const EDGES = [];
for (const [name, chain, toll] of HIGHWAYS) {
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i], b = chain[i + 1];
    if (!CITIES[a] || !CITIES[b]) { console.warn('missing city', a, b); continue; }
    const mi = hav(ll(a), ll(b)) * ROAD_FACTOR;
    (G[a] = G[a] || []).push({ to: b, mi, hw: name, toll: toll || 0 });
    (G[b] = G[b] || []).push({ to: a, mi, hw: name, toll: toll || 0 });
    EDGES.push({ a, b, hw: name, mi, toll: toll || 0 });
  }
}
export { EDGES };

const cache = new Map();
function dijkstra(src, dst) {
  const key = src + '|' + dst; if (cache.has(key)) return cache.get(key);
  const dist = { [src]: 0 }, prev = {}, done = new Set(), q = [[0, src]];
  while (q.length) {
    q.sort((x, y) => x[0] - y[0]); const [d, u] = q.shift();
    if (done.has(u)) continue; done.add(u); if (u === dst) break;
    for (const e of G[u] || []) { const nd = d + e.mi; if (nd < (dist[e.to] ?? Infinity)) { dist[e.to] = nd; prev[e.to] = { from: u, e }; q.push([nd, e.to]); } }
  }
  if (dist[dst] == null) return null;
  const segs = []; let c = dst; while (c !== src) { segs.unshift({ ...prev[c].e, from: prev[c].from }); c = prev[c].from; }
  const res = { nodes: [src, ...segs.map(s => s.to)], segs, miles: dist[dst] };
  cache.set(key, res); return res;
}

export const nearestCity = pos => { let best = null, bd = 1e9; for (const c in CITIES) { if (!G[c]) continue; const d = hav(pos, ll(c)); if (d < bd) { bd = d; best = c; } } return { city: best, mi: bd }; };

// Route from a position or city to a city. Returns polyline with cumulative miles, highways used and tolls.
export function route(from, toCity) {
  const startPos = typeof from === 'string' ? ll(from) : from;
  const startCity = typeof from === 'string' ? from : nearestCity(from);
  const sc = typeof from === 'string' ? from : startCity.city;
  const lead = typeof from === 'string' ? 0 : startCity.mi * ROAD_FACTOR;
  const path = sc === toCity ? { nodes: [sc], segs: [], miles: 0 } : dijkstra(sc, toCity);
  if (!path) return null;
  const pts = [startPos, ...path.nodes.map(ll)];
  if (lead < 0.5) pts.shift();
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]) * ROAD_FACTOR);
  const miles = cum[cum.length - 1] || 0;
  const tolls = path.segs.reduce((s, e) => s + e.mi * e.toll, 0);
  const hws = [...new Set(path.segs.map(s => s.hw))];
  return { pts, cum, miles, tolls, hws, to: toCity, estimated: true };
}
export const roadMiles = (a, b) => { const r = route(a, b); return r ? Math.round(r.miles) : Math.round(hav(typeof a === 'string' ? ll(a) : a, ll(b)) * 1.2); };

export function posAlong(rt, mi) {
  if (!rt || !rt.pts.length) return null;
  if (mi <= 0) return rt.pts[0]; if (mi >= rt.miles) return rt.pts[rt.pts.length - 1];
  let i = 1; while (i < rt.cum.length && rt.cum[i] < mi) i++;
  const a = rt.pts[i - 1], b = rt.pts[i], f = (mi - rt.cum[i - 1]) / ((rt.cum[i] - rt.cum[i - 1]) || 1);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
// Polyline of the part of a route between two mileposts (for "completed" vs "remaining").
export function slice(rt, m0, m1) {
  const out = [posAlong(rt, m0)];
  for (let i = 0; i < rt.cum.length; i++) if (rt.cum[i] > m0 && rt.cum[i] < m1) out.push(rt.pts[i]);
  out.push(posAlong(rt, m1)); return out;
}

// Fictional points of interest placed along long highway segments.
const POI_NAMES = {
  stop: ['Prairie Star Travel Center', 'Crossroads Truck Plaza', 'Big Sky Travel Stop', 'Iron Horse Travel Center', 'Mile Marker Plaza', 'Blue Ridge Truck Stop', 'Red Mesa Travel Plaza', 'Great Lakes Truck Haven'],
  fuel: ['Highline Diesel', 'Junction Fuel', 'Twin Oaks Fuel Stop', 'Cardinal Diesel', 'Mesa Fuel & Go', 'Northern Pump'],
  repair: ['Lone Pine Truck Repair', 'Interstate Diesel Service', 'Badger Fleet Repair', 'Desert Rig Works', 'Keystone Tire & Brake', 'Riverbend Truck Service'],
  rest: ['Rest Area', 'Safety Rest Area', 'Truck Parking Area'],
};
export const POIS = (() => {
  const r = rng(77), out = []; const types = ['stop', 'fuel', 'repair', 'rest'];
  EDGES.forEach((e, i) => {
    const n = Math.floor(e.mi / 140);
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1), a = ll(e.a), b = ll(e.b), type = types[(i + k) % 4];
      const name = type === 'rest' ? `${e.hw} ${r.pick(POI_NAMES.rest)}` : r.pick(POI_NAMES[type]);
      out.push({ id: 'poi' + out.length, type, name, hw: e.hw, pos: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], phone: `(555) 01${String(10 + (out.length % 89)).padStart(2, '0')}` });
    }
  });
  return out;
})();
export const nearestPoi = (pos, type) => { let best = null, bd = 1e9; for (const p of POIS) { if (type && p.type !== type) continue; const d = hav(pos, p.pos); if (d < bd) { bd = d; best = p; } } return best ? { ...best, mi: Math.round(bd) } : null; };

export const ROUTER = { provider: 'offline-graph', route, roadMiles };
