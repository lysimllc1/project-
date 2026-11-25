// AI agent system. Every character has a role, persona, goals, memory and an emotional state.
// The SIMULATION ENGINE decides all outcomes (rates, appointments, bookings, rest, payments).
// Providers only phrase replies: 'offline' = rule-based templates (labeled as scripted),
// 'claude' = Claude via the claude.ai artifact `sample` capability (viewer's own account, no API keys in the page).
import { BROKERS, COMPANIES } from '../data/world.js';
import { CITIES } from '../data/geo.js';
import { pick, chance, clamp, money } from './util.js';
import { driverOf, truckOf, truckOfDriver, firstName, record, notify, postMsg, log } from './core.js';
import { relChange, remember, voice } from './drivers.js';
import { canDrive, hosLeft } from './hos.js';
import { fmtLocal, fmtWindow, hrs, minuteOfDay, weekday, cityTz, tzOff, fmtCT } from './time.js';

export const AI = { sample: null, mode: 'offline', lastError: null };
export const ROLES = {
  driver: { goals: ['stay safe and legal', 'make good money', 'get home on time', 'be treated with respect'] },
  broker: { goals: ['cover loads at the lowest reasonable rate', 'keep shippers happy', 'avoid risky carriers'] },
  manager: { goals: ['hit weekly revenue and on-time targets', 'retain drivers', 'protect safety record'] },
  team: { goals: ['help teammates', 'share market intel'] },
  shipper: { goals: ['load trucks on schedule'] }, receiver: { goals: ['receive freight on time and undamaged'] },
  shop: { goals: ['repair trucks correctly and get paid'] }, coach: { goals: ['teach dispatching clearly and honestly'] },
};

const RX = {
  insult: /\b(idiot|stupid|moron|useless|dumb|shut up|incompetent|loser|lazy ass|f\*+|fuck|damn you)\b/i,
  polite: /\b(please|thank|thanks|appreciate|sorry|great job|good job|well done)\b/i,
  greet: /^\s*(hi|hello|hey|good (morning|afternoon|evening)|yo)\b/i,
  where: /\b(where|location|position|located)\b/i, eta: /\b(eta|how long|when will|arrive|arrival)\b/i,
  hos: /\b(hos|hours|clock|drive time|on duty|log ?book|eld)\b/i, status: /\b(status|update|how.?s it going|what.?s up|everything ok)\b/i,
  rest: /\b(rest|sleep|10[- ]?h|ten[- ]hour|take (a|your) break|shut down|get some sleep|park it)\b/i,
  drive: /\b(keep (driving|going|rolling)|drive now|hurry|push (on|through)|get moving|start driving|go now|roll now)\b/i,
  feel: /\b(how are you|how do you feel|you ok|tired|doing ok)\b/i, home: /\b(home|weekend off|days off|home time)\b/i,
  promise: /\b(i('| wi)ll get you home|promise|you('| wi)ll be home|home by)\b/i,
  bonus: /\b(bonus|extra \$?\d+|\$\d+ extra)\b/i, next: /\b(next load|plan|what.?s next|tomorrow)\b/i,
  fuel: /\b(fuel|diesel|gas)\b/i, bol: /\b(bol|bill of lading|pod|paperwork|photo)\b/i,
  book: /\b(book (it|this|that)|i.?ll take it|we.?ll take it|send (the )?rate ?con|confirm(ed)?|deal)\b/i,
  appt: /\b(push|move|reschedule|change|later|earlier|extend)\b.*\b(appt|appointment|delivery|pickup|window)\b|\b(appointment|delivery|pickup)\b.*\b(push|move|later|reschedule)\b/i,
  detention: /\bdetention\b/i, tonu: /\btonu\b/i, layover: /\blayover\b/i,
  terms: /\b(quick ?pay|payment|terms|net ?\d+|pay (in|within)|factor)\b/i,
  reqs: /\b(commodity|weight|requirement|tarp|strap|temp|temperature|hazmat|hours|seal|lumper|load bars|twic|pieces|pallets)\b/i,
  avail: /\b(available|still open|still have|any loads|anything (going|heading)|got anything)\b/i,
  rate: /\b(rate|pay|price|best you can do|more|bump|counter|how much)\b/i, market: /\b(market|rates today|lanes|busy|slow)\b/i,
  advice: /\b(advice|help|what should i|tip|recommend)\b/i, ready: /\b(ready|done|finished|when)\b/i,
};
const money$ = text => { const m = text.replace(/,/g, '').match(/\$\s?(\d{3,5})(?:\.\d+)?|\b(\d{3,5})\s?(?:dollars|usd|\$)\b|\b(?:do|for|at|offer|pay|counter)\s+(\d{3,5})\b/i); return m ? +(m[1] || m[2] || m[3]) : null; };
const loadIdIn = text => (text.match(/DS-\d{4,6}/i) || [])[0]?.toUpperCase();
const hoursIn = text => { const m = text.match(/(\d+(?:\.\d)?)\s*(h|hr|hrs|hour|hours)\b/i); if (m) return +m[1]; if (/tomorrow/i.test(text)) return 24; if (/day/i.test(text)) return 24; return null; };

// Presence: who can reply right now (sim time).
export function presence(S, th) {
  const lh = c => { const t = S.t + tzOff(cityTz(c), S.t) * 60; return minuteOfDay(t) / 60; };
  const wd = weekday(S.t);
  if (th.kind === 'driver') {
    const d = driverOf(S, th.driverId); if (!d || d.status !== 'active') return { st: 'offline', label: 'Left the company' };
    if (d.quiet > 0) return { st: 'unavailable', label: 'Not responding' };
    const tr = truckOfDriver(S, d);
    if (d.hos.st === 'SB' && d.hos.offRun > 1 && d.hos.offRun < 8) return { st: 'away', label: 'Sleeping (sleeper berth)' };
    if (tr?.status === 'driving') return { st: 'busy', label: 'Driving – replies at next stop' };
    return { st: 'online', label: 'Online' };
  }
  if (th.kind === 'broker') {
    const B = BROKERS[th.brokerIdx], area = ['Chicago', 'Minneapolis', 'Dallas', 'Milwaukee', 'Indianapolis', 'Memphis', 'Kansas City', 'Atlanta', 'Columbus', 'Cleveland', 'Portland', 'Houston', 'Albuquerque', 'Harrisburg', 'Las Vegas', 'Jackson'][th.brokerIdx] || 'Chicago';
    const h = lh(area); const weekend = wd === 0 || wd === 6;
    if (weekend) return th.brokerIdx % 3 === 0 && h >= 8 && h < 14 ? { st: 'online', label: 'Weekend desk' } : { st: 'away', label: 'Office closed (weekend)' };
    if (h >= 7 && h < 18) return B.speed === 'slow' ? { st: 'busy', label: 'Busy – slow replies' } : { st: 'online', label: 'Online' };
    return { st: 'away', label: 'After hours' };
  }
  if (th.kind === 'manager') { const h = minuteOfDay(S.t) / 60; return wd > 0 && wd < 6 && h >= 7 && h < 19 ? { st: 'online', label: 'In the office' } : { st: 'away', label: 'Out of office' }; }
  if (th.kind === 'shipper' || th.kind === 'receiver') { const c = th.city || 'Chicago'; const h = lh(c); return h >= 6 && h < 17 ? { st: 'online', label: 'Shipping office open' } : { st: 'away', label: 'Office closed' }; }
  return { st: 'online', label: 'Online' };
}
export const replyDelayMs = (S, th) => { const p = presence(S, th); const base = th.kind === 'broker' && BROKERS[th.brokerIdx]?.speed === 'fast' ? 900 : 1600; return p.st === 'busy' ? base + 3500 + Math.random() * 3000 : base + Math.random() * 1800; };

// ---------- Offline (rule-based) brains ----------
// api: functions from sim.js { negotiate, bookAuto, changeAppt, requestAccessorial, startRest, acceptAssignment }
export function handleMessage(S, th, text, api) {
  const q = text.trim(); const facts = {}; let reply = '';
  if (th.kind === 'driver') reply = driverBrain(S, th, q, api, facts);
  else if (th.kind === 'broker') reply = brokerBrain(S, th, q, api, facts);
  else if (th.kind === 'manager') reply = managerBrain(S, q, facts);
  else if (th.kind === 'team') reply = teamBrain(S, q, facts);
  else if (th.kind === 'shipper' || th.kind === 'receiver') reply = facilityBrain(S, th, q, facts);
  else if (th.kind === 'shop') reply = shopBrain(S, th, q, facts);
  th.mem.unshift({ t: S.t, you: q.slice(0, 160), them: reply.slice(0, 160) }); if (th.mem.length > 30) th.mem.length = 30;
  return { reply, facts };
}

function driverBrain(S, th, q, api, f) {
  const d = driverOf(S, th.driverId), tr = truckOfDriver(S, d), L = tr?.cur ? S.loads[tr.cur] : null, v = voice(d), fn = firstName(d.name);
  d.lastUnanswered = null; d.lastTalk = S.t;
  const say = (warm, pro, blunt, terse) => ({ warm, pro, neutral: pro, blunt, hostile: blunt, terse, cold: terse, silent: terse })[v] || pro;
  if (RX.insult.test(q)) { relChange(S, d, { rel: -10, trust: -6, mood: -8, stress: 4 }, 'Dispatcher insulted the driver', 'neg'); record(S, { type: 'insult', drv: d.id, text: q.slice(0, 120) }); remember(S, d, 'Dispatcher insulted me: "' + q.slice(0, 60) + '"'); f.sentiment = 'insulted';
    if (d.stats.rel < 25) { record(S, { type: 'complaint', drv: d.id, why: 'Disrespectful messages' }); S.mgr.trust = clamp(S.mgr.trust - 5); notify(S, 'important', `${d.name} complained to management about your messages.`, { tab: 'messages', id: 'mgr' }); }
    return say('Wow. I don\'t deserve to be talked to like that.', 'That\'s unprofessional. I\'ll remember it.', 'Talk to me like that again and you can drive this truck yourself.', 'Noted.'); }
  let polite = false;
  if (RX.polite.test(q) && (!d.lastPraise || S.t - d.lastPraise > 180)) { d.lastPraise = S.t; polite = true; relChange(S, d, { rel: 2, mood: 2, trust: 1 }, 'Respectful communication', 'pos'); }
  // Pending assignment the driver refused: persuasion
  if (d.refused && RX.bonus.test(q)) { const amt = money$(q) || 100; const ok = api.acceptAssignment(d, amt); f.assignment = ok ? 'accepted with bonus' : 'still refused'; return ok ? say(`Alright, for an extra $${amt} I'll take it. Thanks.`, `With the $${amt} bonus, I'll run it.`, `Fine. $${amt} extra and I'll do it.`, 'OK.') : say('Sorry, it\'s not about the money.', 'No, my answer stands.', 'Still no.', 'No.'); }
  if ((RX.rest.test(q) || RX.feel.test(q)) && (/\?|\b(do you|are you|how|can you|would you|need rest)\b/i.test(q) || /як ти|чи потрібно|чи треба|відпочинок\?/i.test(q))) {
    const l = hosLeft(d.hos, S.t), n = Math.max(0, Math.min(l.drive, l.window, l.cycle, l.breakIn)).toFixed(1);
    return (d.stats.fatigue >= 75 || !canDrive(d.hos, S.t) ? 'I need a break before driving further.' : 'I am feeling fine.') + ' Available driving before the next limit: ' + n + ' hours.';
  }
  if (RX.rest.test(q) && /^(?:please\s+)?(?:take|start|go|stop|park|shut|get|rest|sleep)\b/i.test(q)) { const r = api.startRest(d); f.rest = r; return r.ok ? say('Thank you! Shutting down now. I\'ll be fresh in 10.', 'Copy. Starting my 10-hour break.', 'Finally. Going to sleep.', 'Going off duty.') : say(r.msg, r.msg, r.msg, r.msg); }
  if (RX.drive.test(q)) {
    const left = hosLeft(d.hos, S.t);
    if (!canDrive(d.hos, S.t)) { relChange(S, d, { trust: -3 }, 'Dispatcher asked to drive with no legal hours left', 'neg'); record(S, { type: 'unrealistic', drv: d.id, why: 'Asked to drive with no hours' }); f.refusedIllegal = true; return say(`I can't. I'm out of hours: legally I have to take my break first.`, `Negative. My clock is out (${left.drive.toFixed(1)}h drive left). I'm not running illegal.`, 'Not happening. I\'m out of hours and I\'m not losing my CDL for you.', 'Out of hours. No.'); }
    if (d.stats.fatigue > 80) { relChange(S, d, { trust: -4 }, 'Dispatcher pushed a very tired driver', 'neg'); f.refusedFatigue = true; return say('I\'m too tired to drive safely right now. I need sleep first.', 'I\'m fatigued. Driving now isn\'t safe. I\'ll go after I rest.', 'I\'m exhausted. I\'m not driving tired.', 'Too tired. No.'); }
    if (tr?.hold && tr.hold.until > S.t) return say(`I can't, the truck is held: ${tr.hold.reason}.`, `Truck is on hold (${tr.hold.reason}).`, `Truck's down, remember?`, 'Truck on hold.');
    if (d.planChanges > 3) relChange(S, d, { rel: -1 }, 'Too many changing instructions', 'neg');
    return say('Rolling!', 'Copy, rolling.', 'Yeah yeah, going.', 'OK.');
  }
  if (RX.promise.test(q)) { const h = hoursIn(q) || 72; d.promises.push({ what: `home within ${h} hours`, by: S.t + h * 60, t: S.t }); d.homeReq = { by: S.t + h * 60, t: S.t }; relChange(S, d, { trust: 3, mood: 4 }, 'Dispatcher promised home time', 'pos'); remember(S, d, `Dispatcher promised home within ${h}h.`); f.promise = h; return say(`Really? Thank you. I'm holding you to it.`, `Understood. Home within ${h} hours. Thanks.`, `We'll see. Don't make me remind you.`, 'OK. Noted.'); }
  if (RX.feel.test(q)) { relChange(S, d, { rel: 1, stress: -2 }, 'Dispatcher checked on the driver', 'pos'); const fat = d.stats.fatigue; return fat > 70 ? say('Honestly? Pretty wiped out.', 'Tired. I could use rest soon.', 'Tired. Long day.', 'Tired.') : d.stats.mood < 40 ? say('Not great, to be honest. Frustrated.', 'Could be better.', 'Annoyed.', 'Meh.') : say('Doing good, thanks for asking!', 'All good, thank you.', 'Fine.', 'Fine.'); }
  if (RX.where.test(q)) { const c = tr ? cityNear(tr.pos) : d.home; return say(`I'm ${tr?.status === 'driving' ? 'rolling near' : 'at'} ${c}.`, `Current location: near ${c}.`, `Near ${c}.`, `${c}.`); }
  if (RX.eta.test(q)) { if (!L) return say('No load right now. Ready when you are!', 'No active load.', 'Nothing to deliver. Find me a load.', 'No load.'); const target = tr.leg === 'pu' ? L.o : L.d; const mi = tr.route ? Math.max(0, tr.route.miles - tr.prog) : 0; return say(`About ${Math.round(mi)} miles to ${target}. ETA around ${fmtLocal(S.t + mi / 52 * 60, target)} if traffic's OK.`, `${Math.round(mi)} mi to ${target}. ETA ${fmtLocal(S.t + mi / 52 * 60, target)}.`, `${Math.round(mi)} miles. I'll get there.`, `${Math.round(mi)} mi.`); }
  if (RX.hos.test(q)) { const l = hosLeft(d.hos, S.t); return say(`I've got ${l.drive.toFixed(1)}h drive, ${l.window.toFixed(1)}h on my 14, break due in ${l.breakIn.toFixed(1)}h, ${l.cycle.toFixed(0)}h on my 70.`, `Drive ${l.drive.toFixed(1)}h · window ${l.window.toFixed(1)}h · break in ${l.breakIn.toFixed(1)}h · cycle ${l.cycle.toFixed(0)}h.`, `${l.drive.toFixed(1)} hours left. Plan accordingly.`, `${l.drive.toFixed(1)}h.`); }
  if (RX.status.test(q)) return say(`${statusText(S, tr, L)}. All good otherwise!`, statusText(S, tr, L) + '.', statusText(S, tr, L) + '.', statusText(S, tr, L) + '.');
  if (RX.next.test(q)) { const nx = tr?.plan[0] ? S.loads[tr.plan[0]] : null; return nx ? say(`Next is ${nx.id}: ${nx.o} → ${nx.d}, pickup ${fmtWindow(nx.pu[0], nx.pu[1], nx.o)}. Looks good.`, `Next: ${nx.id} ${nx.o} → ${nx.d}.`, `${nx.o} to ${nx.d}. It better pay.`, `${nx.id}.`) : say('Nothing planned after this one yet. Let me know!', 'No next load scheduled.', 'You haven\'t planned my next load yet.', 'Nothing next.'); }
  if (RX.home.test(q)) return d.homeReq ? say(`I need to be home by ${fmtLocal(d.homeReq.by, d.home)}.`, `Home time needed by ${fmtLocal(d.homeReq.by, d.home)}.`, 'You know I need home time. Plan it.', 'Need home.') : say(`I'm good for now. Home is ${d.home}.`, `No home time request at the moment.`, 'I\'ll tell you when.', 'Not now.');
  if (RX.fuel.test(q)) return say(`Tank's around ${Math.round(tr?.fuelPct ?? 60)}%.`, `Fuel ${Math.round(tr?.fuelPct ?? 60)}%.`, `${Math.round(tr?.fuelPct ?? 60)}%. I'll handle fuel.`, `${Math.round(tr?.fuelPct ?? 60)}%.`);
  if (RX.bol.test(q)) { const has = L && S.docs.some(x => x.loadId === L.id && (x.type === 'bol' || x.type === 'pod')); return has ? say('Already scanned it, check Documents.', 'Scanned and uploaded to Documents.', 'Already sent.', 'Sent.') : say('Nothing to send yet; no paperwork until pickup.', 'No BOL yet: not loaded.', 'Not loaded yet.', 'No paperwork yet.'); }
  if (RX.greet.test(q) || polite) return say(`Hey! What's up?`, 'Go ahead, dispatch.', 'Yeah?', 'Yes?');
  return say(pick(['Copy that.', '10-4, got it.', 'Will do.']), pick(['Copy.', 'Understood.']), pick(['OK.', 'Sure.', 'Whatever you say.']), 'OK.');
}
const cityNear = pos => { let b = null, bd = 1e9; for (const c in CITIES) { const dd = (CITIES[c][0] - pos[0]) ** 2 + (CITIES[c][1] - pos[1]) ** 2; if (dd < bd) { bd = dd; b = c; } } return b + ', ' + CITIES[b][2]; };
const statusText = (S, tr, L) => !tr ? 'No truck' : tr.hold && tr.hold.until > S.t ? `On hold: ${tr.hold.reason}` : tr.status === 'driving' ? `Driving to ${tr.leg === 'pu' ? L?.o : L?.d}` : tr.status === 'at_pu' ? `At the shipper in ${L?.o}` : tr.status === 'at_del' ? `At the receiver in ${L?.d}` : tr.status === 'rest' ? 'On my 10-hour break' : 'Empty and ready';

function brokerBrain(S, th, q, api, f) {
  const bi = th.brokerIdx, B = BROKERS[bi], fn = firstName(B.contact), rel = S.brokerRel[bi];
  const id = loadIdIn(q) || th.ref?.loadId; const L = id ? S.loads[id] : null;
  if (L && L.br === bi) th.ref = { ...th.ref, loadId: L.id };
  if (RX.insult.test(q)) { rel.trust = clamp(rel.trust - 12); record(S, { type: 'insult_broker', br: bi }); f.sentiment = 'insulted'; return `${fn}: I don't appreciate that tone. We're done here.`; }
  if (RX.polite.test(q)) rel.trust = clamp(rel.trust + 0.5);
  if (id && (!L || L.br !== bi)) return L ? `${fn}: ${id} isn't one of ours. Check with ${BROKERS[L.br].name}.` : `${fn}: ${id} is covered already, sorry.`;
  const mine = L && L.st !== 'posted' && L.st !== 'gone';
  if (L && L.st === 'gone') return `${fn}: Sorry, ${L.id} just got covered by another carrier.`;
  const amt = money$(q);
  if (L && L.st === 'posted' && amt && amt > 200) { const r = api.negotiate(L, amt); f.negotiation = r; return r.text; }
  if (L && L.st === 'posted' && RX.book.test(q)) { const r = api.bookAuto(L); f.booking = r; return r.ok ? `${fn}: Booked! Rate confirmation for ${L.id} at ${money(L.rate)} is in your Documents. Truck ${r.unit}.` : `${fn}: I can't book that yet: ${r.msg}`; }
  if (L && mine && RX.appt.test(q)) { const h = hoursIn(q) || 3; const which = /pick ?up/i.test(q) ? 'pu' : 'del'; const r = api.changeAppt(L, which, /earlier/i.test(q) ? -h : h); f.appt = r; return r.ok ? `${fn}: Done. ${which === 'pu' ? 'Pickup' : 'Delivery'} is now ${fmtWindow(L[which][0], L[which][1], which === 'pu' ? L.o : L.d)}. Updated rate con sent.` : `${fn}: ${r.msg}`; }
  if (L && mine && (RX.detention.test(q) || RX.layover.test(q) || RX.tonu.test(q))) { const kind = RX.tonu.test(q) ? 'tonu' : RX.layover.test(q) ? 'layover' : 'detention'; const r = api.requestAccessorial(L, kind); f.accessorial = r; return `${fn}: ${r.msg}`; }
  if (RX.terms.test(q)) return `${fn}: We pay net ${B.days}. Quick pay is ${B.quick}% within 2 business days with clean POD.`;
  if (L && RX.reqs.test(q)) return `${fn}: ${L.cm}, ${L.wt.toLocaleString()} lb, ${L.pieces} pieces on ${L.eq}${L.temp != null ? ` at ${L.temp}°F` : ''}. ${L.reqs.join('. ')}. Shipper hours ${L.shipper.hours}.`;
  if (L && L.st === 'posted' && (RX.avail.test(q) || RX.rate.test(q))) return `${fn}: ${L.id} ${L.o} → ${L.d} is open at ${money(L.rate)}. ${B.style === 'tough' ? 'Rate is pretty firm.' : 'Make me an offer.'}`;
  if (RX.avail.test(q)) { const ls = Object.values(S.loads).filter(x => x.br === bi && x.st === 'posted').slice(0, 3); return ls.length ? `${fn}: I have ${ls.map(x => `${x.id} ${x.o} → ${x.d} (${x.eq}, ${money(x.rate)})`).join('; ')}.` : `${fn}: Nothing open right now. Check back this afternoon.`; }
  if (mine && RX.status.test(q)) return `${fn}: ${L.id} shows ${L.st.replace('_', ' ')} on our end.`;
  if (RX.greet.test(q)) return `${fn}: Hi, ${fn} at ${B.name}. What can I do for you?`;
  return `${fn}: ${pick(['Got it. Anything else on your end?', 'Understood.', 'OK, let me know if you need anything on a load.'])}`;
}

function managerBrain(S, q, f) {
  const C = COMPANIES.find(c => c.id === S.company.id), M = C.mgr, fn = firstName(M.name), tg = S.mgr.targets, w = S.week;
  if (RX.insult.test(q)) { S.mgr.trust = clamp(S.mgr.trust - 15); record(S, { type: 'insult_manager' }); return `${fn}: That's completely unacceptable. This is going in your file.`; }
  if (/\b(target|goal|how am i|performance|doing)\b/i.test(q)) return `${fn}: This week: gross ${money(w.gross)} of ${money(tg.gross)} target, on-time ${w.deliveries ? Math.round(w.ontime / w.deliveries * 100) : 0}% (target ${tg.ontime}%), avg ${w.miles ? '$' + (w.gross / w.miles).toFixed(2) : '–'}/mi. ${S.mgr.trust >= 60 ? 'Keep it up.' : 'I need to see improvement.'}`;
  if (RX.advice.test(q)) return `${fn}: ${pick(['Plan the next load before the current one delivers.', 'Watch deadhead. Empty miles kill margin.', 'Tell brokers about delays early. They forgive delays, not surprises.', 'Take care of your drivers and they\'ll take care of you.', 'Never book without checking HOS.'])}`;
  if (/\b(sorry|apolog)/i.test(q)) { S.mgr.trust = clamp(S.mgr.trust + 1); return `${fn}: Thanks for owning it. Learn from it and move on.`; }
  if (RX.greet.test(q)) return `${fn}: Morning. What do you need?`;
  return `${fn}: ${M.style === 'demanding' ? 'Keep me posted. And hit your numbers.' : M.style === 'supportive' ? 'Thanks for the update. Ask if you need help.' : 'Noted.'}`;
}
function teamBrain(S, q, f) {
  const who = pick(['Carlos (Dispatcher)', 'Ashley (Senior Dispatcher)', 'Dev (Dispatcher)']);
  if (RX.market.test(q)) return `${who}: Market's ${S.market.cond} today. ${S.market.cond === 'tight' ? 'Brokers are paying up, so counter higher.' : S.market.cond === 'soft' ? 'Lots of trucks, rates are weak. Don\'t sit empty too long.' : 'Pretty normal. Midwest outbound is decent.'}`;
  if (RX.advice.test(q)) return `${who}: ${pick(['Always ask brokers about detention terms before booking.', 'Book the reload before you deliver. Saves hours.', 'If a rate looks way too good, verify the broker.', 'Check the delivery city: some markets are hard to get out of.'])}`;
  return `${who}: ${pick(['👍', 'Copy.', 'Haha, same here today.', 'Let me know if you need a hand.'])}`;
}
function facilityBrain(S, th, q, f) {
  const L = S.loads[th.ref?.loadId]; const fac = th.kind === 'shipper' ? L?.shipper : L?.receiver;
  if (!L) return 'Shipping office: How can we help?';
  if (RX.reqs.test(q) || /\bhours\b/i.test(q)) return `${fac.name}: Our hours are ${fac.hours} local. ${th.kind === 'shipper' ? 'Bring your PU# ' + L.puNo + '.' : 'Appointment is required.'}`;
  if (RX.ready.test(q)) return th.kind === 'shipper' ? `${fac.name}: ${L.st === 'at_pu' ? 'We\'re working on it; door assignment soon.' : 'Order is scheduled for your appointment window.'}` : `${fac.name}: We'll unload in order of appointment.`;
  return `${fac.name}: ${pick(['Please have your driver check in at the guard shack.', 'OK. Anything else?'])}`;
}
function shopBrain(S, th, q, f) {
  const tr = S.trucks.find(t => t.id === th.ref?.truckId);
  if (tr?.hold && tr.hold.until > S.t) return `Service desk: Truck ${tr.unit} should be ready around ${fmtCT(tr.hold.until)} CT.`;
  return `Service desk: Truck ${tr?.unit || ''} is done and released.`;
}

// ---------- Claude provider (phrasing only) ----------
export async function aiPhrase(S, th, userText, draft, facts) {
  if (!AI.sample || AI.mode !== 'claude') return null;
  const ctx = describeContext(S, th);
  const prompt = `You are role-playing a character in "DispatchSim", a fictional US truck-dispatch training simulator. Stay in character.
CHARACTER: ${ctx.persona}
GOALS: ${ctx.goals}
RECENT CONVERSATION (oldest first): ${JSON.stringify(th.msgs.slice(-10).map(m => ({ from: m.from === 'me' ? 'dispatcher' : 'you', text: m.text })))}
CHARACTER MEMORY: ${JSON.stringify(ctx.memory)}
SIMULATION FACTS (authoritative): ${JSON.stringify(ctx.facts)}
ENGINE OUTCOME for this message (authoritative, you must not contradict or add to it): ${JSON.stringify(facts)}
SCRIPTED DRAFT REPLY: ${JSON.stringify(draft)}
The dispatcher just wrote: ${JSON.stringify(userText)}
Rules: Write the character's reply in natural ${S.cfg.commLang === 'en' ? 'American English' : 'English'} trucking style, max 60 words. Keep every number, ID, time, rate and decision from the draft and facts exactly. Never claim a booking, payment, repair, rate change or schedule change that is not in the ENGINE OUTCOME or FACTS. Answer only with JSON: {"reply": string}`;
  try { const r = await AI.sample.json(prompt, { modelTier: 'quick', cache: false }); AI.lastError = null; return typeof r?.reply === 'string' && r.reply.trim() ? r.reply.trim().slice(0, 600) : null; }
  catch (e) { AI.lastError = e?.code || 'error'; if (e?.code === 'not_granted') AI.mode = 'offline'; return null; }
}
export function describeContext(S, th) {
  if (th.kind === 'driver') { const d = driverOf(S, th.driverId), tr = truckOfDriver(S, d), L = tr?.cur ? S.loads[tr.cur] : null; return { persona: `${d.name}, ${d.age}, truck driver with ${d.exp} years experience. Personality: ${d.pers.join(', ')}. Communication voice: ${voice(d)}. Home: ${d.home}. Family: ${d.family}. Current feelings (0-100): mood ${Math.round(d.stats.mood)}, fatigue ${Math.round(d.stats.fatigue)}, stress ${Math.round(d.stats.stress)}, trust in dispatcher ${Math.round(d.stats.trust)}, relationship ${Math.round(d.stats.rel)}. Drivers refuse unsafe or illegal instructions.`, goals: ROLES.driver.goals.join('; '), memory: d.mem.slice(0, 8).map(m => m.text), facts: { truck: tr?.unit, status: statusText(S, tr, L), load: L ? `${L.id} ${L.o}→${L.d}` : null, hos: hosLeft(d.hos, S.t) } }; }
  if (th.kind === 'broker') { const B = BROKERS[th.brokerIdx]; const L = S.loads[th.ref?.loadId]; return { persona: `${B.contact}, freight broker at ${B.name} (fictional). Negotiation style: ${B.style}. ${B.style === 'shady' ? 'Slightly evasive.' : ''}`, goals: ROLES.broker.goals.join('; '), memory: th.mem.slice(0, 6), facts: L ? { load: L.id, lane: `${L.o}→${L.d}`, rate: L.rate, status: L.st, pickup: fmtWindow(L.pu[0], L.pu[1], L.o), delivery: fmtWindow(L.del[0], L.del[1], L.d) } : {} }; }
  if (th.kind === 'manager') { const C = COMPANIES.find(c => c.id === S.company.id); return { persona: `${C.mgr.name}, ${C.mgr.title} at ${C.name} (fictional). Style: ${C.mgr.style}.`, goals: ROLES.manager.goals.join('; '), memory: th.mem.slice(0, 6), facts: { week: S.week, targets: S.mgr.targets, trust: S.mgr.trust, warnings: S.mgr.warnings } }; }
  return { persona: th.name, goals: (ROLES[th.kind] || ROLES.team).goals.join('; '), memory: th.mem.slice(0, 4), facts: {} };
}
