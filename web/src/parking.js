// The parking page's map: one numbered badge for every place where the car stood in the chosen period.
import L from 'leaflet';

// Badges that would cover each other become one, until the map is closer.
export function clusters(map, places) {
  const put = [];
  for (const p of places) {
    const q = map.latLngToContainerPoint(p.at), near = put.find(o => Math.abs(o.q.x - q.x) < 34 && Math.abs(o.q.y - q.y) < 26);
    if (near) near.list.push(p); else put.push({ p, q, list: [p] });
  }
  return put;
}

export default function parkingMap({ box, card, places, controls, info, picked }) {
  const map = L.map(box, { zoomControl: false, scrollWheelZoom: !L.Browser.mobile, dragging: !L.Browser.mobile, touchZoom: true, zoomSnap: .5 });
  map.attributionControl.setPrefix(false);
  map.fitBounds(L.latLngBounds(places.map(p => p.at)), { padding: [40, 40], maxZoom: 15, animate: false }); controls(map);
  const layer = L.layerGroup().addTo(map); let open = null;
  function draw() {
    layer.clearLayers();
    for (const { p, list } of clusters(map, places)) {
      const on = list.some(x => x.no === open), m = L.marker(p.at, { zIndexOffset: on ? 1000 : -p.no, title: p.place ?? '', icon: L.divIcon({ className: `trip-no${on ? ' on' : ''}`, iconSize: null, html: `<span>${p.no}${list.length > 1 ? `<small>+${list.length - 1}</small>` : ''}</span>` }) });
      m.on('click', () => { if (list.length > 1 && map.getZoom() < 17) map.fitBounds(L.latLngBounds(list.map(x => x.at)), { padding: [60, 60], maxZoom: 17 }); else show(p.no, true); });
      layer.addLayer(m);
    }
  }
  function show(no, byMap, quiet) { // quiet: only mark the place, its details are open in the list
    const p = places.find(x => x.no === no); open = p ? no : null; card.hidden = !p || !!quiet;
    if (p) { card.innerHTML = info(p); card.classList.add('docked', 'pinned'); if (!byMap) map.setView(p.at, Math.max(15, map.getZoom())); }
    draw(); if (byMap) picked(p);
  }
  card.onclick = e => { if (e.target.closest('[data-close]')) show(null); };
  map.on('zoomend resize', draw); draw();
  // New figures for the same places: the part of the map in view stays.
  function update(l) { places = l; draw(); }
  return { show, update, resize() { map.invalidateSize({ pan: false }); }, close() { map.remove(); } };
}
