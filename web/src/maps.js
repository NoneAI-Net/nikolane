// The map pictures. Everyone chooses a provider in the settings (kept in this browser). Only the chosen
// provider is contacted, plus a stand-in for a style it does not offer.
import L from 'leaflet';

const link = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
export const OSM = '© ' + link('https://www.openstreetmap.org/copyright', 'OpenStreetMap');
const ESRI = 'Powered by ' + link('https://www.esri.com', 'Esri'), SOURCES = `${ESRI} | TomTom, Garmin, FAO, NOAA, USGS, ${OSM}`;
const esri = (name, options) => [`https://server.arcgisonline.com/ArcGIS/rest/services/${name}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, attribution: SOURCES, ...options }];
const osm = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM }];
const satellite = [esri('World_Imagery', { maxNativeZoom: 18, attribution: `${ESRI} | Vantor, Earthstar Geographics, GIS User Community` })];
// OpenStreetMap has no dark pictures: `invert` makes them in the style sheet.
const PICTURES = {
  osm: { standard: [[osm[0], { ...osm[1], className: 'soft' }]], dark: [[osm[0], { ...osm[1], className: 'invert' }]], satellite, terrain: [['https://tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 19, maxNativeZoom: 17, attribution: `${OSM}, ${link('https://opentopomap.org', 'OpenTopoMap')} (CC-BY-SA)` }]] },
  esri: { standard: [esri('World_Street_Map')], dark: [esri('Canvas/World_Dark_Gray_Base', { maxNativeZoom: 16 }), esri('Canvas/World_Dark_Gray_Reference', { maxNativeZoom: 16, attribution: '' })], satellite, terrain: [esri('World_Topo_Map')] },
};
const KINDS = ['dark', 'standard', 'satellite', 'terrain'];
// Pictures of Esri are used only after the administrator has allowed them (see the settings). Without them only Google has satellite pictures.
let esriAllowed = false;
export const allowEsri = v => { esriAllowed = v === true; }, esriOn = () => esriAllowed;
export const providers = () => ['osm', 'esri', 'google'].filter(p => p !== 'esri' || esriAllowed);
export const kinds = () => KINDS.filter(k => k !== 'satellite' || esriAllowed || provider() === 'google');

/* the choice */
let key = null;
const chosen = () => { try { const v = localStorage.getItem('mapProvider'); return providers().includes(v) ? v : 'osm'; } catch { return 'osm'; } };
export const provider = () => { const p = chosen(); return p === 'google' && !key ? 'osm' : p; };
export const setProvider = p => { try { localStorage.setItem('mapProvider', p); } catch { /* private mode */ } };
export const googleKey = () => key;
export function setGoogleKey(k) { if (k !== key) { key = k; sessions.clear(); } }

/* Google Maps: the official Map Tiles API with the owner's own key. Google wants its name and the copyright
   of the visible area on the map, and allows no storing of pictures. */
const G = 'https://tile.googleapis.com', sessions = new Map();
const paint = (featureType, elementType, color) => ({ ...(featureType && { featureType }), elementType, stylers: [{ color }] });
const NIGHT = [paint('', 'geometry', '#1d2329'), paint('', 'labels.text.stroke', '#161b20'), paint('', 'labels.text.fill', '#8b98a5'), paint('administrative.locality', 'labels.text.fill', '#d3dbe3'), paint('poi.park', 'geometry', '#1b2b25'), paint('road', 'geometry', '#343e48'), paint('road', 'geometry.stroke', '#1a2026'), paint('road', 'labels.text.fill', '#a5b1bd'), paint('road.highway', 'geometry', '#4c5a68'), paint('transit', 'geometry', '#29323a'), paint('water', 'geometry', '#0f1a26')];
async function open(kind, k) {
  const lang = document.documentElement.lang || 'en-GB', what = { standard: { mapType: 'roadmap' }, dark: { mapType: 'roadmap', styles: NIGHT }, satellite: { mapType: 'satellite' }, terrain: { mapType: 'terrain', layerTypes: ['layerRoadmap'] } }[kind];
  const r = await fetch(`${G}/v1/createSession?key=${encodeURIComponent(k)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...what, language: lang, region: lang.startsWith('de') ? 'DE' : 'US', scale: 'scaleFactor2x', highDpi: true }), signal: AbortSignal.timeout(12000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.session) throw Object.assign(new Error('google'), { status: r.status, detail: String(d.error?.message ?? '').slice(0, 200) });
  return { token: d.session, until: Number(d.expiry) * 1000 || Date.now() + 864e5 };
}
function session(kind) {
  const id = `${kind} ${document.documentElement.lang}`, old = sessions.get(id);
  if (old && !(old.until < Date.now() + 36e5)) return old.promise;
  const s = { promise: open(kind, key) }; sessions.set(id, s);
  s.promise.then(x => { s.until = x.until; }, () => { if (sessions.get(id) === s) sessions.delete(id); });
  return s.promise;
}
// Asks Google whether a key works, before anyone relies on it.
export const tryGoogle = k => open('standard', k);

const Google = L.GridLayer.extend({
  options: { maxZoom: 21, attribution: '' },
  initialize(kind, failed) { L.setOptions(this, {}); this.kind = kind; this.failed = failed; this.key = key; },
  createTile(c, done) {
    const img = document.createElement('img'); img.alt = '';
    img.onload = () => { this.works = true; done(null, img); };
    img.onerror = () => { done(new Error('tile'), img); if (!this.works) this.giveUp(); };
    session(this.kind).then(s => { img.src = `${G}/v1/2dtiles/${c.z}/${c.x}/${c.y}?session=${encodeURIComponent(s.token)}&key=${encodeURIComponent(this.key)}`; }, () => { done(new Error('session'), img); this.giveUp(); });
    return img;
  },
  giveUp() { if (this._map && !this.gone) { this.gone = true; const map = this._map; setTimeout(() => { if (this._map) { this.remove(); this.failed(map); } }); } },
  onAdd(map) {
    this.name = L.control({ position: 'bottomleft' }); this.name.onAdd = () => { const e = L.DomUtil.create('span', 'gmaps'); e.textContent = 'Google Maps'; return e; }; this.name.addTo(map);
    L.GridLayer.prototype.onAdd.call(this, map); map.on('moveend', this.ask, this); this.ask();
  },
  onRemove(map) { clearTimeout(this.timer); this.timer = null; map.off('moveend', this.ask, this); this.name.remove(); this.credit(map, ''); L.GridLayer.prototype.onRemove.call(this, map); },
  // The copyright belongs to an area; it is asked for again only after leaving that area.
  ask() {
    const map = this._map; if (!map || this.timer) return;
    this.timer = setTimeout(async () => {
      this.timer = null; if (!this._map) return;
      const z = Math.round(map.getZoom()), b = map.getBounds(); if (this.area && this.area.z === z && this.area.b.contains(map.getCenter())) return;
      const area = { z, b }, lim = (v, m) => Math.max(-m, Math.min(m, v)).toFixed(5); this.area = area;
      try {
        const s = await session(this.kind), r = await fetch(`${G}/tile/v1/viewport?session=${encodeURIComponent(s.token)}&key=${encodeURIComponent(this.key)}&zoom=${z}&north=${lim(b.getNorth(), 85)}&south=${lim(b.getSouth(), 85)}&east=${lim(b.getEast(), 179.9)}&west=${lim(b.getWest(), 179.9)}`, { signal: AbortSignal.timeout(12000) }), d = await r.json();
        if (this._map && this.area === area && typeof d.copyright === 'string') this.credit(map, d.copyright.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`));
      } catch { if (this.area === area) this.area = null; }
    }, 700);
  },
  credit(map, text) { if (this.shown) map.attributionControl?.removeAttribution(this.shown); this.shown = text; if (text) map.attributionControl?.addAttribution(text); },
});

// The pictures of one style as a single layer. If Google does not answer, its place is taken by OpenStreetMap.
export function baseLayer(kind, by = provider()) {
  const group = L.layerGroup(), own = p => { for (const [url, options] of PICTURES[p][kind === 'satellite' && !esriAllowed ? 'standard' : kind]) group.addLayer(L.tileLayer(url, options)); };
  if (by === 'google') group.addLayer(new Google(kind, () => { group.clearLayers(); own('osm'); })); else own(by);
  return group;
}
export const isDark = () => getComputedStyle(document.documentElement).colorScheme === 'dark';

/* The buttons on every map outside the Cockpit: zoom, and the choice of the map style. One choice for all these
   maps, kept in this browser; 'auto' follows the light or dark look of the app. (The Cockpit keeps its own.) */
const layerChoice = () => { try { const v = localStorage.getItem('mapStyle'); return kinds().includes(v) ? v : 'auto'; } catch { return 'auto'; } };
// A white line under a route, for satellite pictures only. It is drawn like the route itself: a CSS filter on the
// routes looks the same, but Safari on the iPhone leaves filtered lines behind when the map is moved or zoomed.
export function edge(map, track, weight) {
  const line = L.polyline(track, { color: '#fff', weight, opacity: .9, interactive: false }), set = () => { if (map.photo) line.addTo(map).bringToBack(); else line.remove(); };
  map.on('pictures', set); set(); return line;
}
const LAYERS = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 5-9 5-9-5zM3.5 13.5L12 18l8.5-4.5"/></svg>';

/* One map over the whole screen. Its box moves into a dialog and back again; meanwhile a stand-in keeps its place on
   the page. Where the browser has a real full screen it is used too; iPhones have none for web pages. */
const FULL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path class="enter" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="leave" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
let full = null; // { box, stand, close }
export const isFull = () => !!full, closeFull = () => full?.close();
// What stands on the page for this box: the box itself, or its stand-in while the map fills the screen.
export const onPage = box => full?.box === box ? full.stand : box;
export function fullScreen(map, box, btn, T, look = '') {
  const name = on => { btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? T.exitFull : T.fullscreen); btn.title = on ? T.exitFull : T.fullscreen; };
  // The same part of the world stays in sight: the larger map is closer by `more`, and gives that back at the end.
  let more = 0;
  function resize(move, back) {
    const a = map.getSize(), centre = map.getCenter(), zoom = map.getZoom(); move(); map.resizing = true; map.invalidateSize({ animate: false });
    const b = map.getSize(); if (!back) more = a.x && a.y ? Math.max(0, Math.floor(Math.log2(Math.min(b.x / a.x, b.y / a.y)))) : 0;
    map.setView(centre, back ? zoom - more : zoom + more, { animate: false }); map.resizing = false;
  }
  function open() {
    closeFull(); const dialog = document.createElement('dialog'), room = document.createElement('div'), stand = document.createElement('div');
    dialog.className = `mapfull ${look}`; dialog.setAttribute('aria-label', T.fullscreen); stand.className = box.className; stand.style.height = `${box.offsetHeight}px`; dialog.append(room);
    // On a page a finger scrolls past the map; here it moves the map.
    const extra = ['dragging', 'scrollWheelZoom'].filter(k => !map[k].enabled()); let own = false;
    const left = () => { if (document.fullscreenElement === room) own = true; else if (own) close(); };
    function close(e) {
      if (full?.box !== box) return; full = null; document.removeEventListener('fullscreenchange', left); map.off('unload', close);
      if (document.fullscreenElement === room) document.exitFullscreen().catch(() => {});
      const back = stand.isConnected, over = e?.type === 'unload'; // over: the map itself has ended
      if (!over) extra.forEach(k => map[k].disable());
      if (over) stand.replaceWith(box); else if (back) resize(() => stand.replaceWith(box), true); dialog.close(); dialog.remove(); name(false); if (back && !over) btn.focus({ preventScroll: true });
    }
    full = { box, stand, close }; document.body.append(dialog); dialog.oncancel = e => { e.preventDefault(); close(); };
    resize(() => { box.replaceWith(stand); room.append(box); dialog.showModal(); }); extra.forEach(k => map[k].enable()); name(true); btn.focus({ preventScroll: true });
    map.on('unload', close); document.addEventListener('fullscreenchange', left);
    if (!document.fullscreenElement) room.requestFullscreen?.().then(() => { if (full?.box !== box && document.fullscreenElement === room) document.exitFullscreen().catch(() => {}); }, () => {});
  }
  btn.onclick = () => { if (full?.box === box) full.close(); else open(); }; name(false);
}
// `whole`: with the button for the full screen, on every map that does not fill it already.
export function mapControls(map, T, zoom = true, whole = true) {
  if (zoom) L.control.zoom({ position: 'topright', zoomInTitle: T.ck.zoomIn, zoomOutTitle: T.ck.zoomOut }).addTo(map);
  const control = L.control({ position: 'topright' }), box = L.DomUtil.create('div', `maplayers ${zoom ? 'below' : ''}`);
  // Below the zoom buttons the two buttons continue the same bar; without zoom buttons they stand side by side.
  const big = whole ? `<button type="button" class="layerbtn full">${FULL}</button>` : '';
  box.innerHTML = `${zoom ? '' : big}<button type="button" class="layerbtn" data-layers aria-label="${T.ck.layers}" title="${T.ck.layers}" aria-expanded="false">${LAYERS}</button><div class="layermenu" role="group" aria-label="${T.ck.layers}" hidden>${['auto', ...kinds()].map(k => `<button type="button" data-style="${k}">${k === 'auto' ? T.auto : T.ck.layer[k]}</button>`).join('')}</div>${zoom ? big : ''}`;
  const btn = box.querySelector('[data-layers]'), menu = btn.nextElementSibling; let pictures = null, shown;
  const use = k => {
    shown = k; map.photo = k === 'satellite'; map.fire('pictures');
    pictures?.remove(); pictures = baseLayer(k === 'auto' ? isDark() ? 'dark' : 'standard' : k).addTo(map);
    menu.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === k)));
  };
  const open = v => { menu.hidden = !v; btn.setAttribute('aria-expanded', String(v)); };
  btn.onclick = () => open(menu.hidden);
  menu.onclick = e => { const k = e.target.dataset.style; if (!k) return; try { localStorage.setItem('mapStyle', k); } catch { /* private mode */ } use(k); open(false); btn.focus({ preventScroll: true }); };
  box.onkeydown = e => { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); e.preventDefault(); open(false); btn.focus({ preventScroll: true }); } };
  L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box);
  map.on('click dragstart', () => open(false));
  // The card with the details belongs to the map and comes along.
  if (whole) fullScreen(map, map.getContainer().closest('.tripbox') ?? map.getContainer(), box.querySelector('.full'), T.ck);
  control.onAdd = () => box; control.addTo(map); use(layerChoice());
  return { sync() { if (shown !== layerChoice()) use(layerChoice()); } }; // after a choice made on another map
}
