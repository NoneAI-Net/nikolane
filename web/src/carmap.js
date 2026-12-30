// The moving map: car, driven path, destination, map styles, zoom and "centre on car".
import L from 'leaflet';
import { kinds, baseLayer, fullScreen, OSM } from './maps.js';
import { onward } from './geo.js';
const saved = { get() { try { const v = localStorage.getItem('mapLayer'); return kinds().includes(v) ? v : 'dark'; } catch { return 'dark'; } }, set(v) { try { localStorage.setItem('mapLayer', v); } catch { /* private mode */ } } };
const tool = (name, label, d, extra = '') => `<button data-map="${name}" aria-label="${label}" title="${label}" ${extra}><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg></button>`;
const arrow = '<circle r="14" fill="#1875ec" stroke="white" stroke-width="2"/><path d="M0-10L7 8 0 4-7 8Z" fill="white" stroke="none"/>';
const DEMO = `<svg class="demo" viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="220" fill="#11181d"/><path d="M-10 70L120 40 330 90M40-10L90 230M210-10L190 120 260 230M-10 170L140 150 330 180M130 30L150 230" fill="none" stroke="#2b3740" stroke-width="7"/><path d="M190 0h80v50l-60-10zM20 90l50-8 12 50-55 8z" fill="#16241c"/><path d="M60 215L88 155 142 150 150 112" fill="none" stroke="#3fb6ff" stroke-width="4"/><path d="M150 112L144 82 190 62 215 50 262 44" fill="none" stroke="#e77bff" stroke-width="5" stroke-linejoin="round" opacity=".85"/><circle cx="262" cy="44" r="7" fill="#0a0e12" stroke="#e77bff" stroke-width="3"/><g transform="translate(150 112)">${arrow}</g></svg>`;

export const mapHtml = T => `<div class="ck-map"><div class="mapbox"></div><div class="tools">${tool('in', T.zoomIn, '<path d="M12 5v14M5 12h14"/>')}${tool('out', T.zoomOut, '<path d="M5 12h14"/>')}${tool('layers', T.layers, '<path d="M12 4l9 5-9 5-9-5zM3.500 13.500L12 18l8.500-4.500"/>', 'aria-expanded="false"')}${tool('follow', T.recentre, '<circle cx="12" cy="12" r="6"/><circle class="dot" cx="12" cy="12" r="2"/><path d="M12 2.500V6M12 18v3.500M2.500 12H6M18 12h3.500"/>', 'aria-pressed="true"')}${tool('full', T.fullscreen, '<path class="enter" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="leave" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>', 'class="full"')}</div>
  <div class="layers" role="group" aria-label="${T.layers}" hidden>${kinds().map(k => `<button data-layer="${k}">${T.layer[k]}</button>`).join('')}</div></div>`;

export function initMap(el, env) {
  const mapBox = el.querySelector('.ck-map'), box = mapBox.querySelector('.mapbox');
  if (env.demo) { box.innerHTML = DEMO; return {}; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const map = L.map(box, { zoomControl: false, zoomSnap: .5 }); map.attributionControl.setPrefix(false); map.setView([51, 10], 5);
  const menu = mapBox.querySelector('.layers'), btn = {}; mapBox.querySelectorAll('[data-map]').forEach(b => { btn[b.dataset.map] = b; });
  let tileLayer = null;
  function setLayer(k) {
    tileLayer?.remove(); tileLayer = baseLayer(k).addTo(map); mapBox.dataset.style = k; saved.set(k);
    menu.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.layer === k)));
  }
  // The round map has no room for the line with the sources: it is repeated below it.
  const att = el.querySelector('.att'), credit = map.attributionControl.getContainer(), sources = new MutationObserver(() => { att.textContent = att.title = credit.textContent; });
  if (att) sources.observe(credit, { childList: true, subtree: true, characterData: true });
  setLayer(saved.get());
  const openMenu = v => { menu.hidden = !v; btn.layers.setAttribute('aria-expanded', String(v)); };
  btn.layers.onclick = () => openMenu(menu.hidden);
  menu.onclick = e => { const k = e.target.dataset.layer; if (k) { setLayer(k); openMenu(false); btn.layers.focus({ preventScroll: true }); } };
  mapBox.onkeydown = e => { if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); openMenu(false); btn.layers.focus(); } };
  map.on('click dragstart', () => openMenu(false));
  btn.in.onclick = () => map.zoomIn(1); btn.out.onclick = () => map.zoomOut(1);
  const path = L.polyline([], { color: '#3fb6ff', weight: 4, opacity: .9 }).addTo(map), direct = L.polyline([], { color: '#e77bff', weight: 2, dashArray: '2 8' }).addTo(map);
  // The road ahead lies under the driven way. Without one only the direction is shown, as a dashed line.
  const ahead = L.polyline([], { color: '#e77bff', weight: 6, opacity: .85, attribution: '<a href="https://project-osrm.org" target="_blank" rel="noopener">OSRM</a>' }); let road = null, piece = 0;
  ahead.on('add', () => map.attributionControl.addAttribution(OSM)).on('remove', () => map.attributionControl.removeAttribution(OSM)); // named once, also with other map pictures
  const me = L.marker([0, 0], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'ck-me', iconSize: [40, 40], html: `<svg viewBox="-20 -20 40 40">${arrow}</svg>` }) });
  const goal = L.circleMarker([0, 0], { radius: 8, color: '#e77bff', weight: 3, fillColor: '#0a0e12', fillOpacity: 1, interactive: false });
  // While following, zooming keeps the car in the middle; dragging the map ends following.
  let follow = true, centred = false, zooming = false, at = null, shown = -1;
  const centre = animate => map.setView(at, centred ? map.getZoom() : 15, { animate: animate && centred && !calm.matches });
  const setFollow = v => { follow = v; btn.follow.setAttribute('aria-pressed', String(v)); for (const k of ['touchZoom', 'scrollWheelZoom', 'doubleClickZoom']) map.options[k] = v ? 'center' : true; if (v && at) centre(true); };
  map.on('zoomstart', () => { zooming = true; }).on('zoomend', () => { zooming = false; btn.in.disabled = map.getZoom() >= map.getMaxZoom(); btn.out.disabled = map.getZoom() <= 3; if (follow && at && centred) centre(false); });
  map.on('dragstart', () => setFollow(false));
  btn.follow.onclick = () => setFollow(true); setFollow(true); fullScreen(map, mapBox, btn.full, env.T, 'ck');
  // The room for the map also changes when the lines above and below it come or go.
  const sized = new ResizeObserver(() => { map.invalidateSize({ pan: false }); if (follow && at) centre(false); }); sized.observe(box);
  return {
    update(m) {
      if (m.track.version !== shown) { shown = m.track.version; path.setLatLngs(m.track.points.map(p => [p[0], p[1]])); }
      if (m.at && (!at || at[0] !== m.at[0] || at[1] !== m.at[1])) {
        at = m.at; me.setLatLng(at); if (!map.hasLayer(me)) me.addTo(map);
        if (follow && !zooming) { centre(true); centred = true; }
      }
      if (m.road !== road) { road = m.road; piece = 0; }
      if (m.target) goal.setLatLng(m.target).addTo(map); else goal.remove();
      if (m.target && at && road?.length > 1) {
        const o = onward(road, at, piece); piece = o.i;
        ahead.setLatLngs([o.off < 80 ? at : o.foot, ...road.slice(o.i + 1)]); if (!map.hasLayer(ahead)) ahead.addTo(map).bringToBack(); direct.setLatLngs([]);
      } else { ahead.remove(); direct.setLatLngs(m.target && at ? [at, m.target] : []); }
    },
    frame(F) { const a = me.getElement()?.firstElementChild; if (a) a.style.transform = `rotate(${F.hdg.toFixed(1)}deg)`; },
    close() { sized.disconnect(); sources.disconnect(); map.remove(); },
  };
}
