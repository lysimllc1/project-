// Hours of Service engine for US property-carrying CMV drivers (49 CFR 395.3).
// Rules are data so they can be reviewed and updated against current FMCSA regulations.
import { clamp } from './util.js';
import { dayIndex } from './time.js';

export const HOS_RULES = {
  source: '49 CFR §395.3 property-carrying (verify against current FMCSA rules before commercial use)',
  maxDrive: 11,        // hours driving after 10 consecutive hours off duty
  window: 14,          // consecutive hours on-duty window after 10 hours off
  breakAfter: 8,       // 30-minute interruption required after 8 cumulative hours of driving
  breakLen: 0.5,       // satisfied by any non-driving status (off duty, sleeper, on-duty not driving)
  reset: 10,           // consecutive off-duty / sleeper hours that reset the 11 and 14 limits
  cycleHours: 70, cycleDays: 8,  // 70 hours on duty in 8 consecutive days
  restart: 34,         // optional 34-hour restart resets the cycle
  // Exceptions NOT modeled (kept off so the simulator never applies them incorrectly):
  sleeperSplit: false, adverseConditions: false, shortHaul: false, personalConveyance: false,
};

export const newHos = () => ({ st: 'OFF', drv: 0, win: 0, winOn: false, sinceBreak: 0, nonDrive: 10, offRun: 10, cyc: {}, viol: [], log: [] });

export const cycleUsed = (h, t) => { const d = dayIndex(t); let s = 0; for (let i = 0; i < HOS_RULES.cycleDays; i++) s += h.cyc[d - i] || 0; return s; };
export const hosLeft = (h, t) => ({
  drive: clamp(HOS_RULES.maxDrive - h.drv, 0, 11),
  window: h.winOn ? clamp(HOS_RULES.window - h.win, 0, 14) : 14,
  breakIn: clamp(HOS_RULES.breakAfter - h.sinceBreak, 0, 8),
  cycle: clamp(HOS_RULES.cycleHours - cycleUsed(h, t), 0, 70),
});
export const canDrive = (h, t) => { const l = hosLeft(h, t); return l.drive > 0.01 && l.window > 0.01 && l.breakIn > 0.01 && l.cycle > 0.01; };

// Advance a driver's HOS state by dt hours in status st ('D','ON','OFF','SB').
export function hosTick(h, st, dt, t) {
  if (st !== h.st) { h.log.push({ t, st }); if (h.log.length > 80) h.log.splice(0, h.log.length - 80); h.st = st; }
  const d = dayIndex(t);
  if (st === 'D' || st === 'ON') {
    if (!h.winOn) { h.winOn = true; h.win = 0; }
    h.cyc[d] = (h.cyc[d] || 0) + dt;
    h.win += dt; h.offRun = 0;
    if (st === 'D') { h.drv += dt; h.sinceBreak += dt; h.nonDrive = 0; }
    else { h.nonDrive += dt; if (h.nonDrive >= HOS_RULES.breakLen) h.sinceBreak = 0; }
    // Record violations (only possible when a driver is ordered to keep driving past limits).
    if (st === 'D') {
      const l = { drive: HOS_RULES.maxDrive - h.drv, window: HOS_RULES.window - h.win, breakIn: HOS_RULES.breakAfter - h.sinceBreak, cycle: HOS_RULES.cycleHours - cycleUsed(h, t) };
      if (l.drive <= -0.05 || l.window <= -0.05 || l.breakIn <= -0.05 || l.cycle <= -0.05) {
        const kind = l.drive <= 0 ? '11-hour driving limit' : l.window <= 0 ? '14-hour window' : l.breakIn <= 0 ? '30-minute break' : '70-hour/8-day limit';
        if (!h.viol.length || t - h.viol[h.viol.length - 1].t > 60) h.viol.push({ t, kind });
      }
    }
  } else {
    h.offRun += dt; h.nonDrive += dt;
    if (h.winOn) h.win += dt;
    if (h.nonDrive >= HOS_RULES.breakLen) h.sinceBreak = 0;
    if (h.offRun >= HOS_RULES.reset) { h.drv = 0; h.win = 0; h.winOn = false; h.sinceBreak = 0; }
    if (h.offRun >= HOS_RULES.restart) { h.cyc = {}; }
  }
  // Prune old cycle days
  for (const k in h.cyc) if (+k < d - 9) delete h.cyc[k];
}

// What the driver must legally do next if he wants to keep driving: null | {kind, hours}
export function requiredStop(h, t) {
  const l = hosLeft(h, t);
  const e = 5 / 60 + 1e-6; // one simulation step: stop before a limit would be crossed
  if (l.cycle < e) return { kind: 'restart', hours: HOS_RULES.restart };
  if (l.drive < e || l.window < e) return { kind: 'rest', hours: HOS_RULES.reset };
  if (l.breakIn < e) return { kind: 'break', hours: HOS_RULES.breakLen };
  return null;
}

// Plan a sequence of legs legally. Returns per-leg arrive/depart times (sim minutes) and stops.
// legs: [{miles, winStart, winEnd, svc (hours on duty at stop), label}]
export function planTrip(hos, t0, legs, mph = 50) {
  const h = JSON.parse(JSON.stringify(hos)); let t = t0; const out = []; let rests = 0, breaks = 0;
  const step = (st, hours) => { let left = hours; while (left > 1e-6) { const dt = Math.min(left, 0.25); hosTick(h, st, dt, t); t += dt * 60; left -= dt; } };
  for (const leg of legs) {
    if (leg.wait) step('OFF', leg.wait);
    if (leg.preSvc) step('ON', leg.preSvc);
    let rem = leg.miles, guard = 0;
    while (rem > 0.01 && guard++ < 200) {
      const need = requiredStop(h, t);
      if (need) { step(need.kind === 'break' ? 'OFF' : 'SB', need.hours); need.kind === 'break' ? breaks++ : rests++; continue; }
      const l = hosLeft(h, t), can = Math.min(l.drive, l.window, l.breakIn, l.cycle);
      const hrsNeeded = rem / mph, dh = Math.min(can, hrsNeeded);
      step('D', dh); rem -= dh * mph;
    }
    const arrive = t;
    if (leg.winStart != null && t < leg.winStart) step('OFF', (leg.winStart - t) / 60);
    const svcStart = t;
    if (leg.svc) step('ON', leg.svc);
    out.push({ label: leg.label, arrive, svcStart, depart: t, late: leg.winEnd != null && arrive > leg.winEnd, slack: leg.winEnd != null ? leg.winEnd - arrive : null });
  }
  return { legs: out, end: t, hos: h, rests, breaks };
}

// Fatigue model (0-100). Driving builds fatigue fastest, especially at night; rest recovers it.
export function fatigueTick(drv, st, dt, localHour) {
  const night = localHour >= 0 && localHour < 5;
  let d = st === 'D' ? 5.5 + (night ? 3 : 0) : st === 'ON' ? 3 : -9;
  if (st !== 'D' && st !== 'ON' && drv.hos.offRun < 1) d = -2;
  drv.stats.fatigue = clamp(drv.stats.fatigue + d * dt);
  drv.stats.energy = clamp(100 - drv.stats.fatigue * 0.9 - drv.stats.stress * 0.15);
}
