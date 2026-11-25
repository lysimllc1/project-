// Fictional trucking documents with optional discrepancies the player must catch.
import { BROKERS, brokerEmail } from '../data/world.js';
import { uid, chance, pick, money, ri } from './util.js';
import { fmtLocal, fmtWindow, fmtDate } from './time.js';
import { record, notify, driverOf, truckOf, brokerThread, postMsg, ledger } from './core.js';

export const DOC_TYPES = {
  carrier_packet: 'Carrier Packet', ratecon: 'Rate Confirmation', assignment: 'Load Assignment', bol: 'Bill of Lading', pod: 'Proof of Delivery',
  invoice: 'Invoice', detention: 'Detention Request', tonu: 'TONU Request', layover: 'Layover Request', repair: 'Repair Invoice', settlement: 'Driver Settlement',
};
export const ISSUE_LABEL = { rate: 'Incorrect rate', appt: 'Incorrect appointment', signature: 'Missing signature', address: 'Incorrect address', ref: 'Missing reference number', commodity: 'Incorrect commodity', weight: 'Incorrect weight', amount: 'Overcharged amount' };
const ISSUES = { ratecon: ['rate', 'appt', 'address', 'ref', 'commodity', 'weight'], bol: ['weight', 'commodity', 'ref', 'signature', 'address'], pod: ['signature'], repair: ['amount'] };

const issueChance = (S, tier) => S.cfg.mode === 'academy' ? 0.18 : [0, 0.04, 0.12, 0.18, 0.24, 0.28][tier] || 0.2;

function fieldsFor(S, type, L, extra) {
  const B = L ? BROKERS[L.br] : null, mc = L ? 'MC-' + (700000 + L.br * 3517) : '';
  const co = S.company.name;
  switch (type) {
    case 'ratecon': return [
      ['Broker', `${B.name} (${mc})`, 'broker'], ['Broker contact', `${B.contact} · ${B.phone} · ${brokerEmail(B)}`], ['Carrier', `${co} (MC-${S.company.mc})`],
      ['Load #', L.id], ['Reference #', L.ref, 'ref'], ['Shipper', `${L.shipper.name}, ${L.shipper.addr}`, 'address'], ['Pickup window', fmtWindow(L.pu[0], L.pu[1], L.o), 'appt_pu'], ['Pickup #', L.puNo],
      ['Consignee', `${L.receiver.name}, ${L.receiver.addr}`], ['Delivery window', fmtWindow(L.del[0], L.del[1], L.d), 'appt'], ['Equipment', L.eq + (L.temp != null ? ` · ${L.temp}°F continuous` : '')],
      ['Commodity', L.cm, 'commodity'], ['Weight', L.wt.toLocaleString() + ' lb', 'weight'], ['Pieces', String(L.pieces)], ['Requirements', L.reqs.join('; ')],
      ['Linehaul rate (all-in)', money(L.rate), 'rate'], ['Accessorials', 'Detention $50/hr after 2 free hrs (timestamps required) · TONU $150 · Layover $250/day'],
      ['Payment terms', `Net ${B.days} · Quick pay ${B.quick}% fee`], ['Broker signature', B.contact, 'signature'],
    ];
    case 'bol': return [
      ['BOL #', 'BOL-' + L.ref.slice(3)], ['Shipper', `${L.shipper.name}, ${L.shipper.addr}`, 'address'], ['Consignee', `${L.receiver.name}, ${L.receiver.addr}`],
      ['PO / Reference', L.ref, 'ref'], ['Carrier', S.company.name], ['Trailer / Seal', `${extra.trailer} / SL${ri(100000, 999999)}`],
      ['Commodity', L.cm, 'commodity'], ['Pieces', String(L.pieces)], ['Weight', L.wt.toLocaleString() + ' lb', 'weight'], ['Shipper signature', L.shipper.name, 'signature'], ['Driver signature', extra.driver],
    ];
    case 'pod': return [
      ['BOL #', 'BOL-' + L.ref.slice(3)], ['Consignee', `${L.receiver.name}, ${L.receiver.addr}`], ['Delivered', fmtLocal(extra.t, L.d)], ['Pieces received', String(L.pieces)],
      ['Exceptions', extra.exceptions || 'None noted'], ['Receiver signature', 'J. ' + pick(['Martinez', 'Smith', 'Nguyen', 'Johnson', 'Patel']), 'signature'], ['Driver signature', extra.driver],
    ];
    case 'invoice': return [
      ['Invoice #', extra.no], ['Bill to', `${B.name} (${mc})`], ['Load # / Ref', `${L.id} / ${L.ref}`], ['Lane', `${L.o} → ${L.d}`], ['Linehaul', money(L.rate)],
      ...extra.lines.map(([a, b]) => [a, money(b)]), ['Total due', money(extra.total)], ['Terms', extra.quick ? `Quick pay (${B.quick}% fee)` : `Net ${B.days}`], ['Attachments', 'Rate confirmation, signed BOL, signed POD'],
    ];
    case 'detention': case 'layover': case 'tonu': return [
      ['To', `${B.name} – ${B.contact}`], ['Load #', L.id], ['Facility', type === 'tonu' ? L.shipper.name : extra.facility], ['Arrived', extra.arrived || '—'], ['Departed', extra.departed || '—'],
      ['Hours / reason', extra.reason], ['Amount requested', money(extra.amount)], ['Supporting evidence', extra.evidence],
    ];
    default: return [];
  }
}

export function makeDoc(S, type, { L, truckId, driverId, extra = {}, tier = 1, noIssue = false } = {}) {
  const fields = fieldsFor(S, type, L, extra);
  const doc = { id: uid('doc'), type, t: S.t, loadId: L?.id, truckId, driverId, title: `${DOC_TYPES[type]}${L ? ' · ' + L.id : ''}`, fields, issue: null, status: 'info', ver: 1, fictional: true };
  if (ISSUES[type]) {
    doc.status = 'pending';
    if (!noIssue && chance(issueChance(S, tier))) {
      const key = pick(ISSUES[type]); const f = fields.find(x => x[2] === key);
      if (f) {
        const correct = f[1]; let shown = correct;
        if (key === 'rate') shown = money(L.rate - pick([100, 150, 200, 250]));
        if (key === 'appt') shown = fmtWindow(L.del[0] + 1440, L.del[1] + 1440, L.d);
        if (key === 'signature') shown = '';
        if (key === 'address') shown = correct.replace(/\d+/, String(ri(100, 9800)));
        if (key === 'ref') shown = '—';
        if (key === 'commodity') shown = pick(['Frozen seafood', 'Scrap metal', 'Lithium batteries', 'Household goods']);
        if (key === 'weight') shown = (L.wt + pick([-6000, 4000, 9000])).toLocaleString() + ' lb';
        if (key === 'amount') shown = correct;
        f[1] = shown; doc.issue = { key, correct, shown };
      }
    }
  }
  S.docs.unshift(doc); if (S.docs.length > 400) S.docs.length = 400;
  return doc;
}

export function makeRepairDoc(S, tr, amount, what, shop) {
  const over = chance(0.2) ? Math.round(amount * 0.25) : 0;
  const doc = { id: uid('doc'), type: 'repair', t: S.t, truckId: tr.id, title: `Repair Invoice · Truck ${tr.unit}`, fields: [['Shop', shop || 'Interstate Diesel Service (fictional)'], ['Truck', `${tr.unit} ${tr.make}`], ['Work performed', what], ['Parts & labor (estimate approved)', money(amount)], ['Invoice total', money(amount + over), 'amount'], ['Payment', 'Due on release of vehicle']], issue: over ? { key: 'amount', correct: money(amount), shown: money(amount + over), over } : null, status: 'pending', ver: 1, fictional: true };
  S.docs.unshift(doc); return doc;
}

// Player reviews a document: verdict 'approve' or an issue key.
export function reviewDoc(S, docId, verdict) {
  const doc = S.docs.find(d => d.id === docId); if (!doc || doc.status !== 'pending') return { ok: false, msg: 'Document is not awaiting review.' };
  const L = doc.loadId ? S.loads[doc.loadId] : null;
  if (verdict === 'approve') {
    doc.status = 'approved';
    if (doc.issue) { doc.missed = true; record(S, { type: 'doc_review', correct: false, docId, doc: doc.type, loadId: doc.loadId, issue: doc.issue.key }); if (L) (L.docIssues = L.docIssues || []).push({ ...doc.issue, doc: doc.type }); return { ok: true, msg: 'Approved.' }; }
    record(S, { type: 'doc_review', correct: true, docId, doc: doc.type, loadId: doc.loadId }); return { ok: true, msg: 'Approved. The document is correct.' };
  }
  if (doc.issue && doc.issue.key === verdict) {
    doc.status = 'flagged'; doc.fixed = true;
    const f = doc.fields.find(x => x[2] === verdict); if (f) f[1] = doc.issue.correct;
    doc.ver++; record(S, { type: 'doc_review', correct: true, docId, doc: doc.type, loadId: doc.loadId, caught: verdict });
    if (doc.type === 'repair' && doc.issue.over) ledger(S, doc.issue.over, 'repairs', `Repair overcharge refunded (truck ${truckOf(S, doc.truckId)?.unit})`, { truckId: doc.truckId });
    if (L) { const th = brokerThread(S, L.br, L.id); postMsg(S, th.id, 'them', `Good catch on the ${ISSUE_LABEL[verdict].toLowerCase()}. Corrected ${DOC_TYPES[doc.type].toLowerCase()} (v${doc.ver}) attached.`); }
    return { ok: true, msg: `Correct: ${ISSUE_LABEL[verdict]}. A corrected version was issued.` };
  }
  record(S, { type: 'doc_review', correct: false, falseFlag: true, docId, doc: doc.type, loadId: doc.loadId });
  return { ok: false, msg: doc.issue ? `That field is fine. Look again: the problem is elsewhere.` : `No problem found with that field. This document is correct.` };
}
