// All drives of a period on one map. Every drive has a number; pointing at a route, its number or
// its line in the list shows the details, a click or tap keeps them open.
import L from 'leaflet';
import { edge } from './maps.js';

const NEAR = 9, PLACES = [.5, .32, .68, .18, .82, .41, .59, .08, .92];

export default function trips({ box, card, list, items, controls, blue, dark, brief, full, reveal }) {
  const map = L.map(box, { zoomControl: false, preferCanvas: true, scrollWheelZoom: !L.Browser.mobile, dragging: !L.Browser.mobile, touchZoom: true, zoomSnap: .5 });
  map.attributionControl.setPrefix(false);
  const drawn = items.map((d, i) => ({ i, d, line: d.track.length > 1 ? L.polyline(d.track, { color: blue, weight: 3, opacity: .8, interactive: false }) : null })).filter(x => x.line);
  const all = drawn.reduce((b, x) => b.extend(x.line.getBounds()), L.latLngBounds([]));
  const badges = L.layerGroup(), focusOn = L.layerGroup();
  let shown = '', pinned = false, frame = 0, px = null;

  /* where the routes are on the screen */
  function layout() {
    const o = map.getPixelOrigin().subtract(map._getMapPanePos());
    px = drawn.map(x => ({ x, p: x.d.track.map(q => map.project(q).subtract(o)) }));
  }
  const beside = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
  const at = p => px.filter(({ p: q }) => { for (let i = 1; i < q.length; i++) if (beside(p, q[i - 1], q[i]) <= NEAR) return true; return false; }).map(q => q.x.i);

  /* numbers: on the visible part of each route, moved along it when another number is in the way.
     Where there is no room at all, the number joins its neighbour as "+1" until the map is closer. */
  function place() {
    layout(); badges.clearLayers();
    const size = map.getSize(), view = L.bounds([14, 14], [size.x - 14, size.y - 14]), put = [];
    for (const { x, p } of px) {
      const parts = []; let length = 0;
      for (let i = 1; i < p.length; i++) { const s = L.LineUtil.clipSegment(p[i - 1], p[i], view, false); if (s) { const n = s[0].distanceTo(s[1]); parts.push([s, n]); length += n; } }
      if (!parts.length) continue;
      const along = f => { let left = f * length; for (const [s, n] of parts) { if (left <= n) return n ? s[0].add(s[1].subtract(s[0]).multiplyBy(left / n)) : s[0]; left -= n; } return parts.at(-1)[0][1]; };
      const w = 14 + String(x.i + 1).length * 7, free = q => put.every(b => Math.abs(b.q.x - q.x) > (b.w + w) / 2 + 12 || Math.abs(b.q.y - q.y) > 23);
      const spots = PLACES.map(along), q = spots.find(free);
      if (q) put.push({ q, w, ids: [x.i] });
      else put.reduce((a, b) => b.q.distanceTo(spots[0]) < a.q.distanceTo(spots[0]) ? b : a).ids.push(x.i);
    }
    for (const b of put) {
      const more = b.ids.length - 1;
      const m = L.marker(map.containerPointToLatLng(b.q), { keyboard: false, icon: L.divIcon({ className: 'trip-no', iconSize: null, html: `<span>${b.ids[0] + 1}${more ? `<small>+${more}</small>` : ''}</span>` }) });
      m.on('mouseover', () => { if (!pinned) show(b.ids, b.q); });
      m.on('click', e => { L.DomEvent.stopPropagation(e); show(b.ids, b.q, true); });
      badges.addLayer(m);
    }
  }

  /* details */
  let lit = new Set();
  const mark = () => list.querySelectorAll('[data-trip]').forEach(e => e.classList.toggle('on', lit.has(+e.dataset.trip)));
  function light(ids) {
    const on = lit = new Set(ids);
    for (const x of drawn) { const away = ids.length && !on.has(x.i); x.line.setStyle({ opacity: away ? .22 : .8 }); x.edge?.setStyle({ opacity: away ? .15 : .9 }); }
    focusOn.clearLayers();
    for (const x of drawn) if (on.has(x.i)) {
      const t = x.d.track, o = { interactive: false };
      L.polyline(t, { ...o, color: dark ? '#000' : '#fff', weight: 9, opacity: .9 }).addTo(focusOn); L.polyline(t, { ...o, color: blue, weight: 5 }).addTo(focusOn);
      if (ids.length === 1) { L.circleMarker(t[0], { ...o, radius: 5, color: blue, weight: 3, fillColor: '#fff', fillOpacity: 1 }).addTo(focusOn); L.circleMarker(t.at(-1), { ...o, radius: 7, color: '#fff', weight: 2, fillColor: blue, fillOpacity: 1 }).addTo(focusOn); }
    }
    mark();
  }
  function show(ids, point, pin = false) {
    pinned = pin; if (pin && ids.length === 1) reveal(ids[0]);
    const key = ids.join() + pin;
    if (key !== shown) { shown = key; card.innerHTML = ids.length === 1 ? full(items[ids[0]], ids[0] + 1, pin) : brief(ids.map(i => [items[i], i + 1]), pin); card.hidden = false; card.classList.toggle('pinned', pin); light(ids); }
    if (!point) { card.classList.add('docked'); return; }
    card.classList.remove('docked');
    const s = map.getSize(), w = card.offsetWidth, h = card.offsetHeight, x = point.x + 18 + w < s.x ? point.x + 18 : point.x - 18 - w;
    if (x < 6 || h + 12 > s.y) return card.classList.add('docked'); // no room beside the pointer: along the bottom edge
    card.style.left = x + 'px'; card.style.top = Math.max(6, Math.min(s.y - h - 6, point.y - h / 2)) + 'px';
  }
  function hide() { if (!shown) return; shown = ''; pinned = false; card.hidden = true; light([]); }

  const go = i => { const t = drawn.find(x => x.i === i); if (t) map.fitBounds(t.line.getBounds(), { padding: [36, 36], maxZoom: 15 }); };
  const ofRow = e => { const b = e.target.closest?.('[data-trip]'); return b ? +b.dataset.trip : null; };
  list.addEventListener('pointerover', e => { const i = ofRow(e); if (i !== null && e.pointerType === 'mouse' && !pinned) show([i]); });
  list.addEventListener('pointerleave', () => { if (!pinned) hide(); });
  list.addEventListener('focusin', e => { const i = ofRow(e); if (i !== null && e.target.matches(':focus-visible')) show([i]); });
  list.addEventListener('click', e => { const i = ofRow(e); if (i !== null) { go(i); show([i], null, true); if (drawn.length) box.scrollIntoView({ block: 'nearest' }); } });
  card.addEventListener('click', e => { if (e.target.closest('[data-close]')) hide(); const b = e.target.closest('[data-pick]'); if (b) show([+b.dataset.pick], null, true); });
  const onKey = e => { if (e.key === 'Escape') hide(); };
  document.addEventListener('keydown', onKey);

  if (drawn.length) {
    map.fitBounds(all, { padding: [30, 30], maxZoom: 15, animate: false }); controls(map);
    drawn.forEach(x => { x.edge = edge(map, x.d.track, 6); x.line.addTo(map); }); focusOn.addTo(map); badges.addTo(map); place();
    map.on('moveend zoomend resize', place); map.on('resize', () => { if (pinned) card.classList.add('docked'); }); // its place beside the pointer is gone
    map.on('movestart zoomstart', () => { if (!pinned) hide(); });
    map.on('mousemove', e => {
      if (pinned || L.Browser.mobile || e.originalEvent.target.closest?.('.trip-no,.leaflet-control')) return;
      cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { const ids = at(e.containerPoint); box.classList.toggle('hit', ids.length > 0); if (ids.length) show(ids, e.containerPoint); else hide(); });
    });
    map.on('mouseout', () => { cancelAnimationFrame(frame); if (!pinned) hide(); });
    map.on('click', e => { const ids = at(e.containerPoint); if (ids.length) show(ids, e.containerPoint, true); else hide(); });
  }
  return { mark, resize() { map.invalidateSize({ pan: false }); }, close() { cancelAnimationFrame(frame); document.removeEventListener('keydown', onKey); map.remove(); } };
}
