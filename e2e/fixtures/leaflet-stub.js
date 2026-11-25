// Test double for Leaflet 1.9.4: same API surface DSRealMap uses, records every call in window.__leaflet.
// Like real Leaflet it throws on invalid coordinates. It draws nothing; it is NOT proof that the real map works.
(function () {
  var rec = window.__leaflet = { maps: 0, tileUrls: [], markers: 0, circles: 0, polylines: [], clears: 0, removed: 0 };
  function ll(p) { var a = Array.isArray(p) ? p : [p && p.lat, p && p.lng]; if (!isFinite(a[0]) || !isFinite(a[1]) || Math.abs(a[0]) > 90 || Math.abs(a[1]) > 180) throw new Error('Invalid LatLng object: (' + a[0] + ', ' + a[1] + ')'); return a; }
  function layer(kind) { var o = { addTo: function (g) { if (g && g._items) g._items.push(o); return o; }, bindTooltip: function () { return o; }, on: function () { return o; }, _kind: kind }; return o; }
  window.L = {
    version: '1.9.4-test-stub',
    map: function (el, opts) {
      if (!el || !el.appendChild) throw new Error('Map container not found.');
      rec.maps++; var m = { setView: function (c, z) { ll(c); return m; }, invalidateSize: function () { return m; }, remove: function () { rec.removed++; }, on: function () { return m; } };
      var d = document.createElement('div'); d.className = 'leaflet-container leaflet-stub'; el.appendChild(d); return m;
    },
    tileLayer: function (url) { rec.tileUrls.push(url); return layer('tiles'); },
    layerGroup: function () { var g = layer('group'); g._items = []; g.clearLayers = function () { rec.clears++; g._items = []; return g; }; return g; },
    marker: function (p) { ll(p); rec.markers++; return layer('marker'); },
    divIcon: function (o) { return o; },
    circleMarker: function (p) { ll(p); rec.circles++; return layer('circle'); },
    polyline: function (pts) { pts.forEach(ll); rec.polylines.push(pts.length); return layer('polyline'); }
  };
})();
