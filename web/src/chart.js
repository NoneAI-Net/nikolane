// Curves over time. Below the axis stand the time since the beginning and the time of day; the same two are told
// with the values of the chosen moment. A moment is chosen with a finger, the mouse or the arrow keys, and stays.
const MIN = 60e3, has = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STEPS = [1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 7200, 14400, 43200, 86400, 172800]; // minutes between two marks

// Round marks that hold all values. `least` keeps small changes from looking like large ones.
export function scale(lo, hi, least = 0) {
  if (hi - lo < least) { const more = (least - hi + lo) / 2; lo -= more; hi += more; }
  if (!(hi > lo)) hi = lo + 1;
  const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw * .9999);
  const a = Math.floor(lo / step + 1e-9), b = Math.ceil(hi / step - 1e-9);
  return { step, marks: Array.from({ length: b - a + 1 }, (_, i) => (a + i) * step) };
}
// The marks of the time axis for a length in minutes and the number there is room for.
export function timeMarks(length, room) {
  const step = STEPS.find(s => length / s <= Math.max(1, room)) ?? Math.ceil(length / Math.max(1, room) / 1440) * 1440;
  return { step, marks: Array.from({ length: Math.floor(length / step + 1e-9) + 1 }, (_, i) => i * step) };
}

// The times in which nothing was recorded for longer than `gap`: [[last before, first after]].
export const holes = (times, gap) => times.flatMap((t, i) => i && t - times[i - 1] > gap ? [[times[i - 1], t]] : []);
// The parts of a line: it is broken where its points are further apart than `gap` or where one of the holes lies between them.
export function pieces(points, gap, missing = []) {
  const out = [];
  for (const p of points) { const last = out.at(-1)?.at(-1); if (last && p[0] - last[0] <= gap && !missing.some(([a, b]) => a < p[0] && b > last[0])) out.at(-1).push(p); else out.push([p]); }
  return out;
}

// spec: { from, to (ms), series: [{ name, colour, points: [[ms, value]] }], unit, digits, zero, least, range: [lo, hi], gap (ms), missing (holes), ref: { value, name } }
// at: the moment chosen before (ms); picked(ms, text) is called with every new choice, `text` tells its values.
export default function timeChart(el, { from, to, series, unit, digits = 0, zero, least, range, gap = Infinity, missing = [], ref }, { T, f, dur, clock, dayClock, height, minWidth = 240, at: before = null, picked = () => {} }) {
  // W, H: size in px, L, R: margins, lo, hi: ends of the value axis, X and Y: from a time and a value to a position.
  const W = Math.max(minWidth, Math.round(el.clientWidth)), H = height, L = 40, R = 8, long = to - from >= 1440 * MIN, end = Math.max(1, (to - from) / MIN);
  const lines = series.map(s => ({ ...s, points: s.points.filter(p => has(p[1])) })), all = lines.flatMap(s => s.points.map(p => p[1])); if (ref) all.push(ref.value); if (zero) all.push(0);
  const { step, marks } = range ? { step: 25, marks: scale(...range).marks } : scale(Math.min(...all), Math.max(...all), least), lo = marks[0], hi = marks.at(-1);
  const X = t => L + (W - L - R) * clamp((t - from) / MIN / end, 0, 1), Y = v => 14 + (H - 14) * (hi - v) / (hi - lo), at = p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`, show = (v, d = digits) => f(v, d).replace('-', '−');
  let areas = ''; const drawn = lines.map(({ points: p, colour }) => {
    const floor = Y(zero ? 0 : lo).toFixed(1); // the room below a line is tinted: down to zero where that counts, otherwise to the bottom
    return pieces(p, gap, missing).map(q => {
      if (q.length < 2) return `<circle cx="${X(q[0][0]).toFixed(1)}" cy="${Y(q[0][1]).toFixed(1)}" r="2.500" fill="${colour}"/>`;
      areas += `<path d="M${X(q[0][0]).toFixed(1)} ${floor}L${q.map(at).join('L')}L${X(q.at(-1)[0]).toFixed(1)} ${floor}Z" fill="${colour}" opacity=".14"/>`;
      return `<path d="M${q.map(at).join('L')}" fill="none" stroke="${colour}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    }).join('');
  });
  const time = timeMarks(end, (W - L - R) / (long ? 82 : 58)), since = m => m === 0 ? '0' : time.step >= 1440 ? `${m / 1440} ${T.d}` : time.step >= 60 ? `${m / 60} ${T.h}` : `${m} ${T.min}`, wall = long ? dayClock : clock;
  const below = time.marks.map(m => { const t = from + m * MIN, x = X(t), side = x > W - (long ? 40 : 26) ? 'end' : 'middle', px = side === 'end' ? W : x; return `<line x1="${x}" x2="${x}" y1="${H}" y2="${H + 4}" stroke="var(--base)"/><text x="${px}" y="${H + 17}" text-anchor="${side}">${since(m)}</text><text class="oclock" x="${px}" y="${H + 32}" text-anchor="${side}">${wall(t)}</text>`; }).join('');
  el.innerHTML = `<svg width="${W}" height="${H + 36}" viewBox="0 0 ${W} ${H + 36}" tabindex="0" role="slider" aria-label="${series.map(s => s.name).join(', ')}. ${T.curve}" aria-valuemin="0" aria-valuemax="${Math.round(end)}" aria-valuenow="0">
    ${marks.map(v => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(${v === lo || v === 0 ? '--base' : '--line'})"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${show(v, step % 1 ? 1 : 0)}</text>`).join('')}
    ${below}${areas}${ref ? `<line class="refline" x1="${L}" x2="${W}" y1="${Y(ref.value)}" y2="${Y(ref.value)}"/>` : ''}${drawn.join('')}
    <g visibility="hidden"><line y1="14" y2="${H}" stroke="var(--ink2)"/>${lines.map(s => `<circle r="5" fill="${s.colour}" stroke="var(--card)" stroke-width="2"/>`).join('')}</g></svg>`;
  const svg = el.firstElementChild, g = svg.querySelector('g'), [cross, ...dots] = g.children, times = [...new Set(lines.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => a - b);
  let k = 0;
  const closest = (l, t, of) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b) >> 1; if (of(l[m]) < t) a = m + 1; else b = m; } return a && t - of(l[a - 1]) <= of(l[a]) - t ? a - 1 : a; };
  // Shows the values at a moment. Without a value near it there is only a dash.
  function tell(t) {
    const x = X(t), m = (t - from) / MIN; g.setAttribute('visibility', 'visible'); cross.setAttribute('x1', x); cross.setAttribute('x2', x);
    const values = lines.map((s, n) => {
      const p = s.points[closest(s.points, t, q => q[0])], on = p && Math.abs(p[0] - t) <= Math.min(gap, 5 * MIN); dots[n].setAttribute('visibility', on ? 'inherit' : 'hidden'); if (on) { dots[n].setAttribute('cx', X(p[0])); dots[n].setAttribute('cy', Y(p[1])); }
      return `${lines.length > 1 ? s.name + ' ' : ''}${on ? `${show(p[1])} ${unit}` : '–'}`;
    });
    const text = `${wall(t)} · ${values.join(' · ')}`; svg.setAttribute('aria-valuenow', Math.round(m)); svg.setAttribute('aria-valuetext', `${text} · ${m < 120 ? T.atMin(Math.round(m)) : dur(m)}`); picked(t, text);
  }
  const pick = i => { k = clamp(i, 0, times.length - 1); tell(times[k]); }, seek = e => pick(closest(times, from + (e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R) * end * MIN, t => t));
  if (before !== null) { k = closest(times, before, t => t); tell(before); }
  svg.onpointermove = seek; svg.onpointerdown = seek; svg.onfocus = () => { if (g.getAttribute('visibility') === 'hidden') pick(k); };
  svg.onkeydown = e => { const to = { ArrowRight: k + 1, ArrowUp: k + 1, ArrowLeft: k - 1, ArrowDown: k - 1, PageUp: k + 10, PageDown: k - 10, Home: 0, End: times.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); pick(to); } };
}
