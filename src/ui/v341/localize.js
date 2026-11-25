// Ported verbatim from the DispatchSim 3.4.1 single-file build (hand-written there, not in source).
// Phase 0: behaviour frozen as shipped. Do not refactor here; 4.0 replaces these in later phases.
// Live translation uses an unofficial Google endpoint (translate.googleapis.com, client=gtx): no key, no SLA.
import { getLang } from '../../i18n/index.js';
export var dsTranslationCache = /* @__PURE__ */ new Map(), dsTranslationPending = /* @__PURE__ */ new Map(), dsTranslationQueue = [], dsTranslationActive = 0;
export var dsLocalUK = { "Copy that.": "\u0417\u0440\u043E\u0437\u0443\u043C\u0456\u0432.", "Copy.": "\u041F\u0440\u0438\u0439\u043D\u044F\u0432.", "Understood.": "\u0417\u0440\u043E\u0437\u0443\u043C\u0456\u0432.", "OK.": "\u0414\u043E\u0431\u0440\u0435.", "Will do.": "\u0417\u0440\u043E\u0431\u043B\u044E.", "10-4, got it.": "\u041F\u0440\u0438\u0439\u043D\u044F\u0432, \u0437\u0440\u043E\u0437\u0443\u043C\u0456\u0432.", "No active load.": "\u041D\u0435\u043C\u0430\u0454 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u0430\u043D\u0442\u0430\u0436\u0443.", "No load.": "\u041D\u0435\u043C\u0430\u0454 \u0432\u0430\u043D\u0442\u0430\u0436\u0443.", "No next load scheduled.": "\u041D\u0430\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u0432\u0430\u043D\u0442\u0430\u0436 \u0449\u0435 \u043D\u0435 \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E.", "Nothing next.": "\u0414\u0430\u043B\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E.", "Already sent.": "\u0412\u0436\u0435 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0432.", "Sent.": "\u041D\u0430\u0434\u0456\u0441\u043B\u0430\u0432.", "No paperwork yet.": "\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454.", "Online": "\u041D\u0430 \u0437\u0432\u2019\u044F\u0437\u043A\u0443", "After hours": "\u041D\u0435\u0440\u043E\u0431\u043E\u0447\u0438\u0439 \u0447\u0430\u0441", "Not responding": "\u041D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454", "Driving \u2013 replies at next stop": "\u0417\u0430 \u043A\u0435\u0440\u043C\u043E\u043C \u2014 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0441\u0442\u044C \u043D\u0430 \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u0456\u0439 \u0437\u0443\u043F\u0438\u043D\u0446\u0456", "Sleeping (sleeper berth)": "\u0421\u043F\u0438\u0442\u044C \u0443 \u043A\u0430\u0431\u0456\u043D\u0456", "All": "\u0423\u0441\u0456", "Drivers": "\u0412\u043E\u0434\u0456\u0457", "Brokers": "\u0411\u0440\u043E\u043A\u0435\u0440\u0438", "Manager": "\u041C\u0435\u043D\u0435\u0434\u0436\u0435\u0440", "Team": "\u041A\u043E\u043C\u0430\u043D\u0434\u0430", "Shippers/Receivers": "\u0412\u0456\u0434\u043F\u0440\u0430\u0432\u043D\u0438\u043A\u0438 / \u043E\u0442\u0440\u0438\u043C\u0443\u0432\u0430\u0447\u0456", "Repair shops": "\u0421\u0422\u041E", "Dispatch team": "\u041A\u043E\u043C\u0430\u043D\u0434\u0430 \u0434\u0438\u0441\u043F\u0435\u0442\u0447\u0435\u0440\u0456\u0432", "No conversations match.": "\u0420\u043E\u0437\u043C\u043E\u0432 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E.", "Quick fuel stop, 20 minutes.": "\u041A\u043E\u0440\u043E\u0442\u043A\u0430 \u0437\u0443\u043F\u0438\u043D\u043A\u0430 \u043D\u0430 \u0437\u0430\u043F\u0440\u0430\u0432\u043A\u0443, 20 \u0445\u0432\u0438\u043B\u0438\u043D.", "Traffic is moving OK.": "\u0420\u0443\u0445 \u043D\u043E\u0440\u043C\u0430\u043B\u044C\u043D\u0438\u0439.", "Scale is open, crossing now.": "\u0412\u0430\u0433\u043E\u0432\u0430 \u0441\u0442\u0430\u043D\u0446\u0456\u044F \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u0430, \u0437\u0430\u0440\u0430\u0437 \u043F\u0440\u043E\u0457\u0436\u0434\u0436\u0430\u044E.", "Rain's picking up out here.": "\u0414\u043E\u0449 \u043F\u043E\u0441\u0438\u043B\u044E\u0454\u0442\u044C\u0441\u044F.", "Grabbing coffee at the next stop.": "\u0412\u0456\u0437\u044C\u043C\u0443 \u043A\u0430\u0432\u0443 \u043D\u0430 \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u0456\u0439 \u0437\u0443\u043F\u0438\u043D\u0446\u0456.", "Empty and ready": "\u041F\u043E\u0440\u043E\u0436\u043D\u0456\u0439, \u0433\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u0440\u043E\u0431\u043E\u0442\u0438", "On my 10-hour break": "\u041D\u0430 10-\u0433\u043E\u0434\u0438\u043D\u043D\u043E\u043C\u0443 \u0432\u0456\u0434\u043F\u043E\u0447\u0438\u043D\u043A\u0443", "Already scanned it, check Documents.": "\u0412\u0436\u0435 \u0432\u0456\u0434\u0441\u043A\u0430\u043D\u0443\u0432\u0430\u0432, \u043F\u0435\u0440\u0435\u0432\u0456\u0440 \u0440\u043E\u0437\u0434\u0456\u043B \xAB\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0438\xBB.", "Hey! What's up?": "\u041F\u0440\u0438\u0432\u0456\u0442! \u0429\u043E \u0442\u0430\u043C?", "Go ahead, dispatch.": "\u0421\u043B\u0443\u0445\u0430\u044E, \u0434\u0438\u0441\u043F\u0435\u0442\u0447\u0435\u0440\u0435.", "No load right now. Ready when you are!": "\u0417\u0430\u0440\u0430\u0437 \u0432\u0430\u043D\u0442\u0430\u0436\u0443 \u043D\u0435\u043C\u0430\u0454. \u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0457\u0445\u0430\u0442\u0438!", "Thanks for the heads up. I'll let the customer know.": "\u0414\u044F\u043A\u0443\u044E \u0437\u0430 \u043F\u043E\u043F\u0435\u0440\u0435\u0434\u0436\u0435\u043D\u043D\u044F. \u041F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u044E \u043A\u043B\u0456\u0454\u043D\u0442\u0430." };
export function dsLocal(text, lang) {
  if (lang !== "uk") return null;
  if (text === "How are you feeling? Do you need rest?") return "\u042F\u043A \u043F\u043E\u0447\u0443\u0432\u0430\u0454\u0448\u0441\u044F? \u0422\u043E\u0431\u0456 \u043F\u043E\u0442\u0440\u0456\u0431\u0435\u043D \u0432\u0456\u0434\u043F\u043E\u0447\u0438\u043D\u043E\u043A?";
  if (text === "Works for me.") return "\u041C\u0435\u043D\u0435 \u0446\u0435 \u0432\u043B\u0430\u0448\u0442\u043E\u0432\u0443\u0454.";
  if (text === "Thank you! Shutting down now. I'll be fresh in 10.") return "\u0414\u044F\u043A\u0443\u044E! \u0417\u0443\u043F\u0438\u043D\u044F\u044E\u0441\u044F \u043D\u0430 \u0432\u0456\u0434\u043F\u043E\u0447\u0438\u043D\u043E\u043A. \u0427\u0435\u0440\u0435\u0437 10 \u0433\u043E\u0434\u0438\u043D \u0431\u0443\u0434\u0443 \u0433\u043E\u0442\u043E\u0432\u0438\u0439.";
  let status = text.match(/^(I am feeling fine\.|I need a break before driving further\.) Available driving before the next limit: ([\d.]+) hours\.$/);
  if (status) return (status[1].startsWith("I am") ? "\u041F\u043E\u0447\u0443\u0432\u0430\u044E\u0441\u044F \u0434\u043E\u0431\u0440\u0435." : "\u041C\u0435\u043D\u0456 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0430 \u043F\u0435\u0440\u0435\u0440\u0432\u0430 \u043F\u0435\u0440\u0435\u0434 \u043F\u043E\u0434\u0430\u043B\u044C\u0448\u0438\u043C \u0432\u043E\u0434\u0456\u043D\u043D\u044F\u043C.") + " \u0414\u043E \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u043E\u0433\u043E \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F \u043C\u043E\u0436\u043D\u0430 \u0457\u0445\u0430\u0442\u0438 \u0449\u0435 " + status[2] + " \u0433\u043E\u0434.";
  if (dsLocalUK[text]) return dsLocalUK[text];
  let rules = [[/^At the receiver in (.+)\.$/, "\u041F\u0440\u0438\u0431\u0443\u0432 \u0434\u043E \u043E\u0442\u0440\u0438\u043C\u0443\u0432\u0430\u0447\u0430 \u0432 $1."], [/^Loaded and rolling to (.+)\. BOL is in Documents\.$/, "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0432\u0441\u044F \u0442\u0430 \u0457\u0434\u0443 \u0434\u043E $1. BOL \u0443 \u0440\u043E\u0437\u0434\u0456\u043B\u0456 \xAB\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0438\xBB."], [/^Empty in (.+)\. POD is signed and uploaded\.( What's next\?)?$/, (m, c, n2) => `\u0420\u043E\u0437\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0432\u0441\u044F \u0432 ${c}. POD \u043F\u0456\u0434\u043F\u0438\u0441\u0430\u043D\u043E \u0442\u0430 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E.${n2 ? " \u0429\u043E \u0434\u0430\u043B\u0456?" : ""}`], [/^Current location: near (.+)\.$/, "\u041F\u043E\u0442\u043E\u0447\u043D\u0435 \u043C\u0456\u0441\u0446\u0435\u0437\u043D\u0430\u0445\u043E\u0434\u0436\u0435\u043D\u043D\u044F: \u0431\u0456\u043B\u044F $1."], [/^Near (.+)\.$/, "\u0411\u0456\u043B\u044F $1."], [/^Fuel (.+)%\.$/, "\u041F\u0430\u043B\u044C\u043D\u0435: $1%."], [/^Driving to (.+)\.?$/, "\u0407\u0434\u0443 \u0434\u043E $1"], [/^At the shipper in (.+), checking in now\.$/, "\u041F\u0440\u0438\u0431\u0443\u0432 \u0434\u043E \u0432\u0456\u0434\u043F\u0440\u0430\u0432\u043D\u0438\u043A\u0430 \u0432 $1, \u0437\u0430\u0440\u0430\u0437 \u0440\u0435\u0454\u0441\u0442\u0440\u0443\u044E\u0441\u044F."], [/^Heading to (.+) for (DS-\d+)\. (\d+) miles deadhead\. Pickup (.+)\.$/, "\u0407\u0434\u0443 \u0434\u043E $1 \u0437\u0430 \u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043C $2. $3 \u043C\u0438\u043B\u044C \u043F\u043E\u0440\u043E\u0436\u043D\u044C\u043E\u0433\u043E \u043F\u0440\u043E\u0431\u0456\u0433\u0443. \u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F: $4."], [/^Hi, (.+) here\. Truck (.+) \((.+)\) is empty in (.+)\.$/, "\u041F\u0440\u0438\u0432\u0456\u0442, \u0446\u0435 $1. \u0412\u0430\u043D\u0442\u0430\u0436\u0456\u0432\u043A\u0430 $2 ($3) \u043F\u043E\u0440\u043E\u0436\u043D\u044F \u0432 $4."], [/^Morning dispatch\. Truck (.+) is fueled and ready in (.+)\. 53' (.+)\. What do we have\?$/, "\u0414\u043E\u0431\u0440\u043E\u0433\u043E \u0440\u0430\u043D\u043A\u0443, \u0434\u0438\u0441\u043F\u0435\u0442\u0447\u0435\u0440\u0435. \u0412\u0430\u043D\u0442\u0430\u0436\u0456\u0432\u043A\u0430 $1 \u0437\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0430 \u0439 \u0433\u043E\u0442\u043E\u0432\u0430 \u0432 $2. 53-\u0444\u0443\u0442\u043E\u0432\u0438\u0439 $3. \u042F\u043A\u0438\u0439 \u0454 \u0432\u0430\u043D\u0442\u0430\u0436?"]];
  for (let [r, v] of rules) if (r.test(text)) return text.replace(r, v);
  return null;
}
function dsDrain() {
  while (dsTranslationActive < 3 && dsTranslationQueue.length) {
    let job = dsTranslationQueue.shift();
    dsTranslationActive++;
    job().finally(() => {
      dsTranslationActive--;
      dsDrain();
    });
  }
}
export function dsTranslate(text, lang) {
  if (!text || lang === "en" || !/[A-Za-z]/.test(text)) return Promise.resolve(text);
  let key = lang + "\0" + text;
  if (dsTranslationCache.has(key)) return Promise.resolve(dsTranslationCache.get(key));
  let local = dsLocal(text, lang);
  if (local) {
    dsTranslationCache.set(key, local);
    return Promise.resolve(local);
  }
  if (dsTranslationPending.has(key)) return dsTranslationPending.get(key);
  let task = new Promise((resolve) => {
    dsTranslationQueue.push(async () => {
      let result = null;
      try {
        let ctl = new AbortController(), timeout = setTimeout(() => ctl.abort(), 12e3);
        try {
          let target = lang === "zh" ? "zh-CN" : lang;
          let response = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=" + encodeURIComponent(target) + "&dt=t&q=" + encodeURIComponent(text), { signal: ctl.signal });
          if (!response.ok) throw Error("translation");
          let data = await response.json();
          result = data[0].map((x) => x[0] || "").join("");
          if (!result) throw Error("empty");
        } finally {
          clearTimeout(timeout);
        }
      } catch {
      }
      if (result) dsTranslationCache.set(key, result);
      dsTranslationPending.delete(key);
      resolve(result);
    });
  });
  dsTranslationPending.set(key, task);
  dsDrain();
  return task;
}
export function DSLocalized({ text, dual = false }) {
  let lang = getLang(), [attempt, retry] = React.useState(0), [state, setState] = React.useState({});
  let key = lang + "\0" + text;
  let local = dsLocal(text || "", lang);
  React.useEffect(() => {
    if (lang === "en" || !text || local) return;
    let active = true;
    dsTranslate(text, lang).then((value2) => {
      if (active) setState({ key, value: value2, attempt });
    });
    return () => {
      active = false;
    };
  }, [key, attempt]);
  if (lang === "en" || !text || !/[A-Za-z]/.test(text)) return text;
  let value = local || dsTranslationCache.get(key) || (state.key === key && state.attempt === attempt ? state.value : null), failed = state.key === key && state.attempt === attempt && state.value === null && !value;
  let caption = lang === "uk" ? failed ? "\u041F\u0435\u0440\u0435\u043A\u043B\u0430\u0434 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2014 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0438" : "\u041F\u0435\u0440\u0435\u043A\u043B\u0430\u0434\u0430\u0454\u0442\u044C\u0441\u044F\u2026" : failed ? "Translation unavailable \u2014 retry" : "Translating\u2026";
  if (value) return dual ? React.createElement(React.Fragment, null, text, React.createElement("div", { className: "bub-tr", lang }, value)) : value;
  return React.createElement(React.Fragment, null, text, React.createElement("span", { className: "sub", style: { display: "block" } }, failed ? React.createElement("span", { role: "button", tabIndex: 0, onClick: (e) => {
    e.stopPropagation();
    retry((x) => x + 1);
  }, onKeyDown: (e) => {
    if (e.key === "Enter") {
      e.stopPropagation();
      retry((x) => x + 1);
    }
  } }, caption) : caption));
}
