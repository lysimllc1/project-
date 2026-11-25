// Ported verbatim from the DispatchSim 3.4.1 single-file build (hand-written there, not in source).
// Phase 0: behaviour frozen as shipped. Do not refactor here; 4.0 replaces these in later phases.
import { getLang } from '../../i18n/index.js';
import { AI } from '../../engine/agents.js';
import { act } from '../store.js';
export function V2AISettings() {
  const uk = getLang() === "uk", L2 = (a, b) => uk ? b : a;
  const [url, U] = React.useState(() => sessionStorage.getItem("ds2-url") || (location.protocol === "http:" && location.hostname === "localhost" ? location.origin + "/api/ai" : "")), [token, T2] = React.useState(""), [status, Q] = React.useState(""), [busy2, B] = React.useState(false);
  async function connect() {
    B(true);
    Q("");
    try {
      let u = new URL(url);
      if (u.protocol !== "https:" && !(u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname))) throw Error("HTTPS required");
      if (!token.trim()) throw Error(L2("Enter your private access code", "\u0412\u0432\u0435\u0434\u0456\u0442\u044C \u043F\u0440\u0438\u0432\u0430\u0442\u043D\u0438\u0439 \u043A\u043E\u0434 \u0434\u043E\u0441\u0442\u0443\u043F\u0443"));
      const request = async (prompt, json = false) => {
        let r = await fetch(u.href, { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token.trim() }, body: JSON.stringify({ prompt, json }), signal: AbortSignal.timeout(25e3) });
        if (!r.ok) throw Error("AI server: HTTP " + r.status);
        let d = await r.json();
        if (typeof d.text !== "string") throw Error("Invalid AI response");
        return d.text;
      };
      await request("Reply with OK only.");
      let sample = async (p) => ({ text: await request(p) });
      sample.json = async (p) => JSON.parse(await request(p, true));
      AI.sample = sample;
      AI.mode = "claude";
      AI.lastError = null;
      sessionStorage.setItem("ds2-url", u.href);
      act((s) => {
        s.cfg.ai = "claude";
      });
      Q(L2("Connected. AI replies enabled.", "\u041F\u0456\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E. AI-\u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0456 \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E."));
    } catch (e) {
      Q(String(e.message || e));
    } finally {
      B(false);
    }
  }
  return React.createElement("section", { className: "v2-ai" }, React.createElement("h2", null, L2("AI agents \xB7 private beta", "AI-\u0430\u0433\u0435\u043D\u0442\u0438 \xB7 \u043F\u0440\u0438\u0432\u0430\u0442\u043D\u0430 \u0431\u0435\u0442\u0430")), React.createElement("p", { className: "sub" }, L2("Drivers, brokers, managers, facilities and coach. The simulation remains authoritative. Your AI API key stays on your server.", "\u0412\u043E\u0434\u0456\u0457, \u0431\u0440\u043E\u043A\u0435\u0440\u0438, \u043C\u0435\u043D\u0435\u0434\u0436\u0435\u0440\u0438, \u0441\u043A\u043B\u0430\u0434\u0438 \u0442\u0430 \u0442\u0440\u0435\u043D\u0435\u0440. \u0420\u0456\u0448\u0435\u043D\u043D\u044F \u0432\u0438\u0437\u043D\u0430\u0447\u0430\u0454 \u0441\u0438\u043C\u0443\u043B\u044F\u0442\u043E\u0440. \u041A\u043B\u044E\u0447 AI API \u0437\u0430\u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0456.")), React.createElement("label", null, L2("Server endpoint", "\u0410\u0434\u0440\u0435\u0441\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430"), React.createElement("input", { value: url, onChange: (e) => U(e.target.value), placeholder: "https://your-server.example/api/ai", type: "url" })), React.createElement("label", null, L2("Private access code (not API key)", "\u041F\u0440\u0438\u0432\u0430\u0442\u043D\u0438\u0439 \u043A\u043E\u0434 \u0434\u043E\u0441\u0442\u0443\u043F\u0443 (\u043D\u0435 API-\u043A\u043B\u044E\u0447)"), React.createElement("input", { type: "password", value: token, onChange: (e) => T2(e.target.value), autoComplete: "off" })), React.createElement("div", { className: "row gap" }, React.createElement("button", { className: "btn pri", disabled: busy2, onClick: connect }, busy2 ? "\u2026" : L2("Test & connect", "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0439 \u043F\u0456\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0438")), React.createElement("button", { className: "btn", onClick: () => {
    AI.sample = null;
    AI.mode = "offline";
    act((s) => {
      s.cfg.ai = "offline";
    });
    T2("");
    Q(L2("Offline mode", "\u0420\u0435\u0436\u0438\u043C \u0431\u0435\u0437 AI"));
  } }, L2("Disconnect", "\u0412\u0456\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0438"))), React.createElement("p", { className: "status", role: "status" }, status || L2("AI is optional. Reconnect after reloading the page.", "AI \u043D\u0435\u043E\u0431\u043E\u0432'\u044F\u0437\u043A\u043E\u0432\u0438\u0439. \u041F\u0456\u0441\u043B\u044F \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u043F\u0456\u0434\u043A\u043B\u044E\u0447\u0456\u0442\u044C \u0437\u043D\u043E\u0432\u0443.")));
}
