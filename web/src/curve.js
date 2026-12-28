// Consumption along the trip, as a line or as bars. Values can be read with a finger, the mouse or the arrow keys.
import U from './units.js';
const has = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let nextFill = 0;

// Returns a function that draws a trip (`trip` in the answer of /cockpit) into the box. p: [distance, consumption] in the
// units in use, lo, hi: ends of the value axis, X and Y: from a value to a position, g and tag: the marker and its text.
export default function curve(box, { T, f }, bars) {
  const fill = `ck-energy-${++nextFill}`;
  let picked = null, drawn = '';
  return function draw(trip) {
    const c = trip?.curve, avg = U.use(trip?.useAll), w = Math.round(box.clientWidth), h = Math.round(box.clientHeight), key = JSON.stringify([w, h, c, avg]);
    if (key === drawn) return;
    if (w <= 48 || h <= 27) { drawn = ''; box.replaceChildren(); return; }
    drawn = key;
    const p = (c?.points ?? []).map(([km, v]) => [U.dist(km), U.use(v)]);
    if (p.length < 2) { box.innerHTML = `<p class="none">${T.useSoon(`${f(U.dist(1), U.miles ? 1 : 0)} ${U.distU}`)}</p>`; picked = null; return; }
    const top = Math.max(...p.map(x => x[1]), avg ?? 0), low = Math.min(0, avg ?? 0, ...p.map(x => x[1])), nice = v => [50, 100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000].find(x => x >= v) ?? Math.ceil(v / 1000) * 1000;
    const hi = nice(top), lo = low < 0 ? -nice(-low) : 0, end = p.at(-1)[0] + U.dist(c.step) / 2, L0 = 38, X = v => L0 + (w - L0 - 4) * v / end, Y = v => 8 + (h - 26) * (hi - v) / (hi - lo);
    const line = p.map(x => `${X(x[0]).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join('L'), bw = Math.max(1, (w - L0 - 4) / p.length - 2);
    const shape = bars ? p.map(x => `<rect class="${x[1] < 0 ? 'neg' : 'pos'}" x="${(X(x[0]) - bw / 2).toFixed(1)}" y="${Math.min(Y(0), Y(x[1])).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(Y(x[1]) - Y(0))).toFixed(1)}" rx="${Math.min(2, bw / 3).toFixed(1)}"/>`).join('') : `<path class="area" fill="url(#${fill})" d="M${X(p[0][0]).toFixed(1)} ${Y(0)}L${line}L${X(p.at(-1)[0]).toFixed(1)} ${Y(0)}Z"/>`;
    const divisions = w >= 380 ? 4 : w >= 220 ? 2 : 1;
    const distances = Array.from({ length: divisions - 1 }, (_, i) => end * (i + 1) / divisions);
    const last = p.at(-1);
    box.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="${T.useCurve}">
      <defs><linearGradient id="${fill}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="8" y2="${Y(0)}"><stop class="wash" stop-opacity=".38"/><stop class="wash" offset="1" stop-opacity=".045"/></linearGradient></defs>
      ${[...new Set([lo, 0, hi / 2, hi])].filter(v => v === 0 || Math.abs(Y(v) - Y(0)) > (v === hi / 2 ? 15 : 13)).map(v => `<line class="${v ? 'g' : 'z'}" x1="${L0}" x2="${w}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L0 - 6}" y="${Y(v) + 4}" text-anchor="end">${f(v).replace('-', '−')}</text>`).join('')}
      ${shape}${has(avg) ? `<line class="avg" x1="${L0}" x2="${w}" y1="${Y(avg)}" y2="${Y(avg)}"/>` : ''}${bars ? '' : `<path class="ln" d="M${line}"/>`}
      ${bars ? '' : `<circle class="last" cx="${X(last[0])}" cy="${Y(last[1])}" r="3.5"/>`}
      ${distances.map(d => `<text x="${X(d)}" y="${h - 1}" text-anchor="middle">${f(d, 1)}</text>`).join('')}
      <text x="${L0}" y="${h - 1}">0</text><text x="${w - 2}" y="${h - 1}" text-anchor="end">${f(end, end < 20 ? 1 : 0)} ${U.distU}</text><g visibility="hidden"><line class="pk" y1="6" y2="${h - 18}"/><circle r="4.500"/></g></svg><div class="mark" hidden></div>`;
    const svg = box.firstElementChild, g = svg.querySelector('g'), tag = box.lastElementChild;
    const show = i => { picked = clamp(i, 0, p.length - 1); const [km, v] = p[picked], x = X(km); g.setAttribute('visibility', 'visible'); g.firstElementChild.setAttribute('x1', x); g.firstElementChild.setAttribute('x2', x); g.lastElementChild.setAttribute('cx', x); g.lastElementChild.setAttribute('cy', Y(v)); tag.hidden = false; tag.textContent = `${f(v).replace('-', '−')} ${U.useU} · ${f(km, km < 20 ? 1 : 0)} ${U.distU}`; const half = tag.offsetWidth / 2; tag.style.left = `${clamp(x, half, w - half)}px`; };
    const hide = () => { picked = null; g.setAttribute('visibility', 'hidden'); tag.hidden = true; };
    const near = e => { const km = (e.clientX - svg.getBoundingClientRect().left - L0) / (w - L0 - 4) * end; show(p.reduce((b, x, i) => Math.abs(x[0] - km) < Math.abs(p[b][0] - km) ? i : b, 0)); };
    svg.onpointermove = near; svg.onpointerdown = near; svg.onpointerleave = hide; svg.onblur = hide; svg.onfocus = () => show(picked ?? p.length - 1);
    svg.onkeydown = e => { if (e.key === 'ArrowRight') show((picked ?? -1) + 1); if (e.key === 'ArrowLeft') show((picked ?? p.length) - 1); };
    if (picked !== null) show(picked);
  };
}
