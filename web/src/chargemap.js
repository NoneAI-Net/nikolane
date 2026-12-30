// All places where the car was charged in a period, on one map. The larger the circle, the more energy. Pointing at a place,
// or at its line in the list, shows the details; a click or tap keeps them open. The statistics also use it for the places
// where the car was parked: `weight` then gives the size of the circle, and `kind` the look of the numbers.
import L from 'leaflet';
import { clusters } from './parking.js';

export default function chargeMap({ box, card, list, spots, controls, colour, full, brief, reveal, weight = s => s.kwh, kind = 'spot' }) {
  const here = spots.map((s, i) => ({ s, i, no: i + 1, at: [s.lat, s.lon] })).filter(x => x.s.lat !== null), map = here.length ? L.map(box, { zoomControl: false, scrollWheelZoom: !L.Browser.mobile, dragging: !L.Browser.mobile, touchZoom: true, zoomSnap: .5 }) : null;
  const badges = L.layerGroup(), most = Math.max(...spots.map(weight), 1); let shown = '', pinned = false, lit = [];
  const bounds = l => L.latLngBounds(l.map(x => x.at));

  function draw() {
    if (!map) return;
    badges.clearLayers();
    for (const { p, list: l } of clusters(map, here)) {
      const ids = l.map(x => x.i), on = ids.some(i => lit.includes(i));
      const m = L.marker(p.at, { keyboard: false, zIndexOffset: on ? 1000 : -p.no, icon: L.divIcon({ className: `trip-no ${kind}${on ? ' on' : ''}`, iconSize: null, html: `<span>${p.no}${l.length > 1 ? `<small>+${l.length - 1}</small>` : ''}</span>` }) });
      m.on('mouseover', () => { if (!pinned) show(ids, map.latLngToContainerPoint(p.at)); }); m.on('mouseout', () => { if (!pinned) hide(); });
      m.on('click', e => { L.DomEvent.stopPropagation(e); show(ids, map.latLngToContainerPoint(p.at), true); });
      badges.addLayer(m);
    }
  }
  const mark = () => list.querySelectorAll('[data-spot]').forEach(e => e.classList.toggle('on', lit.includes(+e.dataset.spot)));
  // Only the look changes here: a marker replaced under the pointer would report that the pointer has left.
  function light(ids) {
    lit = ids; mark(); if (!map) return;
    for (const x of here) x.circle.setStyle({ fillOpacity: ids.includes(x.i) ? .5 : .22, weight: ids.includes(x.i) ? 3 : 1.5 });
    const parts = clusters(map, here); badges.getLayers().forEach((m, k) => { const on = parts[k]?.list.some(x => ids.includes(x.i)); m.getElement()?.classList.toggle('on', !!on); m.setZIndexOffset(on ? 1000 : -parts[k]?.p.no); });
  }
  function show(ids, point, pin = false) {
    pinned = pin; if (pin && ids.length === 1) reveal(ids[0]);
    const key = ids.join() + pin;
    if (key !== shown) { shown = key; card.innerHTML = ids.length === 1 ? full(spots[ids[0]], ids[0] + 1, pin) : brief(ids.map(i => [spots[i], i]), pin); card.hidden = false; card.classList.toggle('pinned', pin); light(ids); }
    card.classList.toggle('docked', !point); if (!point) return;
    const s = map.getSize(), w = card.offsetWidth, h = card.offsetHeight, x = point.x + 24 + w < s.x ? point.x + 24 : point.x - 24 - w;
    if (x < 6 || h + 12 > s.y) return card.classList.add('docked'); // no room beside the place: along the bottom edge
    card.style.left = x + 'px'; card.style.top = Math.max(6, Math.min(s.y - h - 6, point.y - h / 2)) + 'px';
  }
  function hide() { if (!shown) return; shown = ''; pinned = false; card.hidden = true; light([]); }
  function choose(i) { const x = here.find(x => x.i === i); if (x) map.setView(x.at, Math.max(14, map.getZoom()), { animate: false }); show([i], null, true); }

  const ofRow = e => { const b = e.target.closest?.('[data-spot]'); return b ? +b.dataset.spot : null; };
  list.addEventListener('pointerover', e => { const i = ofRow(e); if (i !== null && e.pointerType === 'mouse' && !pinned) show([i]); });
  list.addEventListener('pointerleave', () => { if (!pinned) hide(); });
  list.addEventListener('focusin', e => { const i = ofRow(e); if (i !== null && e.target.matches(':focus-visible')) show([i]); });
  list.addEventListener('click', e => { const i = ofRow(e); if (i !== null) { choose(i); box?.scrollIntoView({ block: 'nearest' }); } });
  card.addEventListener('click', e => { if (e.target.closest('[data-close]')) hide(); const b = e.target.closest('[data-pick]'); if (b) choose(+b.dataset.pick); });
  const onKey = e => { if (e.key === 'Escape') hide(); };
  document.addEventListener('keydown', onKey);

  if (map) {
    map.attributionControl.setPrefix(false); map.fitBounds(bounds(here), { padding: [44, 44], maxZoom: 14, animate: false }); controls(map);
    for (const x of here) x.circle = L.circleMarker(x.at, { radius: 13 + 19 * Math.sqrt(Math.max(0, weight(x.s)) / most), color: colour, weight: 1.5, fillColor: colour, fillOpacity: .22, interactive: false }).addTo(map);
    badges.addTo(map); draw(); map.on('zoomend resize', draw); map.on('resize', () => { if (pinned) card.classList.add('docked'); }); // its place beside the marker is gone
    map.on('movestart zoomstart', () => { if (!pinned) hide(); }); map.on('click', hide);
  }
  return { mark, resize() { map?.invalidateSize({ pan: false }); }, close() { document.removeEventListener('keydown', onKey); map?.remove(); } };
}
