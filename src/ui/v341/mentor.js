// Ported verbatim from the DispatchSim 3.4.1 single-file build (hand-written there, not in source).
// Phase 0: behaviour frozen as shipped. Do not refactor here; 4.0 replaces these in later phases.
import { getS } from '../store.js';
import { getLang } from '../../i18n/index.js';
import { checkBooking } from '../../engine/market.js';
import { $ } from '../components.jsx';
export function DSMentor({ rows, tr, open }) {
  let S2 = getS(), uk = getLang() === "uk";
  if (!S2.cfg.hints || !["academy", "junior", "sandbox", "professional"].includes(S2.cfg.mode) || !tr) return null;
  let picks = [];
  for (let r of rows.slice().sort((a, b) => b.est.profit / b.est.days - a.est.profit / a.est.days)) {
    if (r.est.profit <= 0) continue;
    try {
      if (checkBooking(S2, r.L, tr).ok) picks.push(r);
    } catch {
    }
    if (picks.length >= 3) break;
  }
  let h = React.createElement;
  return h("section", { className: "ds-mentor" }, h("h2", null, uk ? "\u041D\u0430\u0441\u0442\u0430\u0432\u043D\u0438\u043A \xB7 \u043F\u043B\u0430\u043D \u0432\u0430\u043D\u0442\u0430\u0436\u0456\u0432" : "Mentor \xB7 load plan"), h("p", null, uk ? "\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0456\u0457 \u0432\u0440\u0430\u0445\u043E\u0432\u0443\u044E\u0442\u044C \u043F\u0440\u0438\u0431\u0443\u0442\u043E\u043A, \u043F\u043E\u0440\u043E\u0436\u043D\u0456 \u043C\u0438\u043B\u0456, \u043E\u0431\u043B\u0430\u0434\u043D\u0430\u043D\u043D\u044F \u0442\u0430 HOS." : "Recommendations consider profit, deadhead, equipment and HOS."), !picks.length ? h("p", null, uk ? "\u041D\u0435\u043C\u0430\u0454 \u0432\u0438\u0433\u0456\u0434\u043D\u0438\u0445 \u0441\u0443\u043C\u0456\u0441\u043D\u0438\u0445 \u0432\u0430\u043D\u0442\u0430\u0436\u0456\u0432 \u0443 \u043F\u043E\u0442\u043E\u0447\u043D\u043E\u043C\u0443 \u0441\u043F\u0438\u0441\u043A\u0443. \u0417\u043C\u0456\u043D\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438." : "No profitable feasible loads in this list. Adjust filters.") : picks.map((r, i) => {
    let L2 = r.L, offer = Math.round(L2.rate * 1.08 / 25) * 25;
    return h("article", { key: L2.id }, h("b", null, (i === 0 ? uk ? "\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0443\u044E: " : "Recommended: " : uk ? "\u0410\u043B\u044C\u0442\u0435\u0440\u043D\u0430\u0442\u0438\u0432\u0430: " : "Alternative: ") + L2.o + " \u2192 " + L2.d), h("p", null, (uk ? "\u041E\u0440\u0456\u0454\u043D\u0442\u043E\u0432\u043D\u0438\u0439 \u043F\u0440\u0438\u0431\u0443\u0442\u043E\u043A: " : "Estimated profit: ") + $(r.est.profit) + " \xB7 " + r.dh + " mi deadhead \xB7 $" + r.est.rpmTotal.toFixed(2) + "/mi"), h("p", null, tr.cur || tr.plan.length ? uk ? "\u0412\u0430\u043D\u0442\u0430\u0436 \u043D\u0430 \u043F\u0456\u0441\u043B\u044F \u043F\u043E\u0442\u043E\u0447\u043D\u043E\u0433\u043E \u0440\u0435\u0439\u0441\u0443; \u043F\u0435\u0440\u0435\u0432\u0456\u0440 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0456\u0441\u0442\u044C \u043F\u0435\u0440\u0435\u0434 \u0431\u0440\u043E\u043D\u044E\u0432\u0430\u043D\u043D\u044F\u043C." : "For after the current trip; confirm availability before booking." : uk ? "\u0421\u043F\u0440\u043E\u0431\u0443\u0439 \u0434\u043E\u043C\u043E\u0432\u0438\u0442\u0438\u0441\u044F \u043F\u0440\u043E \u0432\u0438\u0449\u0443 \u0441\u0442\u0430\u0432\u043A\u0443." : "Try negotiating a higher rate."), h("p", null, "Can you do $" + offer + " on this load?"), h("button", { onClick: () => open(L2.id) }, uk ? "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0432\u0430\u043D\u0442\u0430\u0436" : "Open load"));
  }));
}
