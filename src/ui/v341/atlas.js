// Ported verbatim from the DispatchSim 3.4.1 single-file build (hand-written there, not in source).
// Phase 0: behaviour frozen as shipped. Do not refactor here; 4.0 replaces these in later phases.
import { getLang } from '../../i18n/index.js';
import { project } from '../../data/geo.js';
import { getS } from '../store.js';
import { go } from '../components.jsx';
import { driverOf } from '../../engine/core.js';
import { truckLegs } from '../../engine/market.js';
import { planTrip } from '../../engine/hos.js';
import { slice } from '../../engine/route.js';
import { fmtClock } from '../../engine/time.js';
import { STATIC } from '../pages/MapView.jsx';
export const DSZones = [["WI", 44.5, -89.5, "Wisconsin", "\u041C\u043E\u043B\u043E\u043A\u043E, \u0441\u0438\u0440", "Dairy, cheese", "Reefer"], ["IA", 42, -93.5, "Iowa", "\u041A\u0443\u043A\u0443\u0440\u0443\u0434\u0437\u0430, \u0441\u043E\u044F, \u0441\u0432\u0438\u043D\u0438\u043D\u0430", "Corn, soybeans, pork", "Hopper / Reefer"], ["IL", 40, -89, "Illinois", "\u041A\u0443\u043A\u0443\u0440\u0443\u0434\u0437\u0430, \u0441\u043E\u044F, \u043F\u0440\u043E\u043C\u0438\u0441\u043B\u043E\u0432\u0456 \u0442\u043E\u0432\u0430\u0440\u0438", "Corn, soybeans, manufactured goods", "Hopper / Dry van"], ["TX", 31, -99, "Texas", "\u041D\u0430\u0444\u0442\u0430, \u043E\u0431\u043B\u0430\u0434\u043D\u0430\u043D\u043D\u044F, \u0431\u0430\u0432\u043E\u0432\u043D\u0430, \u043C\u2019\u044F\u0441\u043E", "Oil, equipment, cotton, meat", "Flatbed / Reefer"], ["CA", 36.5, -119.5, "California", "\u0424\u0440\u0443\u043A\u0442\u0438, \u043E\u0432\u043E\u0447\u0456, \u0433\u043E\u0440\u0456\u0445\u0438", "Fruit, vegetables, nuts", "Reefer / Dry van"], ["FL", 27.8, -81.7, "Florida", "\u0426\u0438\u0442\u0440\u0443\u0441\u043E\u0432\u0456, \u043E\u0432\u043E\u0447\u0456", "Citrus, vegetables", "Reefer"], ["WA", 47.4, -120.5, "Washington", "\u042F\u0431\u043B\u0443\u043A\u0430, \u0432\u0438\u0448\u043D\u0456, \u043A\u0430\u0440\u0442\u043E\u043F\u043B\u044F", "Apples, cherries, potatoes", "Reefer"], ["ID", 44.5, -114.5, "Idaho", "\u041A\u0430\u0440\u0442\u043E\u043F\u043B\u044F", "Potatoes", "Reefer"], ["MI", 43.5, -84.5, "Michigan", "\u0410\u0432\u0442\u043E\u043C\u043E\u0431\u0456\u043B\u0456, \u0437\u0430\u043F\u0447\u0430\u0441\u0442\u0438\u043D\u0438", "Autos, parts", "Auto carrier / Dry van"], ["GA", 32.6, -83.5, "Georgia", "\u041A\u0443\u0440\u044F\u0442\u0438\u043D\u0430, \u0430\u0440\u0430\u0445\u0456\u0441", "Poultry, peanuts", "Reefer / Dry van"], ["NE", 41.5, -99.5, "Nebraska", "\u042F\u043B\u043E\u0432\u0438\u0447\u0438\u043D\u0430, \u043A\u0443\u043A\u0443\u0440\u0443\u0434\u0437\u0430", "Beef, corn", "Reefer / Hopper"], ["LA", 31, -92, "Louisiana", "\u041D\u0430\u0444\u0442\u043E\u0445\u0456\u043C\u0456\u044F", "Petrochemicals", "Tanker / specialized"]];
export function DSHotMap({ onPick, zoom = 1 }) {
  let h = React.createElement, uk = getLang() === "uk";
  return h("g", null, DSZones.map((z) => {
    let [x, y] = project([z[1], z[2]]);
    return h("g", { key: z[0], className: "ds-hotpin", onPointerDown: (e) => e.stopPropagation(), onClick: () => onPick(z[0]), style: { cursor: "pointer" } }, h("circle", { cx: x, cy: y, r: 17 / Math.sqrt(zoom), fill: "#eab66a", opacity: 0.16 }), h("circle", { cx: x, cy: y, r: 4 / Math.sqrt(zoom), fill: "#ffc078" }), h("text", { x: x + 7 / Math.sqrt(zoom), y: y - 5 / Math.sqrt(zoom), fill: "#ffe1ac", fontSize: 11 / Math.sqrt(zoom) }, z[0]), h("title", null, z[3] + " \u2014 " + z[uk ? 4 : 5]));
  }));
}
export function DSZoneGuide({ selected, onPick }) {
  let h = React.createElement, uk = getLang() === "uk", z = DSZones.find((x) => x[0] === selected) || DSZones[0];
  return h("section", { className: "ds-zoneguide" }, h("small", null, "FREIGHT INTELLIGENCE / 01"), h("h2", null, uk ? "\u0413\u0430\u0440\u044F\u0447\u0456 \u0437\u043E\u043D\u0438 \u0432\u0430\u043D\u0442\u0430\u0436\u0456\u0432" : "Freight hot zones"), h("div", { className: "ds-zonechips" }, DSZones.map((x) => h("button", { key: x[0], className: z === x ? "selected" : "", onClick: () => onPick(x[0]) }, x[0]))), h("h3", null, z[3]), h("p", null, z[uk ? 4 : 5]), h("p", { className: "sub" }, z[6]), h("p", { className: "sub" }, uk ? "\u0426\u0435 \u0442\u0438\u043F\u043E\u0432\u0456 \u0432\u0438\u0440\u043E\u0431\u043D\u0438\u0447\u0456 \u0440\u0435\u0433\u0456\u043E\u043D\u0438, \u043D\u0435 \u043F\u043E\u0442\u043E\u0447\u043D\u0456 \u0441\u0442\u0430\u0432\u043A\u0438. \u041F\u0435\u0440\u0435\u0432\u0456\u0440 \u0441\u0435\u0437\u043E\u043D, \u043E\u0431\u043B\u0430\u0434\u043D\u0430\u043D\u043D\u044F, HOS \u0456 \u0437\u0432\u043E\u0440\u043E\u0442\u043D\u0438\u0439 \u0432\u0430\u043D\u0442\u0430\u0436." : "Typical production regions, not live rates. Check season, equipment, HOS and backhaul."));
}
export function DSOffice() {
  let S2 = getS(), h = React.createElement, uk = getLang() === "uk", [zone, setZone] = React.useState("WI");
  return h("section", { className: "ds-command" }, h("div", { className: "ds-commandhead" }, h("div", null, h("small", null, "DISPATCH / OPERATIONS CENTER"), h("h1", null, uk ? "\u0426\u0435\u043D\u0442\u0440 \u0443\u043F\u0440\u0430\u0432\u043B\u0456\u043D\u043D\u044F" : "Command center"), h("p", null, S2.company.name + " \xB7 " + S2.trucks.length + (uk ? " \u0432\u0430\u043D\u0442\u0430\u0436\u0456\u0432\u043E\u043A" : " trucks"))), h("div", { className: "ds-live" }, "\u25CF ", uk ? "\u0421\u0418\u041C\u0423\u041B\u042F\u0426\u0406\u042F" : "SIMULATION")), h("div", { className: "ds-commandgrid" }, h("div", { className: "ds-radar" }, h("svg", { viewBox: "0 0 1000 620" }, h("polygon", { points: STATIC.outline, fill: "#182c36", stroke: "#52727d", strokeWidth: 2 }), STATIC.borders.map((b, i) => h("polyline", { key: i, points: b, fill: "none", stroke: "#344b54" })), STATIC.lakes.map((b, i) => h("polygon", { key: i, points: b, fill: "#0b141c" })), h(DSHotMap, { onPick: setZone }), S2.trucks.map((t2) => {
    let [x, y] = project(t2.pos);
    return h("g", { key: t2.id }, h("circle", { cx: x, cy: y, r: 10, fill: "#4ee2bc", stroke: "#fff" }), h("text", { x: x + 12, y, fill: "#fff", fontSize: 12 }, t2.unit));
  })), h("div", { className: "ds-actions" }, h("button", { onClick: () => go("map") }, uk ? "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u043A\u0430\u0440\u0442\u0443" : "Open map"), h("button", { onClick: () => go("loads") }, uk ? "\u0417\u043D\u0430\u0439\u0442\u0438 \u0432\u0430\u043D\u0442\u0430\u0436" : "Find loads"), h("button", { onClick: () => go("messages") }, uk ? "\u0417\u0432\u2019\u044F\u0437\u043E\u043A" : "Communications"))), h(DSZoneGuide, { selected: zone, onPick: setZone })));
}
export function DSRealMap({ compact = false }) {
  let h = React.createElement, S2 = getS(), uk = getLang() === "uk", el = React.useRef(null), map = React.useRef(null), overlay = React.useRef(null), [ready, R2] = React.useState(false), [error, E] = React.useState(false), [id, I] = React.useState(S2.ui.mapTruck || S2.trucks[0]?.id), [zone, Z] = React.useState("WI"), [hot, H] = React.useState(true);
  let tr = S2.trucks.find((x) => x.id === id) || S2.trucks[0], drv = tr && driverOf(S2, tr.driverId), legs = tr ? truckLegs(S2, tr).legs : [], p = drv && legs.length ? planTrip(drv.hos, S2.t, legs, 50) : null, mi = legs.reduce((a, b) => a + b.miles, 0);
  React.useEffect(() => {
    let alive = true, m;
    let timer = setTimeout(() => {
      if (alive && !map.current) E(true);
    }, 5e3);
    function init() {
      if (!alive || !el.current) return;
      if (typeof window.L?.map !== "function") {
        E(true);
        return;
      }
      let L2 = window.L;
      try {
        m = L2.map(el.current, { scrollWheelZoom: !compact }).setView([39, -98], compact ? 3 : 4);
        L2.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).on("tileerror", () => E(true)).addTo(m);
        map.current = m;
        overlay.current = L2.layerGroup().addTo(m);
        R2(true);
        setTimeout(() => {
          if (alive) m.invalidateSize();
        }, 100);
      } catch (err) {
        console.error("Map initialization", err);
        E(true);
      }
    }
    if (typeof window.L?.map === "function") init();
    else {
      let a = document.getElementById("ds-leaflet");
      if (!a) {
        a = document.createElement("script");
        a.id = "ds-leaflet";
        a.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        document.head.appendChild(a);
      }
      a.addEventListener("load", init);
      a.addEventListener("error", () => alive && E(true));
    }
    return () => {
      alive = false;
      clearTimeout(timer);
      if (m) m.remove();
      map.current = null;
      overlay.current = null;
    };
  }, []);
  React.useEffect(() => {
    if (!ready || !overlay.current) return;
    let L2 = window.L;
    if (typeof L2?.marker !== "function") return;
    try {
      let g = overlay.current;
      g.clearLayers();
      S2.trucks.forEach((x) => {
        if (!x.pos) return;
        L2.marker(x.pos, { icon: L2.divIcon({ className: "ds-truckpin", html: "\u{1F69B}", iconSize: [34, 34] }) }).addTo(g).bindTooltip(String(x.unit)).on("click", () => I(x.id));
      });
      if (hot) DSZones.forEach((z3) => L2.circleMarker([z3[1], z3[2]], { radius: 8, color: "#26755c", fillColor: "#70bf75", fillOpacity: 0.8 }).addTo(g).bindTooltip(z3[3] + ": " + z3[uk ? 4 : 5]).on("click", () => Z(z3[0])));
      if (tr?.route?.pts?.length && tr.route.cum?.length) {
        let pts = slice(tr.route, tr.prog || 0, tr.route.miles).filter((p3) => Array.isArray(p3) && p3.every(Number.isFinite));
        if (pts.length > 1) L2.polyline(pts, { color: "#e36b32", weight: 4, dashArray: "8 6" }).addTo(g);
      }
    } catch (err) {
      console.error("Map overlays", err);
      E(true);
    }
  }, [ready, S2.t, id, hot, uk, tr?.prog, tr?.cur]);
  let z = DSZones.find((x) => x[0] === zone);
  return h("section", { className: "ds-atlas" }, h("div", { className: "ds-atlashead" }, h("div", null, h("small", null, "DISPATCHSIM / ROAD ATLAS"), h("h1", null, uk ? "\u0410\u043C\u0435\u0440\u0438\u043A\u0430 \u0432 \u0440\u0443\u0441\u0456" : "America on the move")), h("button", { className: "btn pri", onClick: () => go(compact ? "map" : "loads") }, uk ? compact ? "\u041F\u043E\u0432\u043D\u0430 \u043A\u0430\u0440\u0442\u0430" : "\u0417\u043D\u0430\u0439\u0442\u0438 \u0432\u0430\u043D\u0442\u0430\u0436" : compact ? "Full map" : "Find freight")), h("div", { className: "ds-atlastools" }, h("select", { value: tr?.id || "", onChange: (e) => I(e.target.value) }, S2.trucks.map((x) => h("option", { key: x.id, value: x.id }, "\u{1F69B} " + x.unit))), h("button", { className: "btn", onClick: () => H(!hot) }, "Hot Zones " + (hot ? "\u2713" : "\u25CB")), h("button", { className: "btn", onClick: () => map.current?.setView([39, -98], 4) }, "USA"), h("button", { className: "btn", onClick: () => tr && map.current?.setView(tr.pos, 9) }, uk ? "\u0414\u043E \u0432\u043E\u0434\u0456\u044F" : "Find driver")), h("div", { className: "ds-atlasgrid" }, h("div", null, h("div", { ref: el, className: "ds-leafmap " + (compact ? "compact" : "") }), error && h("button", { className: "btn", onClick: () => go("offlineMap") }, uk ? "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u043E\u0444\u043B\u0430\u0439\u043D-\u043A\u0430\u0440\u0442\u0443" : "Open offline map"), error && h("p", { className: "sub" }, uk ? "\u041A\u0430\u0440\u0442\u0430 \u043F\u043E\u0442\u0440\u0435\u0431\u0443\u0454 \u0456\u043D\u0442\u0435\u0440\u043D\u0435\u0442\u0443; \u044F\u043A\u0449\u043E \u0442\u0430\u0439\u043B\u0438 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u043B\u0438\u0441\u044C, \u043E\u043D\u043E\u0432\u0438 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443." : "Map needs internet; reload if tiles fail.")), h("aside", { className: "ds-atlasaside" }, h("h2", null, uk ? "\u0420\u0435\u0439\u0441 \u0432\u043E\u0434\u0456\u044F" : "Driver trip"), h("b", null, drv?.name || tr?.unit || "\u2014"), h("div", { className: "ds-tripmetric" }, Math.round(mi) + " mi"), h("p", null, uk ? "\u0417\u0430\u043B\u0438\u0448\u043E\u043A \u0443\u0441\u0456\u0445 \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u0438\u0445 \u0440\u0435\u0439\u0441\u0456\u0432" : "Remaining scheduled miles"), h("div", { className: "ds-tripmetric" }, p ? Math.round((p.end - S2.t) / 6) / 10 + " h" : "\u2014"), h("p", null, uk ? "\u0414\u043E \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0440\u0435\u0439\u0441\u0456\u0432, \u0437 HOS \u0442\u0430 \u043E\u0431\u0441\u043B\u0443\u0433\u043E\u0432\u0443\u0432\u0430\u043D\u043D\u044F\u043C" : "Until completion, including HOS and service"), p && h("p", null, fmtClock(p.end)), h("small", null, uk ? "\u041C\u0430\u0440\u0448\u0440\u0443\u0442 \u0456 ETA \u2014 \u043E\u0446\u0456\u043D\u043A\u0430 \u0441\u0438\u043C\u0443\u043B\u044F\u0442\u043E\u0440\u0430, \u043D\u0435 \u043D\u0430\u0432\u0456\u0433\u0430\u0446\u0456\u044F." : "Route and ETA are simulation estimates, not navigation."), h("hr"), h("h2", null, "Hot Zones"), h("select", { value: zone, onChange: (e) => {
    Z(e.target.value);
    let a = DSZones.find((x) => x[0] === e.target.value);
    if (a) map.current?.setView([a[1], a[2]], 6);
  } }, DSZones.map((x) => h("option", { key: x[0], value: x[0] }, x[3]))), h("p", null, z?.[uk ? 4 : 5]), h("b", null, z?.[6]))));
}
