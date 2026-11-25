// Ported verbatim from the DispatchSim 3.4.1 single-file build (hand-written there, not in source).
// Phase 0: behaviour frozen as shipped. Do not refactor here; 4.0 replaces these in later phases.
import { getLang } from '../../i18n/index.js';
import { dsPortraits } from './portraits.js';
export function dsRole(th) {
  let k = String(th.kind || "").toLowerCase(), desc = (k + " " + (th.sub || "")).toLowerCase();
  return k === "driver" ? "driver" : k === "broker" ? "broker" : /shipper|receiver|warehouse|customer|mechanic|repair/.test(desc) ? "shipper" : /broker/.test(desc) ? "broker" : "dispatcher";
}
export function DSStage({ th, onDictate }) {
  let [speaking, setSpeaking] = React.useState(false), [err, setErr] = React.useState(""), [listen, setListen] = React.useState(false), [auto, setAuto] = React.useState(false), rec = React.useRef(null), last2 = th.msgs.filter((m) => m.from !== "me").slice(-1)[0], uk = getLang() === "uk";
  let speak = () => {
    if (!last2) return;
    if (!("speechSynthesis" in window)) {
      setErr(uk ? "\u041E\u0437\u0432\u0443\u0447\u043A\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430" : "Speech unavailable");
      return;
    }
    window.speechSynthesis.cancel();
    let u = new SpeechSynthesisUtterance(last2.text);
    u.lang = "en-US";
    u.rate = 0.92;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  };
  React.useEffect(() => {
    setSpeaking(false);
    setErr("");
    setAuto(false);
    return () => {
      window.speechSynthesis?.cancel();
      try {
        rec.current?.abort();
      } catch {
      }
    };
  }, [th.id]);
  React.useEffect(() => {
    if (auto && last2) speak();
  }, [last2?.id]);
  let mic = () => {
    let R2 = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R2) {
      setErr(uk ? "\u0414\u0438\u043A\u0442\u0443\u0432\u0430\u043D\u043D\u044F \u043D\u0435 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u0443\u0454\u0442\u044C\u0441\u044F \u0446\u0438\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u043E\u043C." : "Voice input unavailable in this browser.");
      return;
    }
    try {
      if (listen) {
        rec.current?.stop();
        return;
      }
      let r = new R2();
      rec.current = r;
      r.lang = "en-US";
      r.onstart = () => setListen(true);
      r.onend = () => setListen(false);
      r.onerror = () => {
        setListen(false);
        setErr(uk ? "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0443\u0432\u0456\u043C\u043A\u043D\u0443\u0442\u0438 \u043C\u0456\u043A\u0440\u043E\u0444\u043E\u043D." : "Microphone unavailable.");
      };
      r.onresult = (e) => onDictate(e.results[0][0].transcript);
      r.start();
    } catch (e) {
      setErr(String(e.message || e));
    }
  };
  return React.createElement("section", { className: "ds-stage" }, React.createElement("img", { className: "ds-portrait " + (speaking || th.typing ? "ds-speaking" : ""), src: dsPortraits[dsRole(th)], alt: th.kind || "Contact" }), React.createElement("div", { className: "grow" }, React.createElement("div", { className: "ds-caption" }, speaking ? uk ? "\u0413\u043E\u0432\u043E\u0440\u0438\u0442\u044C" : "Speaking" : th.typing ? uk ? "\u0413\u043E\u0442\u0443\u0454 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u044C" : "Typing" : uk ? "\u041A\u0430\u043D\u0430\u043B \u0437\u0432\u2019\u044F\u0437\u043A\u0443" : "Communication channel"), React.createElement("b", null, th.name), React.createElement("div", { className: "sub" }, th.sub), React.createElement("div", { className: "ds-stage-controls" }, React.createElement("button", { type: "button", className: "btn sm", disabled: !last2, onClick: () => {
    if (speaking) {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
    } else speak();
  } }, speaking ? "\u25A0" : uk ? "\u25B6 \u041E\u0437\u0432\u0443\u0447\u0438\u0442\u0438" : "\u25B6 Listen"), React.createElement("button", { type: "button", className: "btn sm " + (auto ? "on" : ""), onClick: () => setAuto((v) => !v) }, uk ? "\u0410\u0432\u0442\u043E\u0433\u043E\u043B\u043E\u0441" : "Auto voice"), React.createElement("button", { type: "button", className: "btn sm ds-mic " + (listen ? "on" : ""), onClick: mic }, listen ? "\u25A0" : "\u{1F399} " + (uk ? "\u0414\u0438\u043A\u0442\u0443\u0432\u0430\u0442\u0438" : "Dictate"))), err && React.createElement("div", { className: "ds-voice-error" }, err)), React.createElement("img", { className: "ds-self", src: dsPortraits.dispatcher, alt: uk ? "\u0422\u0438 \u2014 \u0434\u0438\u0441\u043F\u0435\u0442\u0447\u0435\u0440" : "You \u2014 dispatcher" }));
}
