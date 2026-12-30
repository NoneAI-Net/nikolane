// Where widgets sit. A layout has one arrangement per kind of screen: l (large), p (phone or tablet upright) and
// s (phone sideways). Each is a list of { t: type, s: style, x, y, w, h, c: colour, f: false without frame },
// or null: then it is arranged automatically from another one. Rows share the height, so all fits one screen.
export const GRID = { l: { cols: 24, rows: 20, max: 40, min: [3, 2] }, p: { cols: 12, rows: 24, max: 48, min: [3, 2] }, s: { cols: 24, rows: 12, max: 24, min: [4, 2] } };
export const SCREENS = Object.keys(GRID);

// The picker keeps the original order in All; filters never change a saved layout.
export const widgetGroups = {
  driving: ['drive', 'speed', 'power', 'heading', 'height'],
  trips: ['map', 'route', 'trip', 'use', 'figures', 'today'],
  vehicle: ['climate', 'tyres', 'status', 'sentry', 'doors', 'cabin', 'parking', 'software', 'day'],
  energy: ['energy', 'charging', 'health', 'lastcharge'],
};
export const initialStyle = (type, screen, first) => type === 'drive' && screen !== 'l' ? 'compact' : first;

const at = (t, s, x, y, w, h) => ({ t, s, x, y, w, h });
export const DEFAULT = {
  bar: true,
  l: [at('drive', 'classic', 0, 0, 12, 11), at('use', 'classic', 0, 11, 12, 4), at('map', 'classic', 12, 0, 12, 15), at('energy', 'classic', 0, 15, 6, 5), at('trip', 'classic', 6, 15, 6, 5), at('climate', 'classic', 12, 15, 6, 5), at('tyres', 'classic', 18, 15, 6, 5)],
  p: [at('drive', 'compact', 0, 0, 12, 6), at('map', 'classic', 0, 6, 12, 10), at('use', 'classic', 0, 16, 12, 4), at('figures', 'classic', 0, 20, 12, 4)],
  s: [at('drive', 'compact', 0, 0, 12, 7), at('figures', 'classic', 0, 7, 12, 5), at('map', 'classic', 12, 0, 12, 7), at('use', 'classic', 12, 7, 12, 5)],
};
// The other built-in layout is drawn as a whole (simpleBoard). These widgets come closest to it: they make its small
// picture in the list and what a copy of it starts with. The server knows it by its number.
export const SIMPLE_ID = -1, SIMPLE = {
  bar: true,
  l: [at('speed', 'ring', 0, 0, 12, 11), at('power', 'bar', 0, 11, 12, 4), at('energy', 'classic', 0, 15, 12, 5), at('route', 'classic', 12, 0, 12, 5), at('map', 'clean', 12, 5, 12, 15)],
  p: [at('speed', 'ring', 0, 0, 12, 7), at('power', 'bar', 0, 7, 12, 3), at('energy', 'classic', 0, 10, 12, 4), at('route', 'classic', 0, 14, 12, 3), at('map', 'clean', 0, 17, 12, 7)],
  s: [at('speed', 'ring', 0, 0, 12, 5), at('power', 'bar', 0, 5, 12, 3), at('energy', 'classic', 0, 8, 12, 4), at('route', 'classic', 12, 0, 12, 4), at('map', 'clean', 12, 4, 12, 8)],
};
// While the car charges, one widget takes the place of the built-in layouts.
export const CHARGE = { l: [at('charging', 'scene', 0, 0, 24, 20)], p: [at('charging', 'scene', 0, 0, 12, 24)], s: [at('charging', 'scene', 0, 0, 24, 12)] };
// The size a widget starts with.
const SIZE = {
  drive: { l: [12, 11], p: [12, 6], s: [12, 7] }, map: { l: [12, 12], p: [12, 9], s: [12, 7] }, use: { l: [12, 4], p: [12, 4], s: [12, 5] },
  speed: { l: [6, 7], p: [6, 5], s: [8, 6] }, power: { l: [6, 5], p: [6, 4], s: [8, 4] }, energy: { l: [6, 5], p: [6, 4], s: [8, 5] },
  route: { l: [9, 4], p: [12, 3], s: [12, 4] }, height: { l: [8, 4], p: [12, 4], s: [8, 5] }, heading: { l: [4, 4], p: [4, 4], s: [5, 5] },
  trip: { l: [6, 5], p: [6, 4], s: [8, 5] }, climate: { l: [6, 5], p: [6, 4], s: [8, 5] }, tyres: { l: [6, 5], p: [6, 4], s: [8, 5] },
  sentry: { l: [6, 5], p: [6, 4], s: [8, 5] }, charging: { l: [6, 5], p: [6, 4], s: [8, 5] }, doors: { l: [6, 6], p: [6, 5], s: [8, 6] }, cabin: { l: [6, 5], p: [6, 4], s: [8, 5] }, parking: { l: [7, 5], p: [12, 4], s: [8, 5] },
  today: { l: [6, 5], p: [6, 4], s: [8, 5] }, software: { l: [6, 5], p: [6, 4], s: [8, 5] }, health: { l: [6, 5], p: [6, 4], s: [8, 5] }, lastcharge: { l: [6, 5], p: [6, 4], s: [8, 5] }, day: { l: [12, 4], p: [12, 4], s: [12, 4] },
  status: { l: [9, 3], p: [12, 3], s: [12, 3] }, figures: { l: [12, 5], p: [12, 4], s: [12, 5] },
};
const DENSE = ['energy', 'trip', 'climate', 'tyres', 'status', 'sentry', 'charging', 'doors', 'cabin', 'parking', 'today', 'software', 'health', 'lastcharge']; // several lines of text
export const minOf = (t, scr) => { const [w, h] = GRID[scr].min; return ['map', 'figures', 'drive', 'use', 'doors', 'software', 'health', 'parking', 'lastcharge'].includes(t) ? [w + 1, h + 1] : DENSE.includes(t) ? [w, h + 1] : [w, h]; };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const bottom = l => Math.max(0, ...l.map(b => b.y + b.h));
export const rowsOf = (list, scr) => Math.max(GRID[scr].rows, bottom(list));

// The free place closest to where the widget is.
function nearest(b, placed, cols, rows) {
  let best = null, dist = Infinity;
  for (let y = 0; y + b.h <= rows; y++) for (let x = 0; x + b.w <= cols; x++) {
    const d = (x - b.x) ** 2 + (y - b.y) ** 2, c = { ...b, x, y };
    if (d < dist && !placed.some(p => hit(p, c))) { best = c; dist = d; }
  }
  return best;
}
// What is left of b when a takes its part, on the side that keeps most of it.
function trim(b, a, [mw, mh]) {
  const r = b.x + b.w, d = b.y + b.h, ar = a.x + a.w, ad = a.y + a.h;
  return [{ ...b, x: ar, w: r - ar }, { ...b, w: a.x - b.x }, { ...b, y: ad, h: d - ad }, { ...b, h: a.y - b.y }].filter(c => c.w >= mw && c.h >= mh).sort((p, q) => q.w * q.h - p.w * p.h)[0] ?? null;
}
/* Gives widget i the new box. Widgets it does not touch stay where they are. The others move to the nearest
   free place (when moving, usually the one just left: they swap) or get smaller. null: there is no room. */
export function settle(list, i, box, scr, resize = false) {
  const { cols } = GRID[scr], rows = rowsOf(list, scr), old = list[i], [mw, mh] = minOf(old.t, scr);
  const w = clamp(box.w ?? old.w, mw, cols), h = clamp(box.h ?? old.h, mh, rows), me = { ...old, w, h, x: clamp(box.x ?? old.x, 0, cols - w), y: clamp(box.y ?? old.y, 0, rows - h) };
  const out = list.slice(); out[i] = me;
  const placed = [me], loose = [];
  list.forEach((b, j) => { if (j !== i) (hit(b, me) ? loose : placed).push(hit(b, me) ? j : b); });
  loose.sort((a, b) => list[b].w * list[b].h - list[a].w * list[a].h);
  if (resize) for (const j of loose.splice(0)) { const c = trim(list[j], me, minOf(list[j].t, scr)); if (c) { out[j] = c; placed.push(c); } else loose.push(j); }
  // Trimmed parts stay inside their old place, so the ones left over cannot be blocked by them unfairly.
  for (const j of loose) {
    let c = nearest(list[j], [...placed, ...loose.filter(k => k !== j && out[k] !== list[k]).map(k => out[k])], cols, rows);
    if (!c && !resize) { c = trim(list[j], me, minOf(list[j].t, scr)); if (c && placed.some(p => p !== me && hit(p, c))) c = null; }
    if (!c) return null;
    out[j] = c; placed.push(c);
  }
  return out;
}
// Adds a widget: in free space if there is any, smaller if needed, otherwise in new rows below.
export function insert(list, item, scr, size) {
  const { cols, max } = GRID[scr], [mw, mh] = minOf(item.t, scr); let [w, h] = size ?? SIZE[item.t][scr];
  for (let ww = w, hh = h; ;) {
    const c = nearest({ ...item, x: 0, y: 0, w: ww, h: hh }, list, cols, rowsOf(list, scr)); if (c) return [...list, c];
    const lw = Math.max(mw, Math.ceil(w / 2)), lh = Math.max(mh, Math.ceil(h / 2)); // not below half its size
    if (ww <= lw && hh <= lh) break;
    ww = Math.max(lw, ww - 1); hh = Math.max(lh, hh - 1);
  }
  const c = nearest({ ...item, x: 0, y: rowsOf(list, scr), w, h }, list, cols, max);
  return c ? [...list, c] : null;
}
// The widgets to show on a kind of screen, arranged from another one if this one has no arrangement.
export function listOf(data, scr) {
  if (data[scr]) return data[scr];
  const from = SCREENS.find(k => data[k]?.length); if (!from) return [];
  return [...data[from]].sort((a, b) => a.y - b.y || a.x - b.x).reduce((l, { t, s, c, f }) => insert(l, { t, s: scr !== 'l' && t === 'drive' && s === 'classic' ? 'compact' : s, ...(c && { c }), ...(f === false && { f }) }, scr) ?? l, []);
}
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Another device may have changed the layout meanwhile. What was not touched here is taken from there.
export function merged(mine, orig, latest) {
  const data = { ...mine.data };
  for (const k of ['bar', ...SCREENS]) if (same(data[k], orig.data[k]) || data[k] === null && !same(latest.data[k], orig.data[k])) data[k] = latest.data[k];
  return { name: mine.name === orig.name ? latest.name : mine.name, data };
}
