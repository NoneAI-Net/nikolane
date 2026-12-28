// The map of the parking page and of the charging page: one numbered badge for every place where the car stood or was
// charged in the chosen period. `kind` gives the look of the numbers, `start` is a view this map had before.
// Without a choice it shows all places. A place that is clicked (`open`) has a card on the map; the place of the record
// that is open beside the map (`lit`) is in the middle. Taking the choice back leads to all places again.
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

// picked: a place was clicked; left: the open record is to be closed; all: the button that takes the choice back
export default function parkingMap({ box, card, all, places, controls, info, picked = () => {}, left = () => {}, kind = '', start = null }) {
  const map = L.map(box, { zoomControl: false, scrollWheelZoom: !L.Browser.mobile, dragging: !L.Browser.mobile, touchZoom: true, zoomSnap: .5 });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), whole = animate => map.fitBounds(L.latLngBounds(places.map(p => p.at)), { padding: [40, 40], maxZoom: 15, animate });
  map.attributionControl.setPrefix(false);
  if (start) map.setView(start.centre, start.zoom, { animate: false }); else whole(false);
  controls(map);
  const layer = L.layerGroup().addTo(map); let open = null, lit = start?.lit ?? null; // lit: { id, no, at }
  const spot = r => r && (places.find(p => p.no === r.no)?.at ?? r.at);
  const badge = (at, no, on, more, title, act) => L.marker(at, { zIndexOffset: on ? 1000 : -no, title, icon: L.divIcon({ className: `trip-no ${kind}${on ? ' on' : ''}`, iconSize: null, html: `<span>${no || '•'}${more ? `<small>+${more}</small>` : ''}</span>` }) }).on('click', act).addTo(layer);
  function draw() {
    layer.clearLayers(); all.hidden = !open && !lit;
    for (const { p, list } of clusters(map, places)) {
      const at = list.find(x => x.no === open) ?? list.find(x => x.no === lit?.no) ?? p, on = at.no === open || at.no === lit?.no;
      badge(at.at, at.no, on, list.length - 1, at.place ?? '', () => {
        if (list.length > 1 && map.getZoom() < 17) map.fitBounds(L.latLngBounds(list.map(x => x.at)), { padding: [60, 60], maxZoom: 17 });
        else if (on) clear(); else { show(p.no); picked(p); }
      });
    }
    if (lit && !places.some(p => p.no === lit.no) && lit.at) badge(lit.at, 0, true, 0, '', clear); // a place beyond the most that are shown
  }
  function show(no) { const p = places.find(x => x.no === no); open = p ? no : null; card.hidden = !p; if (p) card.innerHTML = info(p); draw(); }
  function move() { map.invalidateSize({ pan: false }); const at = spot(lit), animate = !calm.matches; if (at) map.setView(at, Math.max(15, map.getZoom()), { animate }); else whole(animate); }
  // First the card is closed, then the record.
  function clear() { if (open) { show(null); move(); picked(null); } else if (lit) left(); }
  // The record that is open now, or null.
  function choose(r) {
    if (r?.id === lit?.id && String(spot(r)) === String(spot(lit))) { lit = r; return; }
    lit = r; show(null); move(); draw();
  }
  card.classList.add('docked', 'pinned'); card.onclick = e => { if (e.target.closest('[data-close]')) clear(); };
  all.onclick = () => { if (lit) left(); else clear(); };
  map.on('click', clear); map.on('zoomend resize', draw); draw(); if (start?.open) show(start.open);
  // New figures for the same places: the part of the map in view stays.
  function update(l) { places = l; const p = l.find(x => x.no === open); if (p) card.innerHTML = info(p); draw(); }
  const view = () => ({ centre: map.getCenter(), zoom: map.getZoom(), open, lit });
  return { box, update, choose, view, select(no) {
    if (no === open) return;
    show(no);
    if (open) map.setView(spot({ no }), Math.max(15, map.getZoom()), { animate: false });
    else whole(false);
  }, resize() { map.invalidateSize({ pan: false }); }, close() { map.remove(); } };
}
