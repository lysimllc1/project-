// Career, manager, discipline, achievements and performance reports (built only from recorded simulation data).
import { POSITIONS, COMPANIES, MODES, BROKERS } from '../data/world.js';
import { clamp, sum, round, money, chance, pick, uid } from './util.js';
import { notify, log, postMsg, record, firstName, driverOf, ensureThread } from './core.js';
import { simDay, fmtDate, dayIndex } from './time.js';
import { addTruckAndDriver } from './drivers.js';

export const SKILLS = ['loadSelection', 'negotiation', 'routePlanning', 'profitability', 'timeManagement', 'hosCompliance', 'driverRelations', 'brokerComm', 'problemSolving', 'onTimePickups', 'onTimeDeliveries', 'documentation', 'riskManagement'];
export const ACHIEVEMENTS = {
  first_load: 'First load booked', first_delivery: 'First delivery', ten_deliveries: '10 deliveries', perfect_day: 'Perfect day (score 90+)', negotiator: 'Negotiator: 3 raises of 5%+',
  doc_detective: 'Document detective: 5 errors caught', safety_first: 'Safety first: 5 rests approved', low_deadhead: 'Lean week: under 10% deadhead', road_warrior: '10,000 fleet miles',
  crisis_manager: 'Crisis manager: 10 strong event decisions', promoted: 'First promotion', scholar: 'Completed every Academy lesson', honor_roll: 'Exam score 85+', owner: 'Company owner',
};
export function award(S, key) { if (S.player.achievements[key]) return; S.player.achievements[key] = S.t; S.player.xp += 50; notify(S, 'normal', `Achievement unlocked: ${ACHIEVEMENTS[key]}`, { tab: 'career' }); }
export const addXp = (S, n, why) => { S.player.xp += n; if (why) S.player.xpLog.unshift({ t: S.t, n, why }); if (S.player.xpLog.length > 80) S.player.xpLog.length = 80; };
export const position = S => POSITIONS.find(p => p.id === S.player.position) || POSITIONS[0];
export const nextPosition = S => POSITIONS[POSITIONS.indexOf(position(S)) + 1];
export const terminationEnabled = S => S.cfg.mode === 'sandbox' ? !!S.cfg.termination : MODES[S.cfg.mode].terminate && !S.player.owner;

export function terminationRisk(S) {
  if (!terminationEnabled(S)) return 0;
  const recent = strikes(S, 3);
  return clamp(Math.round(S.mgr.warnings * 22 + Math.max(0, 60 - S.mgr.trust) * 0.7 + recent * 6));
}
// Preventable failure points in the last n days.
export function strikes(S, days) {
  const from = S.t - days * 1440; let s = 0;
  for (const r of S.recs) {
    if (r.t < from) continue;
    if (r.type === 'delivery' && r.late && !r.notified) s += r.cause === 'unavoidable' ? 0 : 2;
    if (r.type === 'pickup' && r.late && !r.notified) s += 1;
    if (r.type === 'unsafe_order') s += 4;
    if (r.type === 'hos_violation') s += 6;
    if (r.type === 'complaint') s += 2;
    if (r.type === 'driver_lost') s += 3;
    if (r.type === 'cancel' && r.byPlayer) s += 2;
    if (r.type === 'insult' || r.type === 'insult_broker' || r.type === 'insult_manager') s += 2;
    if (r.type === 'msg_ignored') s += 0.5;
    if (r.type === 'event' && r.auto) s += 1;
    if (r.type === 'book' && r.estProfit < -200) s += 1;
  }
  return s;
}

// ---------- Reports ----------
function skillScores(recs, S, from, to) {
  const R = recs.filter(r => r.t >= from && r.t < to), by = k => R.filter(r => r.type === k);
  const book = by('book'), neg = by('neg'), ev = by('event'), docs = by('doc_review'), pu = by('pickup'), del = by('delivery');
  const sc = {}, ev2 = {};
  if (book.length) { sc.loadSelection = clamp(Math.round(sum(book, b => 55 + (b.rpmTotal - b.mktRpm) * 70 + (b.estProfit > 0 ? 12 : -25) - (b.risky ? 8 : 0)) / book.length)); }
  if (neg.length) sc.negotiation = clamp(Math.round(50 + sum(neg, n => n.gainPct) / neg.length * 500 - neg.filter(n => n.outcome === 'end').length * 6));
  if (book.length) { const dh = sum(book, b => b.dh), mi = sum(book, b => b.mi); sc.routePlanning = clamp(Math.round(100 - dh / Math.max(1, dh + mi) * 250)); }
  const income = sum(S.ledger.filter(l => l.t >= from && l.t < to && l.amt > 0 && l.cat !== 'freight payment'), l => l.amt) + sum(del, d => d.rate), exp = -sum(S.ledger.filter(l => l.t >= from && l.t < to && l.amt < 0), l => l.amt);
  if (income || exp) sc.profitability = clamp(Math.round(50 + ((income - exp) / Math.max(income, 1)) * 150));
  if (pu.length) sc.onTimePickups = Math.round(pu.filter(p => !p.late).length / pu.length * 100);
  if (del.length) sc.onTimeDeliveries = Math.round(del.filter(p => !p.late).length / del.length * 100);
  if (pu.length || del.length) sc.timeManagement = clamp(Math.round(((sc.onTimePickups ?? 100) + (sc.onTimeDeliveries ?? 100)) / 2 - by('event').filter(e => e.auto).length * 10));
  const viol = by('hos_violation').length, unreal = by('unrealistic').length, unsafe = by('unsafe_order').length;
  sc.hosCompliance = clamp(100 - viol * 45 - unreal * 10 - unsafe * 20);
  const rel = by('driver_rel'); if (rel.length) sc.driverRelations = clamp(Math.round(60 + sum(rel, r => sum(Object.entries(r.d || {}).filter(([k]) => ['rel', 'trust', 'sat', 'mood'].includes(k)), ([, v]) => v)) / 2 - by('msg_ignored').length * 6));
  sc.brokerComm = clamp(70 + R.filter(r => r.type === 'delivery' && r.late && r.notified).length * 5 - by('insult_broker').length * 25 - by('cancel').filter(c => c.byPlayer).length * 12 + by('neg').length * 2);
  if (ev.length) sc.problemSolving = Math.round(sum(ev, e => e.q) / ev.length);
  if (docs.length) sc.documentation = Math.round(docs.filter(d => d.correct).length / docs.length * 100);
  const idle = !book.length && to - from >= 1440 && S.trucks.some(t => t.driverId) && !S.trucks.some(t => t.cur || t.plan.length);
  if (idle) { sc.loadSelection = 5; sc.timeManagement = Math.min(sc.timeManagement ?? 100, 20); sc.profitability = Math.min(sc.profitability ?? 100, 25); }
  sc.riskManagement = clamp(85 - book.filter(b => b.risky).length * 8 - book.filter(b => b.credit < 60).length * 10 - unsafe * 30 - by('severe').length * 20);
  return { sc, R };
}
const W = { loadSelection: 1.2, negotiation: 0.8, routePlanning: 1, profitability: 1.3, timeManagement: 1, hosCompliance: 1.5, driverRelations: 1.1, brokerComm: 0.8, problemSolving: 1.2, onTimePickups: 0.8, onTimeDeliveries: 1.1, documentation: 0.7, riskManagement: 1 };

export function buildReport(S, kind, from, to, label) {
  const { sc, R } = skillScores(S.recs, S, from, to);
  const ks = Object.keys(sc); const overall = ks.length ? Math.round(sum(ks, k => sc[k] * W[k]) / sum(ks, k => W[k])) : null;
  const by = k => R.filter(r => r.type === k);
  const L = S.ledger.filter(l => l.t >= from && l.t < to);
  const delivered = by('delivery'), gross = sum(delivered, d => d.rate), accessorial = sum(L.filter(l => l.amt > 0 && l.cat !== 'freight payment'), l => l.amt);
  const expenses = -sum(L.filter(l => l.amt < 0), l => l.amt);
  const dh = sum(by('book'), b => b.dh), lm = sum(by('book'), b => b.mi);
  const fin = { gross, accessorial, expenses, net: gross + accessorial - expenses, collected: sum(L.filter(l => l.cat === 'freight payment'), l => l.amt), dhPct: dh + lm ? Math.round(dh / (dh + lm) * 100) : null, rpm: sum(delivered, d => d.mi + d.dh) ? round(gross / sum(delivered, d => d.mi + d.dh), 2) : null, completed: delivered.length, cancelled: by('cancel').length, late: delivered.filter(d => d.late).length };
  // Coach analysis built ONLY from records
  const good = [], bad = [], losses = [], alts = [];
  by('book').filter(b => b.rpmTotal > b.mktRpm + 0.1 && b.estProfit > 0).slice(0, 3).forEach(b => good.push(`Booked ${b.loadId} (${b.lane}) at $${b.rpmTotal.toFixed(2)}/mi all-in, above the ~$${b.mktRpm.toFixed(2)} market average, with an estimated profit of ${money(b.estProfit)}.`));
  by('neg').filter(n => n.gainPct >= 0.03).slice(0, 2).forEach(n => good.push(`Negotiated ${n.loadId} from ${money(n.posted)} to ${money(n.final)} (+${Math.round(n.gainPct * 100)}%).`));
  by('event').filter(e => e.q >= 85 && !e.auto).slice(0, 3).forEach(e => good.push(`"${e.title}": you chose "${e.choice}". ${e.explain}`));
  by('doc_review').filter(d => d.caught).slice(0, 2).forEach(d => good.push(`Caught an error on a ${d.doc} for ${d.loadId}.`));
  delivered.filter(d => !d.late).slice(0, 2).forEach(d => good.push(`Delivered ${d.loadId} on time in ${d.city}.`));
  by('rest_ok').slice(0, 1).forEach(r => good.push(`Approved rest for ${r.name} when asked.`));
  by('event').filter(e => e.q < 50).forEach(e => { bad.push({ text: `"${e.title}" (${e.cause === 'unavoidable' ? 'not your fault' : e.cause === 'preventable' ? 'preventable' : 'caused by your earlier decisions'}): ${e.auto ? 'you did not respond in time' : `you chose "${e.choice}"`}.`, why: e.explain, cost: e.cost }); if (e.cost > 0 && e.cause !== 'unavoidable') losses.push({ what: e.title, amt: e.cost }); const better = alts.length < 4 && S.events.log.find(x => x.title === e.title && x.t >= from); if (better) { const b = better.alternatives.sort((a, c) => c.q - a.q)[0]; if (b && b.q > e.q) alts.push(`For "${e.title}", a better option was: "${b.label}".`); } });
  delivered.filter(d => d.late).forEach(d => { bad.push({ text: `${d.loadId} delivered ${Math.round(d.mins / 60 * 10) / 10}h late${d.notified ? ' (broker was notified)' : ' without notifying the broker'}.`, why: d.notified ? 'Late but communicated: reputation impact was limited.' : 'Unannounced late deliveries hurt your company reputation and can cost penalties.', cost: d.penalty }); if (d.penalty) losses.push({ what: `Late penalty ${d.loadId}`, amt: d.penalty }); if (d.slackAtBooking != null && d.slackAtBooking < 120) alts.push(`${d.loadId} was booked with only ${Math.round(d.slackAtBooking)} min of slack. Leave more buffer for traffic and breaks.`); });
  by('book').filter(b => b.estProfit < 0).forEach(b => { bad.push({ text: `Booked ${b.loadId} with an estimated loss of ${money(-b.estProfit)} (${b.dh} deadhead miles).`, why: 'Rate per mile looked OK, but deadhead and operating costs made it unprofitable.', cost: -b.estProfit }); losses.push({ what: `Unprofitable load ${b.loadId}`, amt: Math.round(-b.estProfit) }); });
  by('insult').forEach(r => bad.push({ text: `You wrote to ${firstName(driverOf(S, r.drv)?.name)}: "${r.text}"`, why: 'Disrespect destroys trust and drivers quit dispatchers, not companies.' }));
  by('msg_ignored').forEach(r => bad.push({ text: `A message from ${firstName(driverOf(S, r.drv)?.name)} went unanswered for over 2 hours.`, why: 'Drivers need quick answers, especially when they have a problem.' }));
  by('doc_review').filter(d => !d.correct && !d.falseFlag).forEach(d => bad.push({ text: `Approved a ${d.doc} for ${d.loadId} that had an error (${d.issue}).`, why: 'Document errors cause short payments, wrong appointments and disputes.' }));
  by('unsafe_order').forEach(r => bad.push({ text: `Gave an unsafe instruction (${r.kind}).${r.complied ? ' The driver complied.' : ' The driver refused.'}`, why: 'Safety and HOS rules are never negotiable. This is the fastest way to lose your job.' }));
  by('cancel').filter(c => c.byPlayer).forEach(c => bad.push({ text: `You cancelled ${c.loadId} after booking.`, why: 'Cancelling booked freight damages broker relationships.' }));
  by('driver_lost').forEach(r => bad.push({ text: `${r.name} left the company.`, why: 'Replacing a driver costs thousands and leaves a truck idle.' }));
  if (!by('book').length && to - from >= 1440 && S.trucks.some(t => t.driverId) && !delivered.length) bad.push({ text: 'No loads were booked in this period: trucks sat idle while fixed costs kept running.', why: 'An idle truck still costs insurance, equipment payments and overhead every day.', cost: Math.round((to - from) / 1440 * S.trucks.length * (S.cfg.costs.insDay + S.cfg.costs.truckDay + S.cfg.costs.trailerDay + S.cfg.costs.overheadDay)) });
  const low = ks.filter(k => sc[k] != null).sort((a, b) => sc[a] - sc[b]).slice(0, 2);
  const rep = { id: uid('rep'), kind, label, from, to, t: S.t, score: overall, skills: sc, fin, good, bad, losses, alts, focus: low, drivers: S.drivers.filter(d => d.status === 'active').map(d => ({ name: d.name, sat: Math.round(d.stats.sat), rel: Math.round(d.stats.rel), dSat: Math.round(d.stats.sat - (S.snap[kind]?.[d.id]?.sat ?? d.stats.sat)) })), repDelta: Math.round(S.company.rep - (S.snap[kind]?.rep ?? S.company.rep)), noData: !R.length };
  S.snap[kind] = { rep: S.company.rep, ...Object.fromEntries(S.drivers.map(d => [d.id, { sat: d.stats.sat }])) };
  return rep;
}

export function endOfDay(S) {
  const d = simDay(S.t) - 1; // the day that just ended
  const to = S.t, from = to - 1440;
  const rep = buildReport(S, 'daily', from, to, `Day ${d} · ${fmtDate(from + 60)}`);
  S.reports.daily.push(rep); if (S.reports.daily.length > 60) S.reports.daily.shift();
  if (rep.score != null) { if (rep.score >= 70) addXp(S, 30, `Good day (score ${rep.score})`); if (rep.score >= 90) award(S, 'perfect_day'); }
  notify(S, 'normal', `Daily report ready: Day ${d}${rep.score != null ? ` · score ${rep.score}` : ''}`, { tab: 'reports', id: rep.id });
  managerDaily(S, rep);
  if (d % 7 === 0) endOfWeek(S);
}

export function endOfWeek(S) {
  const wk = Math.floor((simDay(S.t) - 1) / 7);
  const rep = buildReport(S, 'weekly', S.t - 7 * 1440, S.t, `Week ${wk}`);
  // Manager weekly review vs targets
  const tg = S.mgr.targets, w = S.week; const ontime = w.deliveries ? Math.round(w.ontime / w.deliveries * 100) : 0;
  const met = [w.gross >= tg.gross, ontime >= tg.ontime, (w.miles ? w.gross / w.miles : 0) >= tg.rpm];
  rep.review = { gross: w.gross, target: tg.gross, ontime, ontimeTarget: tg.ontime, rpm: w.miles ? round(w.gross / w.miles, 2) : 0, rpmTarget: tg.rpm, met: met.filter(Boolean).length };
  S.reports.weekly.push(rep);
  const C = COMPANIES.find(c => c.id === S.company.id); const fn = firstName(C.mgr.name);
  let msg = `${fn}: Weekly review. Gross ${money(w.gross)} (target ${money(tg.gross)}), on-time ${ontime}% (target ${tg.ontime}%), ${rep.review.rpm ? '$' + rep.review.rpm.toFixed(2) : '–'}/mi (target $${tg.rpm.toFixed(2)}). Score ${rep.score ?? '–'}.`;
  if (rep.score != null && rep.score >= 85 && rep.review.met >= 2 && !S.player.owner) { const bonus = 250 + rep.review.met * 100; S.player.earnings += bonus; S.player.bonuses.push({ t: S.t, amt: bonus }); msg += ` Excellent work, I approved a ${money(bonus)} bonus.`; S.mgr.trust = clamp(S.mgr.trust + 6); }
  else if (rep.review.met <= 1 && w.deliveries) { msg += ' We missed most targets. I expect a better week.'; S.mgr.trust = clamp(S.mgr.trust - 6 * C.mgr.strict); }
  else msg += ' Solid week.';
  // Salary
  if (!S.player.owner) { const sal = position(S).salary; S.player.earnings += sal; S.player.salaryLog.push({ t: S.t, amt: sal }); }
  // Promotion
  const nx = nextPosition(S);
  if (nx && nx.id !== 'owner' && S.player.xp >= nx.xp && (rep.score ?? 0) >= 70 && S.mgr.warnings <= 1 && S.cfg.mode !== 'exam') {
    S.player.position = nx.id; S.player.history.unshift({ t: S.t, text: `Promoted to ${nx.name} at ${S.company.name}` }); award(S, 'promoted');
    msg += ` Congratulations, you're promoted to ${nx.name}.`;
    while (S.trucks.length < nx.trucks && S.cfg.mode !== 'academy') { const r = addTruckAndDriver(S, null, S.cfg.mode === 'junior'); if (!r) break; notify(S, 'important', `New truck ${r.tr.unit} with driver ${r.drv.name} assigned to you.`, { tab: 'trucks' }); }
  }
  if (S.player.rep >= 70 && chance(0.4) && !S.player.owner) offerJob(S);
  postMsg(S, 'mgr', 'them', msg);
  notify(S, 'important', `Weekly report & manager review ready (Week ${wk}).`, { tab: 'reports', id: rep.id });
  S.player.rep = clamp(Math.round(S.player.rep * 0.7 + (rep.score ?? S.player.rep) * 0.3));
  for (const k of SKILLS) if (rep.skills[k] != null) S.player.skills[k] = Math.round((S.player.skills[k] ?? rep.skills[k]) * 0.6 + rep.skills[k] * 0.4);
  if (rep.fin.dhPct != null && rep.fin.dhPct < 10 && rep.fin.completed >= 3) award(S, 'low_deadhead');
  S.week = { gross: 0, miles: 0, deliveries: 0, ontime: 0, start: S.t };
  S.mgr.targets = targetsFor(S);
}
export const targetsFor = S => { const n = Math.max(1, S.trucks.filter(t => t.driverId).length), strict = COMPANIES.find(c => c.id === S.company.id)?.mgr.strict || 1; const m = { academy: 0.6, junior: 0.8, professional: 1, hardcore: 1.15, sandbox: 0.9, exam: 1 }[S.cfg.mode]; return { gross: Math.round(n * 7200 * m * strict / 100) * 100, ontime: Math.round(Math.min(97, 85 * strict * (m > 1 ? 1.05 : 1))), rpm: round(2.05 * Math.min(1.1, m * strict), 2) }; };

// Daily discipline check. Distinguishes preventable mistakes from unavoidable events.
function managerDaily(S, rep) {
  if (S.player.owner || S.cfg.mode === 'academy' || S.cfg.mode === 'exam') return;
  const C = COMPANIES.find(c => c.id === S.company.id), fn = firstName(C.mgr.name);
  const st = strikes(S, 1) * C.mgr.strict * (S.cfg.mode === 'hardcore' ? 1.3 : 1);
  const severe = S.recs.filter(r => r.t > S.t - 1440 && (r.type === 'hos_violation' || (r.type === 'unsafe_order' && r.complied)));
  if (severe.length && terminationEnabled(S) && (S.cfg.mode === 'hardcore' || severe.length >= 2)) return fire(S, ['Directed a driver to violate safety/Hours-of-Service rules (severe misconduct)']);
  if (st >= 6) {
    S.mgr.warnings++; const lvl = ['', 'Informal warning', 'Written warning', 'Final warning', 'Termination'][Math.min(4, S.mgr.warnings)];
    const reasons = topReasons(S, 1);
    S.mgr.discipline.unshift({ t: S.t, level: lvl, reasons });
    if (S.mgr.warnings >= 4 || (S.mgr.warnings >= 3 && S.cfg.mode === 'junior')) {
      if (terminationEnabled(S)) return fire(S, reasons);
      S.mgr.warnings = 3;
    }
    postMsg(S, 'mgr', 'them', `${fn}: ${lvl}. ${reasons.join(' ')} ${S.mgr.warnings >= 3 ? 'Next serious mistake and we part ways.' : 'Let\'s fix this.'}`);
    notify(S, S.mgr.warnings >= 3 ? 'critical' : 'urgent', `${lvl} from ${C.mgr.name}`, { tab: 'messages', id: 'mgr' });
    S.mgr.trust = clamp(S.mgr.trust - 8);
  } else if (rep.score != null && rep.score >= 80) { S.mgr.trust = clamp(S.mgr.trust + 2); if (chance(0.35)) postMsg(S, 'mgr', 'them', `${fn}: Nice work yesterday. ${pick(['Drivers are happy.', 'Good margins.', 'Clean day.'])}`); }
  if (S.mgr.trust < 12 && terminationEnabled(S) && S.mgr.warnings >= (S.cfg.mode === 'hardcore' ? 2 : 3)) fire(S, ['Lost management\'s trust after repeated warnings']);
}
function topReasons(S, days) {
  const from = S.t - days * 1440, R = S.recs.filter(r => r.t >= from), out = [];
  const late = R.filter(r => r.type === 'delivery' && r.late && !r.notified).length; if (late) out.push(`${late} late deliver${late > 1 ? 'ies' : 'y'} without notifying the broker.`);
  if (R.some(r => r.type === 'unsafe_order')) out.push('Unsafe instructions to drivers.');
  if (R.some(r => r.type === 'complaint')) out.push('Driver complaints about your communication.');
  if (R.some(r => r.type === 'driver_lost')) out.push('A driver quit.');
  const c = R.filter(r => r.type === 'cancel' && r.byPlayer).length; if (c) out.push(`${c} load cancellation${c > 1 ? 's' : ''} after booking.`);
  if (R.some(r => r.type.startsWith('insult'))) out.push('Disrespectful messages.');
  const ig = R.filter(r => r.type === 'event' && r.auto).length; if (ig) out.push(`${ig} problem${ig > 1 ? 's' : ''} left unanswered.`);
  if (R.some(r => r.type === 'book' && r.estProfit < -200)) out.push('Booking loads that lose money.');
  return out.length ? out : ['Performance below expectations.'];
}

export function fire(S, reasons) {
  if (S.ended) return;
  const reps = [...S.reports.daily];
  const all = buildReport(S, 'career', 0, S.t + 1, 'Career summary');
  S.ended = { type: 'fired', t: S.t, reasons, report: all, company: S.company.name, position: position(S).name, days: simDay(S.t), avgScore: reps.length ? Math.round(sum(reps.filter(r => r.score != null), r => r.score) / Math.max(1, reps.filter(r => r.score != null).length)) : null };
  S.player.history.unshift({ t: S.t, text: `Terminated by ${S.company.name}: ${reasons[0]}` });
  S.player.rep = clamp(S.player.rep - 20);
  S.run = false;
  notify(S, 'critical', `You have been terminated by ${S.company.name}.`, { tab: 'career' });
}

export function offerJob(S) {
  const others = COMPANIES.filter(c => c.id !== S.company.id); const c = pick(others);
  const pos = POSITIONS[Math.min(POSITIONS.length - 2, POSITIONS.indexOf(position(S)) + (chance(0.5) ? 1 : 0))];
  S.player.offers.unshift({ id: uid('job'), t: S.t, company: c.id, name: c.name, position: pos.id, salary: pos.salary + 100, expires: S.t + 3 * 1440 });
  ensureThread(S, 'rec:' + c.id, { kind: 'team', name: `${c.name} Recruiting`, sub: 'Recruiter (fictional)' });
  postMsg(S, 'rec:' + c.id, 'them', `Hi! ${c.name} is hiring a ${pos.name}. We've heard good things about you. Interested? Open Career → Job offers to interview.`);
  notify(S, 'important', `Job offer from ${c.name} (${pos.name})`, { tab: 'career' });
}

export function examFinish(S) {
  const rep = buildReport(S, 'exam', S.exam.start, S.t + 1, 'Dispatcher exam');
  S.exam.done = true; S.exam.report = rep; S.run = false;
  const s = rep.score ?? 0; rep.grade = s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'F'; rep.passed = s >= 70;
  if (s >= 85) award(S, 'honor_roll');
  S.reports.weekly.push(rep);
  notify(S, 'critical', `Exam finished: ${s}/100 (${rep.grade}). ${rep.passed ? 'Passed.' : 'Not passed.'}`, { tab: 'reports', id: rep.id });
}
