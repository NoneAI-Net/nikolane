// JSON as a tree in colours: every object and every list can be folded. Returns HTML; docs.js puts it into the page.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const isBox = v => v !== null && typeof v === 'object', size = v => Object.keys(v).length;
export const folds = v => isBox(v) && size(v) > 0;
const kind = v => typeof v === 'string' ? 's' : typeof v === 'number' ? 'd' : 'w';

// `room` is how many lines may be made at once. What does not fit stays folded and empty (data-later) until it is opened.
export function tree(value, count, room = Infinity) { const left = { n: room }; return line(value, null, '', count, left, true); }
export function inside(value, count, room = Infinity) { return lines(value, count, { n: room }); }

function lines(v, count, left) {
  const list = Array.isArray(v), l = Object.entries(v); left.n -= l.length;
  return l.map(([k, x], i) => line(x, list ? null : k, i < l.length - 1 ? ',' : '', count, left, false, k)).join('');
}
function line(v, name, comma, count, left, top, key = '') {
  const head = name === null ? '' : `<span class="n">${esc(JSON.stringify(name))}</span>: `, [a, z] = Array.isArray(v) ? '[]' : '{}';
  if (!isBox(v)) return `<div>${head}<span class="${kind(v)}">${esc(JSON.stringify(v))}</span>${comma}</div>`;
  const n = size(v); if (!n) return `<div>${head}${a}${z}${comma}</div>`;
  const now = top || n <= left.n;
  return `<details data-key="${esc(key)}" ${now ? 'open' : 'data-later'}><summary>${head}${a}<span class="folded">…${z}${comma} <span class="c">${esc(count(n))}</span></span></summary><div class="in">${now ? lines(v, count, left) : ''}</div><div>${z}${comma}</div></details>`;
}

// The keys that lead from the top of a tree to one of its parts.
export function pathOf(part) { const path = []; for (let d = part; d.parentElement.closest('details,.tree').matches('details'); d = d.parentElement.closest('details')) path.unshift(d.dataset.key); return path; }
