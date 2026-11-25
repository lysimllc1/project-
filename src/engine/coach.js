// AI Coach. Offline mode: rule-based answers from the glossary, lessons and live simulation state.
// Claude mode (when available): Claude answers with the same state summary as context.
import { GLOSSARY } from '../data/glossary.js';
import { LESSONS } from '../data/academy.js';
import { checkBooking } from './market.js';
import { hosLeft } from './hos.js';
import { driverOf, truckOfDriver, firstName } from './core.js';
import { money } from './util.js';
import { fmtLocal } from './time.js';
import { AI } from './agents.js';
import { position, terminationRisk } from './career.js';
import { getLang, L } from '../i18n/index.js';

export function analyze(S) {
  const tips = [];
  for (const tr of S.trucks) {
    const d = driverOf(S, tr.driverId); if (!d || d.status !== 'active') { tips.push(`Truck ${tr.unit} has no driver. Hire one in Drivers, or it costs fixed payments while idle.`); continue; }
    if (!tr.cur && !tr.plan.length) {
      const c = Object.values(S.loads).filter(l => l.st === 'posted').map(l => ({ l, c: checkBooking(S, l, tr) })).filter(x => x.c.ok && !x.c.risks.length).sort((a, b) => b.c.est.profit / b.c.est.days - a.c.est.profit / a.c.est.days).slice(0, 3);
      tips.push(c.length ? `Truck ${tr.unit} (${firstName(d.name)}) is empty. Best feasible loads by profit per day: ${c.map(x => `${x.l.id} ${x.l.o}→${x.l.d} ${money(x.l.rate)} (est. ${money(x.c.est.profit)}, ${x.c.dh} mi deadhead)`).join('; ')}.` : `Truck ${tr.unit} is empty and nothing feasible is posted nearby. Widen the radius or consider a short repositioning move.`);
    } else if (tr.cur && !tr.plan.length && ['enroute_del', 'at_del'].includes(S.loads[tr.cur]?.st)) tips.push(`Truck ${tr.unit} delivers soon with nothing planned after. Book the reload now to avoid idle time.`);
    const h = hosLeft(d.hos, S.t); if (h.cycle < 12) tips.push(`${firstName(d.name)} has only ${h.cycle.toFixed(0)}h left on the 70-hour cycle. Plan a 34-hour restart, ideally at home.`);
    if (d.stats.fatigue > 70) tips.push(`${firstName(d.name)} is tired (fatigue ${Math.round(d.stats.fatigue)}). Offer rest before he asks.`);
    if (d.homeReq) tips.push(`${firstName(d.name)} needs home time by ${fmtLocal(d.homeReq.by, d.home)}. Pick loads that end near ${d.home}.`);
    if (d.lastUnanswered) tips.push(`${firstName(d.name)} is waiting for your reply in Messages.`);
    if (tr.sinceService > 12000) tips.push(`Truck ${tr.unit} is ${Math.round(tr.sinceService).toLocaleString()} miles past service. Breakdowns become more likely; schedule preventive maintenance when idle.`);
  }
  const pend = S.docs.filter(d => d.status === 'pending').length; if (pend) tips.push(`${pend} document${pend > 1 ? 's' : ''} need review. Check rates, appointments, weights and signatures.`);
  const uninv = S.ar.filter(a => a.status === 'uninvoiced').length; if (uninv) tips.push(`${uninv} delivered load${uninv > 1 ? 's are' : ' is'} not invoiced yet. No invoice, no money.`);
  if (S.events.active.length) tips.push(`${S.events.active.length} open problem${S.events.active.length > 1 ? 's' : ''} need a decision (Problems).`);
  const risk = terminationRisk(S); if (risk >= 40) tips.push(`Termination risk is ${risk}%. Avoid preventable late deliveries, respond to every driver, and read your manager's messages.`);
  return tips.length ? tips : ['Everything looks under control. Use the time to plan the next loads and review documents.'];
}

export function answerOffline(S, q) {
  const s = q.toLowerCase();
  if (/(what should i do|analy|situation|help me|next step|what now)/.test(s)) return analyze(S).map(x => '• ' + x).join('\n');
  for (const k in GLOSSARY) { const g = GLOSSARY[k]; if (s.includes(g.term.toLowerCase().split(' (')[0]) || s.includes(k.toLowerCase())) return `${g.term}: ${L(g)}${getLang() !== 'en' ? `\n(EN) ${g.en}` : ''}`; }
  const lessonMap = [[/negotiat|counter|price/, 'negotiate'], [/rate per mile|rpm|per mile/, 'rpm'], [/deadhead|empty mile/, 'deadhead'], [/hos|hours of service|11.hour|14.hour|break/, 'hos'], [/profit|cost|margin/, 'profit'], [/route|plan/, 'routes'], [/delay|late/, 'delays'], [/detention/, 'detention'], [/tonu|cancel/, 'tonu'], [/document|rate con|bol|pod|paper/, 'documents'], [/fraud|scam|suspicious|double/, 'fraud'], [/driver|communicat/, 'drivers'], [/broker|call/, 'brokers'], [/find|load board|search/, 'find'], [/multiple|fleet|trucks/, 'fleet']];
  for (const [re, id] of lessonMap) if (re.test(s)) { const l = LESSONS.find(x => x.id === id); return `${L(l.title)}\n${L(l.body)}`; }
  if (/promot|career|position/.test(s)) return `You are ${position(S).name} with ${S.player.xp} XP. Promotions happen at the weekly review when you have enough XP, a weekly score of 70+, and at most one warning.`;
  return 'I can explain any trucking term (try "what is detention?"), teach a topic (negotiation, HOS, profitability, documents) or analyze your current situation ("what should I do now?").';
}

export async function answerAI(S, q) {
  if (!AI.sample || AI.mode !== 'claude') return null;
  const ctx = { mode: S.cfg.mode, position: position(S).name, trucks: S.trucks.map(t => ({ unit: t.unit, eq: t.eq, status: t.status, load: t.cur })), notes: analyze(S).slice(0, 6), interfaceLanguage: getLang() };
  const prompt = `You are the AI Coach inside DispatchSim, a fictional US truck-dispatch training simulator. Explain clearly and simply for beginners, with a concrete example when useful. Never invent simulation facts beyond this context. Reply in the language with code "${getLang()}" (keep English trucking terms in parentheses). Max 140 words.
CONTEXT: ${JSON.stringify(ctx)}
QUESTION: ${JSON.stringify(q)}`;
  try { const r = await AI.sample(prompt, { modelTier: 'quick', cache: false }); return r?.text?.trim() || null; } catch (e) { AI.lastError = e?.code; return null; }
}
