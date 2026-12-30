// The Cockpit's widgets. Every type has several styles; a style is a piece of markup whose parts say what they
// show (see bind), so a new style needs no code of its own. Sizes are in em: the text grows with the widget.
import U from './units.js';
import { RAD } from './geo.js';
import curve from './curve.js';
import { STATES } from './day.js';
import { openingSizes } from './textwidth.js';
import { carSide, carTop, topMarks } from './cars.js';
import { mapHtml, initMap } from './carmap.js';
import scene from './chargescene.js';

/* scales: the speed ring covers 240 degrees; power grows outwards from zero, and the square root keeps
   everyday values readable */
export const speedScale = () => U.miles ? { top: 160, tick: 10, label: 20 } : { top: 240, tick: 20, label: 40 };
export const REGEN = 100, OUT = 300;
const SWEEP = 240;

/* drawing helpers; angles in degrees from the top, clockwise
   pt: a point on a circle, tx: a text, ts: a value inside a text. `key` is always the name of a value from read() in cockpit.js */
const pt = (cx, cy, r, a) => [cx + r * Math.sin(a * RAD), cy - r * Math.cos(a * RAD)].map(n => n.toFixed(1)).join(' ');
const arc = (cx, cy, r, a, b) => `M${pt(cx, cy, r, a)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${pt(cx, cy, r, b)}`;
const line = (cx, cy, r1, r2, a, cls = '') => { const [x1, y1] = pt(cx, cy, r1, a).split(' '), [x2, y2] = pt(cx, cy, r2, a).split(' '); return `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; };
const gauge = (cx, cy, r, a, b, key, cls = 'ac') => `<path class="track" d="${arc(cx, cy, r, a, b)}"/><path class="val ${cls}" d="${arc(cx, cy, r, a, b)}" pathLength="100" data-arc="${key}"/>` +
  (key === 'spd' && cls === 'ac' ? `<circle class="speed-tip" cx="${cx}" cy="${cy - r}" r="${r < 100 ? 3 : 4}" visibility="hidden" data-tip="${cx} ${cy} ${a} ${b - a}"/>` : '');
const svg = (box, html, cls = '') => `<svg class="dash ${cls}" viewBox="${box}" aria-hidden="true">${html}</svg>`;
const tx = (x, y, html, cls = '', anchor = 'middle') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${html}</text>`;
const ts = (key, unit, dx = 3) => `<tspan data-r="${key}">–</tspan>${unit ? `<tspan class="unit" dx="${dx}">${unit}</tspan>` : ''}`;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const pwrX = (kw, px, half) => px + Math.sign(kw) * half * Math.sqrt(Math.min(1, Math.abs(kw) / (kw < 0 ? REGEN : OUT)));

/* building blocks: d is a design drawn for a box of dw × dh em, n a number with its unit, c a cell with a label and a number,
   bar a bar filled to a share, seg the same in segments */
const d = (dw, dh, cls, html, max = 30) => `<div class="d ${cls}" style="--dw:${dw};--dh:${dh};--mx:${max}px">${html}</div>`;
const n = (key, unit = '', cls = '') => `<b class="n ${cls}"><span data-r="${key}">–</span>${unit ? `<small>${unit}</small>` : ''}</b>`;
const c = (label, key, unit, cls = '') => `<div class="c ${cls}"><span>${label}</span>${n(key, unit)}</div>`;
const bar = (key, cls = '') => `<div class="bar ${cls}"><i data-w="${key}"></i></div>`;
const seg = (key, count, cls = '') => `<div class="segs ${cls}" data-seg="${key}"${key === 'soc' ? ' data-tone-of="soc"' : ''}>${times(count, () => '<i></i>')}</div>`;
const title = (key, text) => `<h2 ${key ? `data-r="${key}"` : ''}>${text ?? '–'}</h2>`;
const chargeCells = T => `${c(T.chargePower, 'cKw', 'kW')}${c(T.added, 'cKwh', 'kWh')}${c(T.supply, 'cSupply')}${c(T.untilFull, 'cLeft')}`;
const soc = (cls = '') => `<div class="bar cells ${cls}" data-tone-of="soc"><i data-w="soc"></i><u data-l="limit" data-if="limit"></u></div>`;
const split = (scale = true) => `<div class="split2"><div class="regen"><i data-w="regen"></i></div><div class="use"><i data-w="out"></i></div></div>${scale ? `<div class="scale">${[-100, -50, -10, 10, 50, 100, 300].map(v => `<span style="left:${pwrX(v, 50, 50).toFixed(1)}%">${Math.abs(v)}</span>`).join('')}</div>` : ''}`;
const LAMPS = ['doors', 'trunk', 'frunk', 'windows', 'tyres', 'unlocked', 'sentry', 'climate', 'plugged'];
export const gears = () => `<div class="gears" role="img" data-gears>${['P', 'R', 'N', 'D'].map(g => `<i data-g="${g}">${g}</i>`).join('')}</div>`;
export const lamps = (T, extra = [], list = LAMPS) => `<ul class="lamps">${[...list, ...extra].map(k => `<li data-lamp="${k}">${T.lamp[k]}</li>`).join('')}</ul>`;
const wheels = ['fl', 'fr', 'rl', 'rr'];

/* pictures used by more than one widget */
const ringSpeed = (big = 92) => { const { top, tick, label } = speedScale(); return svg('86 20 308 244', `${gauge(240, 176, 146, -120, 120, 'spd')}
  ${times(top / tick + 1, i => { const v = i * tick, a = v / top * SWEEP - 120, major = v % label === 0, [x, y] = pt(240, 176, 110, a).split(' '); return `${line(240, 176, 134, major ? 125 : 129, a, major ? 'strong' : '')}${major ? `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle">${v}</text>` : ''}`; })}
  <text class="big" style="font-size:${big}px" x="240" y="198" text-anchor="middle" data-r="spd">–</text>${tx(240, 224, U.speedU, 'cap')}`); };
const scaleMarks = (x, y, radius, end = 120) => times(end / 3 + 1, i => {
  const angle = i * 6 - end, major = angle % 30 === 0;
  return line(x, y, radius, radius - (major ? 8 : 4), angle, major ? 'mark major' : 'mark');
});
const sportMarks = () => times(11, i => {
  const t = i / 10, x = 64 - 112 * t * (1 - t), y = 19 + t * 156, w = i % 5 ? 5 : 10;
  return `<rect x="${x + 14}" y="${y}" width="${w}" height="2" rx="1"/><rect x="${386 - x - w}" y="${y}" width="${w}" height="2" rx="1"/>`;
});
const ringPower = T => svg('86 20 308 244', `${scaleMarks(240, 176, 133)}<path class="track trackR" d="${arc(240, 176, 146, -4, -120)}"/><path class="track trackU" d="${arc(240, 176, 146, 4, 120)}"/><path class="val regen" d="${arc(240, 176, 146, -4, -120)}" pathLength="100" data-arc="regen"/><path class="val use" d="${arc(240, 176, 146, 4, 120)}" pathLength="100" data-arc="out"/>
  ${tx(240, 190, `<tspan data-r="pwr">–</tspan>`, 'big mid')}${tx(240, 216, 'kW', 'cap')}${tx(142, 262, T.regen, 'cap regen', 'start')}${tx(338, 262, T.drivePower, 'cap use', 'end')}`);
const battery = (x, y, dx) => `<g transform="translate(${x} ${y})"><rect class="shell" x="0" y="0" width="30" height="15" rx="4"/><rect class="shell tip" x="32" y="4.500" width="3" height="6" rx="1"/><rect data-cell="25" x="2.500" y="2.500" width="0" height="10" rx="2"/><text class="charge-now" x="41" y="13"><tspan data-r="socP">–</tspan><tspan class="rng" dx="${dx}" data-r="rangeU">–</tspan></text></g>`;
const splitSvg = (px, half, y, h) => `<rect class="trackR" x="${px - half}" y="${y}" width="${half}" height="${h}" rx="3"/><rect class="trackU" x="${px}" y="${y}" width="${half}" height="${h}" rx="3"/><rect data-power="${px},${half}" y="${y}" height="${h}" rx="3"/><line class="zero" x1="${px}" x2="${px}" y1="${y - 4}" y2="${y + h + 4}"/>`;

/* the two whole instruments of the standard layout */
function instruments(T, compact) {
  const x = compact ? 282 : 224, half = compact ? 96 : 218, y = compact ? 56 : 298;
  const fields = [[T.instant, 'inst', U.useU], [T.heading, 'hdg'], [T.elevation, 'ele', U.heightU], [T.gradient, 'grd']];
  const tiles = fields.map(([name, key, unit], i) => {
    const left = compact ? [184, 293, 184, 293][i] : [2, 130, 236, 342][i];
    const width = compact ? (i % 2 ? 86 : 104) : (i ? 100 : 122), top = compact ? (i < 2 ? 65 : 120) : 352;
    return `<g class="drive-stat"><rect x="${left}" y="${top}" width="${width}" height="${compact ? 49 : 60}" rx="10"/>
      ${tx(left + width / 2, top + (compact ? 17 : 21), name, 'cap')}
      ${tx(left + width / 2, top + (compact ? 39 : 48), ts(key, unit), 'read')}</g>`;
  }).join('');
  return `<svg class="dash instruments${compact ? ' mini' : ''}" viewBox="0 0 ${compact ? '380 170' : '448 414'}" role="img" aria-label="${T.instruments}">
    <g class="speed-dial" transform="${compact ? 'scale(.55)' : 'translate(64 0)'}">${speedFace()}</g>
    <rect class="battery-back" x="${compact ? 3 : 126}" y="${compact ? 137 : 234}" width="${compact ? 170 : 196}" height="${compact ? 30 : 34}" rx="17"/>
    ${compact ? battery(19, 144, 6) : battery(145, 243, 8)}
    ${tx(x - half, y, '← ' + T.regen, 'cap regen', 'start')}${tx(x + half, y, T.drivePower + ' →', 'cap use', 'end')}
    ${tx(x, compact ? 22 : 299, ts('pwr', 'kW'), 'pnow')}${splitSvg(x, half, compact ? 30 : 310, compact ? 10 : 12)}
    ${compact ? '' : [-100, -50, -10, 10, 50, 100, 300].map(v => tx(pwrX(v, x, half).toFixed(1), 341, Math.abs(v), 'scale', v === -100 ? 'start' : v === 300 ? 'end' : 'middle')).join('')}
    <g>${tiles}</g></svg>`;
}

/* styles that draw themselves */
const plot = (points, w = 300, h = 100, top = 6) => { // points: [x 0…1, y 0…1]
  const l = points.map(p => `${(p[0] * w).toFixed(1)} ${(h - p[1] * (h - top)).toFixed(1)}`).join('L');
  return `<path class="area" d="M${(points[0][0] * w).toFixed(1)} ${h}L${l}L${(points.at(-1)[0] * w).toFixed(1)} ${h}Z"/><path class="line" d="M${l}"/>`;
};
const PLOT = '<svg class="plotbox" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true"></svg>';
const drawn = (sel, key, html) => el => { let old; const box = el.querySelector(sel); return { update(m) { const k = key(m); if (k !== old) { old = k; box.innerHTML = html(m); } } }; };
const profile = drawn('.plotbox', m => m.prof?.key, m => m.prof ? plot(m.prof.pts, 300, 100, 10) : '');
const profileBars = drawn('.plotbox', m => m.prof?.key, m => m.prof ? times(24, i => { const p = m.prof.pts, x = (i + .5) / 24, a = p.reduce((b, q) => Math.abs(q[0] - x) < Math.abs(b[0] - x) ? q : b), h = 12 + a[1] * 84; return `<rect x="${(i * 12.5 + 1.5).toFixed(1)}" y="${(100 - h).toFixed(1)}" width="9.500" height="${h.toFixed(1)}"/>`; }) : '');
const history = drawn('.plotbox', m => m.hist.version, m => {
  const L = m.hist.points; if (L.length < 2) return '<line class="zero" x1="0" x2="300" y1="70" y2="70"/>';
  const y = v => v < 0 ? 70 + 28 * Math.sqrt(Math.min(1, -v / REGEN)) : 70 - 66 * Math.sqrt(Math.min(1, v / OUT)), x = i => 300 - (L.length - 1 - i) * 300 / 119;
  const shape = part => `M${x(0).toFixed(1)} 70L${L.map((v, i) => `${x(i).toFixed(1)} ${y(part(v)).toFixed(1)}`).join('L')}L300 70Z`;
  return `<path class="use" d="${shape(v => Math.max(0, v))}"/><path class="regen" d="${shape(v => Math.min(0, v))}"/><line class="zero" x1="0" x2="300" y1="70" y2="70"/>`;
});
const useCurve = bars => (el, env) => { let trip; const draw = curve(el.querySelector('.curve'), env, bars); return { update(m) { trip = m.trip; draw(trip); }, resize() { draw(trip); } }; };
const useHead = T => `<header><h2><span class="long" data-r="useCap">–</span><span class="short" data-r="tripCap">–</span></h2><p><span><span class="long">${T.used} </span><b data-r="kwh">–</b> <small>kWh</small></span><span>${T.useTrip} <b data-r="useTrip">–</b></span><span><i class="dashed"></i>${T.useAll} <b data-r="useAll">–</b></span><small>${U.useU}</small></p></header>`;

const routeCells = T => `${c(T.toGo, 'toGo', U.distU)}${c(T.timeLeft, 'timeLeft')}<div class="c" data-tone-of="eta" data-title="delay"><span>${T.arrival}</span>${n('eta')}</div>${c(T.atArrival, 'atArrival')}`;
const dest = '<b class="dest" data-r="dest" data-tone-of="dest">–</b>';
const tyre = k => `<b class="n" data-tone-of="${k}"><span data-r="${k}">–</span></b>`;
const thermo = (label, f, key) => `<div class="th"><div class="tube"><i data-h="${f}"></i></div><div class="c"><span>${label}</span>${n(key, U.tempU)}</div></div>`;

/* parts of the widgets about the parked car */
const SHIELD = `<svg class="guard-art" viewBox="0 0 100 112" aria-hidden="true" data-tone-of="sentry">
  <path class="plate" d="M50 5 Q66 14 90 18V51Q90 88 50 107Q10 88 10 51V18Q34 14 50 5Z"/>
  <path fill="currentColor" fill-opacity=".09" stroke="none" d="M50 12 Q67 20 84 23V49L16 65Q15 58 16 23Q33 20 50 12Z"/>
  <path d="M17 25Q36 21 50 13Q64 21 83 25" stroke="#fff" stroke-opacity=".38" stroke-width="2"/>
  <circle cx="50" cy="53" r="25" stroke="currentColor" stroke-opacity=".22" stroke-width="3"/>
  <circle cx="50" cy="53" r="17" stroke="currentColor" stroke-width="4" fill="#101620"/>
  <circle cx="50" cy="53" r="9" stroke="none" fill="currentColor"/>
  <circle cx="47" cy="50" r="2.6" fill="#fff" fill-opacity=".8" stroke="none"/>
</svg>`;
const equipmentIcons = {
  climate: 'M2 7h8a2.5 2.5 0 1 0-2.5-2.5M2 10.5h14a2 2 0 1 0-2-2M4 14h6a2 2 0 1 1-2 2',
  cabin: 'M5 2h2v4H4V3a1 1 0 0 1 1-1ZM4 8l2 7q.5 2 3 2h8v-2q0-2-2-2h-5L8 9Q7 7 4 8Z',
  sentry: 'M1 10Q10-3 19 10Q10 23 1 10ZM13 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
};
const equipmentTitle = (T, type) => {
  const watch = type === 'sentry';
  const state = watch ? 'data-tone-of="sentry"' : '';
  return `<h2><svg aria-hidden="true" viewBox="0 0 20 20"><path d="${equipmentIcons[type]}"/></svg><span>${type === 'climate' ? T.climate : T.W.type[type]}</span>
    <small ${state}>${watch ? T.x.sentryNow : T.lamp.climate} <b data-r="${watch ? 'snNow' : 'climate'}">–</b>${watch ? '' : '<i data-lamp="climate"></i>'}</small></h2>`;
};
const temperatures = T => c(T.inside, 'inside', U.tempU) + c(T.outside, 'outside', U.tempU);
const climateView = T => d(17, 9.6, 'inspection equipment', `${equipmentTitle(T, 'climate')}
  <div class="metric-pair">${temperatures(T)}</div><div class="meter-foot">${c(T.odo, 'odo', U.distU)}</div>`, 20);
const cabinView = T => d(17, 9.6, 'inspection equipment', `${equipmentTitle(T, 'cabin')}
  <div class="equipment-body"><svg class="cabin-car" viewBox="0 -2 148 56" aria-hidden="true">${carSide()}</svg>${c(T.x.someone, 'someone')}</div>
  <div class="meter-foot">${temperatures(T)}</div>`, 20);
const sentryView = T => d(17, 9.6, 'inspection equipment', `${equipmentTitle(T, 'sentry')}
  <div class="equipment-body" data-tone-of="sentry">${SHIELD}${c(T.x.since, 'snFor')}${n('snText', '', 'standby')}</div>
  <div class="meter-foot durations">${c(T.x.today, 'snToday')}${c(T.x.thisStay, 'snPark')}</div>`, 20);

function describeDial(el, { T }) {
  const dial = el.querySelector('.dash');
  dial.removeAttribute('aria-hidden');
  dial.setAttribute('role', 'img');
  const instruments = dial.classList.contains('instruments');
  return { update({ t }) {
    let label = `${T.speed} ${t.spd ?? '–'} ${U.speedU}, ${T.gear} ${t.gear ?? '–'}`;
    if (instruments) label += `, ${t.pwr ?? '–'} kW, ${T.battery} ${t.socP ?? '–'}, ${t.rangeU ?? '–'}, ${T.instant} ${t.inst ?? '–'} ${U.useU}, ${T.heading} ${t.hdg ?? '–'}, ${T.elevation} ${t.ele ?? '–'} ${U.heightU}, ${T.gradient} ${t.grd ?? '–'}`;
    if (dial.getAttribute('aria-label') !== label) dial.setAttribute('aria-label', label);
  } };
}

const speedDial = () => svg('0 0 320 246', speedFace(), 'speed-dial');
function speedFace() {
  const { top, tick, label } = speedScale();
  const ticks = times(top / tick * 4 + 1, i => {
    const v = i * tick / 4, a = v / top * SWEEP - 120, major = v % label === 0;
    const mark = line(160, 159, 135, major ? 122 : i % 4 ? 131 : 127, a, major ? 'strong' : '');
    if (!major) return mark;
    const [x, y] = pt(160, 159, 104, a).split(' ');
    return mark + `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle">${v}</text>`;
  });
  return `
    <path class="rim" d="${arc(160, 159, 127, -120, 120)}"/>
    ${gauge(160, 159, 148, -120, 120, 'spd')}${ticks}
    <rect x="139" y="77" width="42" height="32" rx="10"/>
    ${tx(160, 101, ts('gear'), 'shift')}
    ${tx(160, 189, ts('spd'), 'velocity')}
    ${tx(160, 221, U.speedU, 'speed-unit')}`;
}

const powerMeter = T => d(19, 6, 'power-meter', `
  <div class="power-readout">
    <span class="recovery"><i aria-hidden="true">←</i> ${T.regen}</span>
    ${n('pwr', 'kW')}
    <span class="output">${T.drivePower} <i aria-hidden="true">→</i></span>
  </div>
  ${split()}`, 32);

const energyCard = T => d(18, 9.2, 'inspection equipment energy-card', `
  <h2><svg aria-hidden="true" viewBox="0 0 22 14"><rect x="1" y="2" width="17" height="10" rx="2"/><path d="M21 5v4"/><rect x="3" y="4" width="0" height="6" rx="1" data-cell="13"/></svg>
    <span>${T.W.type.energy}</span>
    <small data-if="limit">${T.limit} <b data-r="cLimit">–</b></small>
  </h2>
  <div class="rowline base">${n('soc', '%')}<div class="c"><span>${T.range}</span>${n('range', U.distU)}</div></div>
  ${soc()}
  <div class="metric-pair" data-if="!charging">${c(T.used, 'kwh', 'kWh')}${c(T.battery, 'socSpan')}</div>
  <div class="charging-grid" data-if="charging">${chargeCells(T)}</div>`, 21);

const navigation = T => d(21, 6.4, 'inspection equipment navigation', `
  <h2><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M17 8c0 5-7 11-7 11S3 13 3 8a7 7 0 1 1 14 0Z"/><circle cx="10" cy="8" r="2.4"/></svg>
    ${dest}<small data-if="route" data-tone-of="eta" data-title="delay">${T.arrival} <b data-r="eta">–</b></small>
  </h2>
  <div class="level-track" data-if="route" aria-hidden="true"><i data-w="way"></i></div>
  <div class="metric-pair" data-if="route">${c(T.toGo, 'toGo', U.distU)}${c(T.timeLeft, 'timeLeft')}${c(T.atArrival, 'atArrival')}</div>`, 22);

const terrain = {
  html: T => d(18, 8.6, 'inspection equipment terrain', `
    <h2><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M1 17 9 3l8 14ZM12 8l2-3 5 9M6 9l2 1 2-2 2 1"/></svg><span data-r="profCap">–</span></h2>
    <div class="relief">${PLOT}<i aria-hidden="true"></i></div>
    <div class="meter-foot">${c(T.elevation, 'ele', U.heightU)}${c(T.gradient, 'grd')}</div>`, 20),
  init(el) {
    const trace = profile(el), area = el.querySelector('.relief'), dot = area.querySelector('i');
    return { update(m) {
      trace.update(m);
      area.hidden = !m.prof;
      if (m.prof) {
        const [x, y] = m.prof.pts.at(-1);
        dot.style.left = x * 100 + '%';
        dot.style.top = (1 - y * .9) * 100 + '%';
      }
    } };
  },
};

const compass = T => svg('0 0 200 200', `
  <circle class="face" cx="100" cy="100" r="97"/><circle class="hub" cx="100" cy="100" r="49"/>
  ${times(72, i => line(100, 100, 92, i % 9 ? 87 : 80, i * 5, i % 9 ? '' : 'strong'))}
  ${[0, 2, 4, 6].map(i => {
    const [x, y] = pt(100, 100, 65, i * 45).split(' ');
    return `<text class="${i ? 'cardinal' : 'north'}" x="${x}" y="${y}" dy=".35em" text-anchor="middle">${T.points[i]}</text>`;
  }).join('')}
  <g data-if="bearing"><g data-rot="hdg" data-c="100 100">
    <path class="halo" d="${arc(100, 100, 86, -21, 21)}"/><path class="pointer" d="M100 3 111 25 100 21 89 25Z"/>
  </g>${tx(100, 127, '<tspan data-r="pt">–</tspan>', 'direction')}</g>
  ${tx(100, 103, '<tspan data-r="deg">–</tspan>', 'degrees')}`, 'compass');

const sessionIcons = {
  charging: 'M12 1 3.5 11H9L8 19 16.5 9H11Z',
  parking: 'M5 2h10q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V5q0-3 3-3ZM8 14V6h3a2.6 2.6 0 0 1 0 5.2H8',
  lastcharge: 'M2 9a8 8 0 1 1 2 6M2 4v5h5M10 6v4l3 2',
  today: 'M6 4a2 2 0 1 1-4 0a2 2 0 1 1 4 0ZM6 4h9a3 3 0 0 1 0 6H5a3 3 0 0 0 0 6h9M18 16a2 2 0 1 1-4 0a2 2 0 1 1 4 0Z',
  software: 'M6 4h8q2 0 2 2v8q0 2-2 2H6q-2 0-2-2V6q0-2 2-2ZM8 8h4v4H8ZM8 2v2M12 2v2M8 16v2M12 16v2M2 8h2M2 12h2M16 8h2M16 12h2',
  health: 'M6 6V4q0-1 1-1h6q1 0 1 1v2M8 3V1h4v2M6 14v3q0 1 1 1h6q1 0 1-1v-3M2 10h5l2-4 2 8 2-4h5',
};
const variantIcons = {
  ...sessionIcons, trip: sessionIcons.today, figures: sessionIcons.today, power: sessionIcons.charging,
  speed: 'M3 16a8 8 0 1 1 14 0H3ZM10 12l4-6M5 10h1M10 5v1M14 10h1',
  energy: 'M2 5h14v10H2ZM19 8v4M5 8v4M8 8v4',
  use: 'M3 13Q1 3 18 2Q17 19 6 16M2 18 12 8',
  route: 'M17 8c0 5-7 11-7 11S3 13 3 8a7 7 0 1 1 14 0ZM12.4 8a2.4 2.4 0 1 1-4.8 0a2.4 2.4 0 1 1 4.8 0Z',
  height: 'M1 17 9 3l8 14ZM12 8l2-3 5 9M6 9l2 1 2-2 2 1',
  heading: 'M2 9 18 2 11 18 9 11Z',
  climate: 'M8 11V4a2 2 0 0 1 4 0v7a4 4 0 1 1-4 0ZM10 9v6M15 5h2M15 8h1',
  tyres: 'M5 2Q0 12 5 17H15Q20 12 15 2M10 6v5M10 14v.1',
  sentry: 'M10 2 3 5v4q0 6 7 9 7-3 7-9V5Z',
  status: 'M3 9 5 4H15L17 9V16H3ZM3 9H17M6 12h1M13 12h1',
};
const sharedIcon = { drive: 'speed', cabin: 'climate', doors: 'sentry' };
const markedStyles = new Set(['digital', 'focus', 'range', 'arrival', 'odo', 'letter', 'minimal', 'banner', 'place', 'alerts', 'cabin']);
const summaryView = (type, title, badge, main, left, right) => d(18, 10.6, 'inspection equipment session', `
  <h2><svg aria-hidden="true" viewBox="0 0 20 20"><path d="${sessionIcons[type]}"/></svg>${title}${badge}</h2>
  ${main}
  <div class="meter-foot durations">${c(...left)}${c(...right)}</div>`, 20);

// The percentages in the header and the bar refer to the same point in time.
const sessionView = (type, fields) => {
  const live = type === 'charging', park = type === 'parking', key = live ? 'socP' : park ? 'pkSpan' : 'lcSpan';
  return {
    html(T) {
      const [a, b, x, y] = fields(T);
      const name = live ? `<span><b hidden>${T.W.type.charging} </b><strong data-r="cState">–</strong></span>` : park ? '<span data-r="pkCap">–</span>' : `<span>${T.x.lastCharge}</span>`;
      return summaryView(type, name,
        `<small><svg aria-hidden="true" viewBox="0 0 22 14"><rect x="1" y="2" width="17" height="10" rx="2"/><path d="M21 5v4"/></svg><b data-r="${key}">–</b></small>`,
        `<div class="level-track" aria-hidden="true">${live ? '<i data-w="soc" data-tone-of="soc"></i>' : '<i></i><i></i>'}</div>
        <div class="metric-pair">${c(...a)}${c(...b)}</div>`, x, y);
    },
    init(host) {
      const track = host.querySelector('.level-track');
      if (live) {
        const fallback = host.querySelector('h2 b');
        return { update(m) {
          track.classList.toggle('energized', !!m.s.charging);
          fallback.hidden = !!m.t.cState && m.t.cState !== '–';
        } };
      }
      const [base, change] = track.children;
      return { update({ f }) {
        const to = park ? f.pkB : f.lcB, from = park ? f.pkA : f.lcA;
        const known = from != null && to != null;
        base.style.width = known ? Math.min(from, to) * 100 + '%' : '0';
        change.style.width = known ? Math.abs(to - from) * 100 + '%' : '0';
        change.classList.toggle('loss', known && to < from);
      } };
    },
  };
};

const todayView = T => summaryView('today', `<span>${T.x.today}</span>`, `<small>${T.x.drives} <b data-r="tdN">–</b></small>`,
  `<div class="metric-pair">${c(T.distance, 'tdKm', U.distU)}${c(T.duration, 'tdTime')}</div>`,
  [T.used, 'tdKwh', 'kWh'], [T.useTrip, 'tdUse', U.useU]);

const softwareView = T => summaryView('software', `<span>${T.x.version}</span>`, `<small data-tone-of="update"><b data-r="swUpdate">–</b></small>`,
  `<div class="equipment-body release">
    <svg class="cabin-car" viewBox="0 -2 148 56" aria-hidden="true">${carSide()}</svg>
    <div class="col">${n('swVersion')}<span class="k">${T.x.installed} <span data-r="swSince">–</span></span></div>
  </div>`, [T.x.model, 'swModel'], [T.odo, 'odo', U.distU]);

const healthView = T => summaryView('health', `<span>${T.W.type.health}</span>`, '<small><b data-r="hShare">–</b></small>',
  `<div class="level-track" aria-hidden="true"><i data-w="health"></i></div>
  <div class="metric-pair">${c(T.x.full, 'hFull', U.distU)}${c(T.x.capacity, 'hKwh', 'kWh')}</div>`,
  [T.x.vsNew, 'hNew'], [T.x.cycles, 'hCycles']);

const OPENINGS = ['dfl', 'dfr', 'drl', 'drr', 'wfl', 'wfr', 'wrl', 'wrr', 'frunk', 'trunk', 'port'];
const vehicleTitle = (label, unit = '') => {
  const shape = unit ? 'M4 16a8 8 0 1 1 12 0H4ZM10 12l4-7M4 10h1M10 4v1M15 10h1'
    : 'M3 16V9l5-6h9v13H3ZM3 9h14M12 12h2';
  return `<h2><svg aria-hidden="true" viewBox="0 0 20 20"><path d="${shape}"/></svg><span>${label}</span>${unit ? `<small>${unit}</small>` : ''}</h2>`;
};
const pressureView = T => d(14.8, 10.4, 'inspection', `${vehicleTitle(T.tyres, U.pressU)}
  <div class="axles"><svg viewBox="0 0 60 104" aria-hidden="true">${carTop()}</svg>
  ${wheels.map(k => `<div class="${k}" data-tone-of="${k}"><b data-r="${k}">–</b><i></i></div>`).join('')}</div>`, 20);

const openingsView = {
  html: T => d(17, 10.4, 'inspection', `${vehicleTitle(T.W.type.doors)}
    <div class="carbox"><svg viewBox="-12 0 84 104" aria-hidden="true">${carTop()}${doorMarks()}</svg>
    <ul class="openings"><li data-if="shut"><span>${T.x.allShut}</span></li>${OPENINGS.map(k => `<li data-lamp="${k}"><span>${T.lamp[k]}</span></li>`).join('')}</ul></div>`, 20),
  init(host) {
    const list = host.querySelector('.openings');
    const [shut, ...names] = [...list.querySelectorAll('span')].map(x => x.textContent);
    let last;
    return { update(m) {
      // The charge port can be open even when all doors and windows are shut.
      const shown = [...m.s.shut ? [shut] : [], ...names.filter((_, i) => m.lamps[OPENINGS[i]])];
      if (shown.join() === last) return;
      last = shown.join();
      const { dense, ...sizes } = openingSizes(shown);
      for (const [k, v] of Object.entries(sizes)) list.style.setProperty('--' + k, +v.toFixed(2));
      list.classList.toggle('dense', dense);
    } };
  },
};
// Closed doors lie along the body, open ones stand out; windows are the short lines inside.
export const doorMarks = m => {
  const t = topMarks(m), r = v => +v.toFixed(1);
  const door = (k, s, [a, b], wing) => {
    const x = r(30 + s * t.half * .985), h = r(b - a - 1.6), top = r(a + .8);
    const open = wing ? `M${x} ${top}l${s * 11} 2.500v${r(h - 5)}l${-s * 11} 2.500` : `M${x} ${top}l${s * 14} ${r(h * .62)}`; // the rear doors of the Model X open upwards
    return `<path class="leaf" data-lamp="${k}" d="M${x} ${top}v${h}"/><path class="swing" data-lamp="${k}" d="${open}"/><path class="pane2" data-lamp="${k.replace('d', 'w')}" d="M${r(30 + s * t.half * .78)} ${r(top + 3)}v${r(h - 6)}"/>`;
  };
  return door('dfl', -1, t.front) + door('drl', -1, t.rear, t.wings) + door('dfr', 1, t.front) + door('drr', 1, t.rear, t.wings)
    + `<path class="leaf" data-lamp="frunk" d="M${r(30 - t.half * .55)} ${t.frunk}q${r(t.half * .55)} -4 ${r(t.half * 1.1)} 0"/><path class="leaf" data-lamp="trunk" d="M${r(30 - t.half * .6)} ${t.trunk}h${r(t.half * 1.2)}"/><circle class="portdot" data-lamp="port" cx="${r(30 - t.half * .94)}" cy="${r(t.port)}" r="2.800"/>`;
};
const dayLine = drawn('.dayline', m => m.day.key, m => m.day.list.map(([k, a, b]) => `<i class="${k}" style="left:${(a * 100).toFixed(3)}%;width:${((b - a) * 100).toFixed(3)}%"></i>`).join(''));
const dayShares = drawn('.dayshare', m => m.day.key, m => STATES.filter(k => m.day.sum[k] > 0).map(k => `<i class="${k}" style="flex:${m.day.sum[k]}"></i>`).join(''));
const dayLabel = (T, k) => `<span>${T.x.st[k]}</span><b data-r="d_${k}">–</b>`;
const daySummary = shares => ({
  html: T => d(26, shares ? 6.7 : 8, 'inspection day-summary', `
    <h2><svg aria-hidden="true" viewBox="0 0 20 20"><path d="${sessionIcons.lastcharge}"/></svg><span>${T.x.day24}</span>
      <strong class="mode" data-r="mode" data-tone-of="mode">–</strong></h2>
    ${shares ? '<div class="dayshare"></div>' : `<div class="dayline"></div><div class="hours">${times(5, i => `<span data-r="h${i}" style="left:${25 * i}%">–</span>`)}</div>`}
    <div class="day-stats">${STATES.map(k => `<div class="${k}">${dayLabel(T, k)}</div>`).join('')}</div>`, 20),
  init(el) {
    const chart = (shares ? dayShares : dayLine)(el);
    const tiles = [...el.querySelectorAll('.day-stats>div')];
    return { update(m) {
      chart.update(m);
      // Fit long durations locally so the labels and time axis keep their size.
      tiles.forEach((tile, i) => tile.classList.toggle('long', m.t['d_' + STATES[i]].length > 7));
    } };
  },
});
const dayClock = () => svg('0 0 200 200', `<circle class="face" cx="100" cy="100" r="97"/><circle class="day-track" cx="100" cy="100" r="84"/><g class="dayring"></g>
  ${times(24, h => {
    const major = h % 6 === 0, [x, y] = pt(100, 100, 53, h * 15).split(' ');
    return line(100, 100, 72, major ? 63 : 68, h * 15, major ? 'strong' : '') + (major ? tx(x, +y + 4.5, h, 'cap') : '');
  })}${tx(100, 91, ts('h4'), 'now')}${tx(100, 118, ts('dayTime'), 'day-time')}`, 'day-clock');
const dayRing = drawn('.dayring', m => m.day.key, ({ day }) => {
  if (!day.list.length) return '';
  const [x, y] = pt(100, 100, 84, day.at * 360).split(' ');
  return day.clock.map(([k, a, b]) => `<path class="${k}" d="${arc(100, 100, 84, a * 360, Math.min(b, a + .9999) * 360)}"/>`).join('')
    + `<circle cx="${x}" cy="${y}" r="5"/>`;
});
const describeDay = init => (el, env) => {
  const view = init(el, env), box = el.firstElementChild, { T } = env;
  box.removeAttribute('aria-hidden');
  box.setAttribute('role', 'img');
  return { update(m) {
    view.update(m);
    const label = [T.x.day24, m.t.dayTime, ...STATES.map(k => `${T.x.st[k]} ${m.t['d_' + k]}`)].join(', ');
    if (box.getAttribute('aria-label') !== label) box.setAttribute('aria-label', label);
  } };
};
const weekBars = drawn('.plotbox', m => m.week.join(), m => { const top = Math.max(1, ...m.week); return m.week.map((v, i) => { const h = v > 0 ? Math.max(3, v / top * 96) : 1; return `<rect x="${(i * 300 / 7 + 7).toFixed(1)}" y="${(100 - h).toFixed(1)}" width="${(300 / 7 - 14).toFixed(1)}" height="${h.toFixed(1)}"/>`; }).join(''); });
// The plain styles every list of values can have. caption is a text, or key a text that changes.
const family = (caption, cells, key) => {
  const head = T => key ? title(key) : title('', caption(T)), put = l => l.map(x => c(...x)).join('');
  return {
    classic: T => d(21.5, 8.6, 'head', `${head(T)}<div class="cells2">${put(cells(T).slice(0, 4))}</div>`, 20),
    rows: T => { const l = cells(T); return d(17, 2.6 + l.length * 1.95, 'rows', `${head(T)}<div class="rowsin">${put(l)}</div>`, 22); },
    tiles: T => { const l = cells(T); return d(l.length > 4 ? 22 : 17, 8.4, l.length > 4 ? 'tiles' : 'tiles two', put(l), 24); },
    banner: T => d(30, 2.6, 'rowline', cells(T).slice(0, 3).map(([k, r, u]) => `<span class="pairk"><span class="k">${k}</span> ${n(r, u)}</span>`).join('')),
  };
};

/* { type: { styles: { name: html(T) or { html(T), init(el, env) } } } }; the first style is the default */
export const TYPES = {
  drive: { styles: {
    classic: { html: T => instruments(T, false), init: describeDial },
    compact: { html: T => instruments(T, true), init: describeDial },
    twin: T => d(26, 14, 'twin', `<div class="pair">${ringSpeed()}${ringPower(T)}</div><div class="line">${c(T.battery, 'socP')}${c(T.range, 'range', U.distU)}${c(T.instant, 'inst', U.useU)}${c(T.heading, 'hdg')}</div>`),
    sport: T => svg('0 0 400 196', `<g fill="#666d78">${sportMarks()}</g><path class="track trackR" d="M64 176Q8 98 64 20"/><path class="val regen" d="M64 176Q8 98 64 20" pathLength="100" data-arc="regen"/><path class="track trackU" d="M336 176Q392 98 336 20"/><path class="val use" d="M336 176Q392 98 336 20" pathLength="100" data-arc="out"/>
      ${tx(200, 108, '<tspan data-r="spd">–</tspan>', 'big huge')}${tx(200, 130, U.speedU, 'cap')}${tx(200, 160, ts('pwr', 'kW'), 'pnow')}${battery(128, 174, 8)}${tx(78, 16, T.regen, 'cap regen', 'start')}${tx(322, 16, T.drivePower, 'cap use', 'end')}`, 'sport'),
    bars: T => d(20, 14, 'stack', `<div class="rowline">${n('spd', U.speedU, 'x3')}${n('socP', '', 'x1')}</div>${bar('spd', 'thick')}<div class="rowline"><span class="k regen">${T.regen}</span>${n('pwr', 'kW', 'x1')}<span class="k use">${T.drivePower}</span></div>${split(false)}<div class="rowline"><span class="k">${T.battery}</span><span class="k" data-r="rangeU">–</span></div>${soc()}`),
    minimal: T => d(18, 11, 'mid', `${n('spd', U.speedU, 'x5')}<div class="line">${n('pwr', 'kW')}${n('socP')}${n('range', U.distU)}</div>`),
  } },
  speed: { live: true, styles: {
    ring: {
      html: speedDial,
      init: describeDial,
    },
    needle: () => { const { top, tick, label } = speedScale(); return svg('0 4 300 284', `<circle class="face" cx="150" cy="146" r="140"/><path class="val ac sweep" d="${arc(150, 146, 136, -120, 120)}" pathLength="100" data-arc="spd"/>${times(top / tick * 2 + 1, i => { const v = i * tick / 2, a = v / top * SWEEP - 120, big = v % label === 0, [x, y] = pt(150, 146, 98, a).split(' '); return `${line(150, 146, 132, big ? 116 : v % tick === 0 ? 121 : 126, a, big ? 'strong' : '')}${big ? `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle">${v}</text>` : ''}`; })}
      ${tx(150, 212, '<tspan data-r="spd">–</tspan>', 'big low')}${tx(150, 232, U.speedU, 'cap')}<g data-rot="spdDeg" data-c="150 146"><path class="hand" d="M146.500 160L149 32h2l2.500 128z"/></g><circle class="hub" cx="150" cy="146" r="11"/>`); },
    half: () => svg('0 0 240 134', `${scaleMarks(120, 118, 83, 90)}${gauge(120, 118, 98, -90, 90, 'spd', 'ac wide')}${tx(120, 112, '<tspan data-r="spd">–</tspan>', 'big half')}${tx(120, 130, U.speedU, 'cap')}`, 'fat'),
    dots: () => svg('0 0 240 206', `<path class="inner" d="${arc(120, 116, 81, -120, 120)}"/><g data-seg="spd">${times(41, i => line(120, 116, 106, 88, i * 6 - 120, 'led'))}</g>${tx(120, 138, '<tspan data-r="spd">–</tspan>', 'big half')}${tx(120, 160, U.speedU, 'cap')}`),
    bar: () => { const { top, label } = speedScale(); return d(14, 7.5, 'stack', `<div class="rowline">${n('spd', '', 'x4')}<span class="k">${U.speedU}</span></div>${bar('spd', 'thick')}<div class="scale">${times(top / label + 1, i => `<span style="left:${i * label / top * 100}%">${i * label}</span>`)}</div>`); },
    ramp: () => d(14, 8, 'stack', `<div class="rowline">${n('spd', '', 'x3')}<span class="k">${U.speedU}</span></div>${seg('spd', 24, 'rampy')}`),
    digital: () => d(7, 5, 'mid', `${n('spd', '', 'x4')}<span class="k">${U.speedU}</span>`, 60),
  } },
  power: { live: true, styles: {
    bar: powerMeter,
    ring: T => ringPower(T),
    columns: T => d(11, 9, 'side', `<div class="updown"><div class="use"><i data-h="out"></i></div><div class="regen"><i data-h="regen"></i></div></div><div class="col"><span class="k use">${T.drivePower}</span>${n('pwr', 'kW', 'x3')}<span class="k regen">${T.regen}</span></div>`),
    segments: T => d(16, 6, 'stack', `<div class="rowline"><span class="k regen">${T.regen}</span>${n('pwr', 'kW', 'x2')}<span class="k use">${T.drivePower}</span></div><div class="pairseg">${seg('regen', 12, 'regen rev')}${seg('out', 12, 'use')}</div>`),
    history: { html: T => d(14, 7, 'stack', `<div class="rowline"><span class="k">${T.power} · 2 ${T.minShort}</span>${n('pwr', 'kW', 'x1')}</div>${PLOT}`), init: history },
    digital: T => d(8, 5, 'mid', `${n('pwr', '', 'x3 tone')}<span class="k">kW</span>`, 60),
  } },
  energy: { styles: {
    classic: energyCard,
    ring: T => svg('0 0 240 206', `${scaleMarks(120, 116, 86)}<path class="track" d="${arc(120, 116, 98, -120, 120)}"/><path class="val charge" d="${arc(120, 116, 98, -120, 120)}" pathLength="100" data-arc="soc" data-tone-of="soc"/>${tx(120, 124, ts('soc', '%'), 'big half')}${tx(120, 152, '<tspan data-r="rangeU">–</tspan>', 'charge-now')}${tx(120, 196, T.battery, 'cap')}`),
    cell: () => d(14, 7, 'mid', `<div class="bigcell" data-tone-of="soc"><i data-w="soc"></i><b class="n x2"><span data-r="soc">–</span><small>%</small></b></div>${n('range', U.distU)}`),
    segments: T => d(16, 6.5, 'stack', `<div class="rowline">${n('soc', '%', 'x2')}${n('range', U.distU, 'x1')}</div>${seg('soc', 20, 'charge')}<span class="k" data-if="charging">${T.chargePower} <b data-r="cKw">–</b> kW</span>`),
    column: T => d(10, 9, 'side', `<div class="tank" data-tone-of="soc"><i data-h="soc"></i></div><div class="col"><span class="k">${T.battery}</span>${n('soc', '%', 'x3')}${n('range', U.distU)}</div>`),
    range: T => d(11, 6.5, 'mid', `<span class="k">${T.range}</span>${n('range', U.distU, 'x4')}${soc('slim')}`, 40),
  } },
  use: { styles: {
    classic: { html: T => d(26, 9, 'usebox', `${useHead(T)}<div class="curve"></div>`, 16), init: useCurve(false) },
    curve: { html: () => '<div class="curve"></div>', init: useCurve(false) },
    bars: { html: T => d(26, 9, 'usebox', `${useHead(T)}<div class="curve"></div>`, 16), init: useCurve(true) },
    compare: T => d(16, 7, 'stack', `${title('useCap')}<div class="cmp"><span>${T.useTrip}</span>${bar('useTrip')}${n('useTrip')}<span>${T.useAll}</span>${bar('useAll', 'amber')}${n('useAll')}</div><div class="rowline"><span class="k">${U.useU}</span><span class="k">${T.used} <b data-r="kwh">–</b> kWh</span></div>`),
    ring: T => svg('0 0 240 206', `${scaleMarks(120, 116, 86)}${gauge(120, 116, 98, -120, 120, 'inst')}${tx(120, 126, '<tspan data-r="inst">–</tspan>', 'big half')}${tx(120, 150, U.useU, 'cap')}${tx(120, 172, T.instant, 'cap')}${tx(120, 196, '<tspan data-r="tripCap">–</tspan> <tspan data-r="kwh">–</tspan> kWh', 'cap')}`),
    digital: T => d(12, 8.3, 'mid', `<span class="k">${T.useTrip}</span>${n('useTrip', U.useU, 'x3')}<span class="k">${T.useAll} <b data-r="useAll">–</b></span><span class="k">${T.used} <b data-r="kwh">–</b> kWh</span>`, 40),
  } },
  map: { styles: {
    classic: { html: T => `<div class="navbox">${d(26, 5.2, 'route', `<div class="desthead"><span class="k">${T.destination}</span>${dest}</div><div class="line" data-if="route">${routeCells(T)}</div>`, 15)}${mapHtml(T)}<div class="profile"><span class="k" data-r="profCap">–</span>${PLOT}</div></div>`, init: (el, env) => both(initMap(el, env), profile(el)) },
    clean: { html: mapHtml, init: initMap },
    card: { html: T => `${mapHtml(T)}<div class="float" data-if="route">${dest}<div class="line">${routeCells(T)}</div></div>`, init: initMap },
    split: { html: T => `<div class="splitmap">${mapHtml(T)}${d(9, 15, 'rows', `${dest}<div class="rowsin" data-if="route">${routeCells(T)}</div>`, 18)}</div>`, init: initMap },
    round: { html: T => `${mapHtml(T)}<small class="att">© OpenStreetMap</small>`, init: initMap },
    speed: { html: T => `${mapHtml(T)}<div class="chip"><b data-r="spd">–</b><small>${U.speedU}</small></div><div class="strip" data-if="route"><b data-r="eta">–</b><span><span data-r="toGo">–</span> ${U.distU}</span><span data-r="timeLeft">–</span></div>`, init: initMap },
  } },
  route: { styles: {
    classic: navigation,
    progress: T => d(20, 6.5, 'stack', `${dest}<div class="way" data-if="route"><i data-w="way"></i><u data-l="way"></u></div><div class="rowline" data-if="route"><span class="k"><span data-r="toGo">–</span> ${U.distU} · <span data-r="timeLeft">–</span></span>${n('eta')}</div>`),
    arrival: T => d(13, 7, 'mid', `<span class="k">${T.arrival}</span>${n('eta', '', 'x4')}${dest}`, 40),
    rows: T => d(14, 10, 'rows', `${dest}<div class="rowsin" data-if="route">${routeCells(T)}</div>`, 22),
    banner: T => d(26, 2.6, 'rowline', `${dest}<span data-if="route">${n('toGo', U.distU)}</span><span data-if="route">${n('eta')}</span>`),
  } },
  height: { styles: {
    classic: terrain,
    bars: { html: T => d(18, 7, 'stack', `<div class="rowline"><span class="k">${T.elevation}</span>${n('ele', U.heightU, 'x1')}</div>${PLOT}`), init: profileBars },
    line: { html: T => d(18, 6, 'lineonly', `${PLOT}<div class="rowline over">${n('ele', U.heightU, 'x1')}${n('grd')}</div>`), init: profile },
    slope: T => d(13, 8, 'mid', `<svg class="pic" viewBox="-10 -14 168 88" aria-hidden="true"><g data-rot="slope" data-c="74 50"><path class="road" d="M-60 51H210"/>${carSide()}</g></svg><div class="line">${n('grd', '', 'x1')}${n('ele', U.heightU)}</div>`),
    digital: T => d(10, 6, 'mid', `<span class="k">${T.elevation}</span>${n('ele', U.heightU, 'x3')}${n('grd', '', 'dimmed')}`, 40),
  } },
  heading: { live: true, styles: {
    dial: compass,
    arrow: () => svg('0 0 200 200', `<circle class="well inner" cx="100" cy="78" r="74"/>${times(32, i => line(100, 78, 70, i % 4 ? 67 : 62, i * 11.25, i % 4 ? "" : "strong"))}<g data-rot="hdg" data-c="100 78"><path class="arrow" d="M100 18l36 104-36-24-36 24z"/><path fill="#ffffff52" stroke="none" d="M100 18v80l-36 24Z"/></g>${tx(100, 182, '<tspan data-r="hdg">–</tspan>', 'pnow')}`),
    letter: T => d(7, 5.5, 'mid', `${n('pt', '', 'x4')}<span class="k" data-r="deg">–</span>`, 60),
    dots: () => svg('0 0 200 200', `<circle class="well inner" cx="100" cy="100" r="78"/>${times(8, i => { const [x, y] = pt(100, 100, 78, i * 45).split(' '); return `<circle class="pdot" data-pt="${i}" cx="${x}" cy="${y}" r="${i % 2 ? 7 : 11}"/>`; })}${tx(100, 106, '<tspan data-r="pt">–</tspan>', 'big mid2')}${tx(100, 132, '<tspan data-r="deg">–</tspan>', 'cap')}`),
    banner: T => d(13, 2.6, 'rowline', `<span class="k">${T.heading}</span>${n('hdg', '', 'x1')}`),
  } },
  trip: { styles: {
    classic: T => d(17, 8.6, 'head trip-summary', `${title('tripCap')}<div class="cells2">${c(T.distance, 'km', U.distU)}${c(T.duration, 'time')}${c(T.avgSpeed, 'avg', U.speedU)}${c(T.maxSpeed, 'max', U.speedU)}</div>`, 20),
    rows: T => d(15, 9.5, 'rows', `${title('tripCap')}<div class="rowsin">${c(T.distance, 'km', U.distU)}${c(T.duration, 'time')}${c(T.avgSpeed, 'avg', U.speedU)}${c(T.maxSpeed, 'max', U.speedU)}${c(T.used, 'kwh', 'kWh')}</div>`, 22),
    tiles: T => d(18, 8.4, 'tiles', `${c(T.distance, 'km', U.distU)}${c(T.duration, 'time')}${c(T.avgSpeed, 'avg', U.speedU)}${c(T.maxSpeed, 'max', U.speedU)}${c(T.used, 'kwh', 'kWh')}${c(T.battery, 'socSpan')}`, 24),
    focus: T => d(13, 7.5, 'mid', `<span class="k" data-r="tripCap">–</span>${n('km', U.distU, 'x4')}<div class="line"><b data-r="time">–</b>${n('avg', U.speedU)}</div>`, 40),
    battery: T => d(16, 7.5, 'stack', `<div class="rowline"><span class="k" data-r="tripCap">–</span>${n('kwh', 'kWh')}</div><div class="span"><i data-l="levelB" data-w="levelD"></i></div><div class="rowline">${n('socA', '', 'x1')}<span class="k"><span data-r="km">–</span> ${U.distU} · <span data-r="time">–</span></span>${n('socB', '', 'x1')}</div>`),
    banner: T => d(26, 2.6, 'rowline', `<span class="k" data-r="tripCap">–</span>${n('km', U.distU)}<b data-r="time">–</b>${n('avg', U.speedU)}`),
  } },
  climate: { styles: {
    classic: climateView,
    duo: T => d(16, 5.5, 'duo', `<div class="col"><span class="k">${T.inside}</span>${n('inside', '°', 'x3')}</div><div class="col"><span class="k">${T.outside}</span>${n('outside', '°', 'x3')}</div>`, 34),
    thermo: T => d(15, 8, 'duo', `${thermo(T.inside, 'inT', 'inside')}${thermo(T.outside, 'outT', 'outside')}`),
    bars: T => d(16, 7, 'stack', `${title('', T.climate)}<div class="cmp"><span>${T.inside}</span>${bar('inT', 'amber')}${n('inside', '°')}<span>${T.outside}</span>${bar('outT')}${n('outside', '°')}</div>`),
    cabin: T => d(14, 8.5, 'mid', `<div class="cabin"><svg class="pic" viewBox="0 -2 148 56" aria-hidden="true">${carSide()}</svg>${n('inside', U.tempU, 'x1')}</div><div class="line"><span class="k">${T.outside} <b data-r="outside">–</b> ${U.tempU}</span><span class="k">${T.lamp.climate} <b data-r="climate">–</b></span></div>`),
    banner: T => d(22, 2.6, 'rowline', `<span><span class="k">${T.inside}</span> ${n('inside', U.tempU)}</span><span><span class="k">${T.outside}</span> ${n('outside', U.tempU)}</span>`),
  } },
  tyres: { styles: {
    classic: pressureView,
    grid: () => d(12, 7, 'tiles two', wheels.map(k => `<div class="c mid" data-tone-of="${k}">${n(k, U.pressU, 'x1')}</div>`).join(''), 30),
    rings: () => svg('0 0 240 200', wheels.map((k, i) => { const x = i % 2 ? 180 : 60, y = i < 2 ? 54 : 150; return `<g data-tone-of="${k}"><circle class="well" cx="${x}" cy="${y}" r="27"/>${gauge(x, y, 38, -135, 135, 'p' + k)}${tx(x, y + 8, `<tspan data-r="${k}">–</tspan>`, 'pnow')}</g>`; }).join('') + tx(120, 106, U.pressU, 'cap')),
    rows: T => d(15, 6, 'rows', `<div class="rowsin"><div class="c"><span>${T.front}</span><span class="pairn">${tyre('fl')}${tyre('fr')}</span></div><div class="c"><span>${T.rear}</span><span class="pairn">${tyre('rl')}${tyre('rr')}</span></div></div><span class="k">${T.tyres} · ${U.pressU}</span>`),
    columns: () => d(13, 8, 'cols4', wheels.map(k => `<div class="col" data-tone-of="${k}"><div class="tank small"><i data-h="p${k}"></i></div>${tyre(k)}</div>`).join('')),
    banner: T => d(20, 2.6, 'rowline', `<span class="k">${T.tyres}</span><span class="pairn">${tyre('fl')}${tyre('fr')}<em>/</em>${tyre('rl')}${tyre('rr')}</span><small>${U.pressU}</small>`),
  } },
  status: { styles: {
    classic: T => d(26, 6.4, 'vehicle-status', `<div>${gears()}<strong class="mode" data-r="mode" data-tone-of="mode">–</strong></div>${lamps(T, [], LAMPS.slice(0, 5))}${lamps(T, [], LAMPS.slice(5))}`, 20),
    gears: () => d(13, 3.4, 'mid', gears().replace('gears"', 'gears wide"'), 60),
    letter: () => d(8, 5.5, 'mid', '<b class="n x4 gearnow" data-r="gear">–</b><strong class="mode" data-r="mode" data-tone-of="mode">–</strong>', 60),
    rows: T => d(15, 12, 'checks', LAMPS.map(k => `<div data-lamp="${k}">${T.lamp[k]}<i></i></div>`).join(''), 20),
    alerts: T => d(18, 4.2, 'mid alerts', `${lamps(T)}<span class="k ok" data-if="calm">${T.allGood}</span>`, 24),
  } },
  figures: { styles: {
    classic: T => d(26, 9.2, 'strip4', `<div data-if="charging">${chargeCells(T)}</div><div data-if="!charging">${c(T.distance, 'km', U.distU)}${c(T.duration, 'time')}${c(T.avgSpeed, 'avg', U.speedU)}${c(T.maxSpeed, 'max', U.speedU)}</div>
      <div>${c(T.used, 'kwh', 'kWh')}${c(T.battery, 'socSpan')}${c(T.inside, 'inside', U.tempU)}${c(T.outside, 'outside', U.tempU)}</div><div>${c(T.odo, 'odo', U.distU)}<div class="c wide2"><span>${T.tyresFR}</span><span class="pairn">${tyre('fl')}${tyre('fr')}<em>/</em>${tyre('rl')}${tyre('rr')}</span></div>${c(T.lamp.climate, 'climate')}</div>`, 20),
    tiles: T => d(26, 9, 'tiles four', `${c(T.distance, 'km', U.distU)}${c(T.duration, 'time')}${c(T.used, 'kwh', 'kWh')}${c(T.useTrip, 'useTrip', U.useU)}${c(T.range, 'range', U.distU)}${c(T.inside, 'inside', U.tempU)}${c(T.outside, 'outside', U.tempU)}${c(T.odo, 'odo', U.distU)}`, 22),
    rows: T => d(16, 15, 'rows', `<div class="rowsin">${c(T.distance, 'km', U.distU)}${c(T.duration, 'time')}${c(T.avgSpeed, 'avg', U.speedU)}${c(T.used, 'kwh', 'kWh')}${c(T.range, 'range', U.distU)}${c(T.inside, 'inside', U.tempU)}${c(T.outside, 'outside', U.tempU)}${c(T.odo, 'odo', U.distU)}</div>`, 22),
    focus: T => d(24, 6, 'heads', `${c(T.range, 'range', U.distU)}${c(T.distance, 'km', U.distU)}${c(T.outside, 'outside', U.tempU)}`, 40),
    banner: T => d(32, 2.6, 'rowline', `${n('km', U.distU)}<b data-r="time">–</b>${n('kwh', 'kWh')}${n('range', U.distU)}${n('outside', U.tempU)}`),
  } },
  sentry: { styles: {
    ...family(T => T.W.type.sentry, T => [[T.x.sentryNow, 'snNow'], [T.x.since, 'snFor'], [T.x.today, 'snToday'], [T.x.thisStay, 'snPark']]),
    classic: sentryView,
    shield: T => d(11, 9.5, 'mid', `${SHIELD}<b data-r="snText" data-tone-of="sentry">–</b><span class="k" data-r="snFor">–</span>`, 34),
    ring: T => svg('0 0 240 206', `${scaleMarks(120, 116, 86)}${gauge(120, 116, 98, -120, 120, 'snShare')}${tx(120, 118, '<tspan data-r="snPark">–</tspan>', 'charge-now')}${tx(120, 144, T.x.thisStay, 'cap')}${tx(120, 196, T.W.type.sentry, 'cap')}`),
    digital: T => d(11, 6, 'mid', `<span class="k">${T.W.type.sentry}</span><b class="n x3" data-r="snNow" data-tone-of="sentry">–</b><span class="k">${T.x.today} <b data-r="snToday">–</b></span>`, 40),
  } },
  charging: { styles: {
    ...family(T => T.W.type.charging, T => [[T.chargePower, 'cKw', 'kW'], [T.supply, 'cSupply'], [T.added, 'cKwh', 'kWh'], [T.untilFull, 'cLeft'], [T.x.phases, 'cPhases'], [T.limit, 'cLimit']], 'cState'),
    classic: sessionView('charging', T => [[T.chargePower, 'cKw', 'kW'], [T.added, 'cKwh', 'kWh'], [T.supply, 'cSupply'], [T.untilFull, 'cLeft']]),
    ring: T => svg('0 0 240 206', `${scaleMarks(120, 116, 86)}<path class="track" d="${arc(120, 116, 98, -120, 120)}"/><path class="val charge" d="${arc(120, 116, 98, -120, 120)}" pathLength="100" data-arc="cPower"/>${tx(120, 124, ts('cKw', 'kW'), 'big mid2')}${tx(120, 152, '<tspan data-r="cSupply">–</tspan>', 'cap')}${tx(120, 196, '<tspan data-r="cState">–</tspan>', 'cap')}`),
    bars: T => d(17, 8, 'stack', `<div class="rowline"><span class="k" data-r="cState">–</span>${n('cLeft')}</div><div class="cmp"><span>${T.battery}</span>${bar('soc', 'cells')}${n('soc', '%')}<span>${T.power}</span>${bar('cPower')}${n('cKw', 'kW')}<span>${T.x.current}</span>${bar('cAmps', 'amber')}${n('cAmpText', 'A')}</div>`),
    plug: T => d(16, 9, 'rows', `<div class="rowsin">${c(T.x.port, 'cPort')}${c(T.x.plug, 'cPlug')}${c(T.x.limitA, 'cMax', 'A')}${c(T.limit, 'cLimit')}${c(T.x.sched, 'cSched')}</div>`, 22),
    scene,
  } },
  doors: { styles: {
    classic: openingsView,
    top: () => '<svg class="dash cartop" viewBox="-18 -8 96 120" role="presentation">' + carTop() + doorMarks() + '</svg>',
    list: T => d(17, 15, 'checks', OPENINGS.map(k => `<div data-lamp="${k}">${T.lamp[k]}<i></i></div>`).join(''), 20),
    grid: T => d(26, 7.4, 'lampgrid', OPENINGS.map(k => `<div data-lamp="${k}">${T.lamp[k]}</div>`).join(''), 20),
    alerts: T => d(17, 4.2, 'mid alerts', `${lamps(T, [], OPENINGS)}<span class="k ok" data-if="shut">${T.x.allShut}</span>`, 24),
  } },
  cabin: { styles: {
    ...family(T => T.W.type.cabin, T => [[T.inside, 'inside', U.tempU], [T.outside, 'outside', U.tempU], [T.x.someone, 'someone'], [T.lamp.climate, 'climate'], [T.x.keeper, 'keeper'], [T.x.pre, 'pre']]),
    classic: cabinView,
    seats: T => d(17, 8, 'duo', `<div class="col"><span class="k">${T.inside}</span>${n('inside', '°', 'x3')}</div><div class="col"><span class="k">${T.x.keeper}</span><b data-r="keeper">–</b></div><div class="col"><span class="k">${T.outside}</span>${n('outside', '°', 'x3')}</div>`, 30),
    bars: T => d(17, 9, 'stack', `<div class="cmp"><span>${T.inside}</span>${bar('inT', 'amber')}${n('inside', '°')}<span>${T.outside}</span>${bar('outT')}${n('outside', '°')}</div><span class="k">${T.lamp.climate} <b data-r="climate">–</b> · ${T.x.keeper} <b data-r="keeper">–</b></span>`),
    comfort: T => d(16, 10, 'rows', `<div class="rowsin">${c(T.lamp.climate, 'climate')}${c(T.x.keeper, 'keeper')}${c(T.x.someone, 'someone')}${c(T.x.pre, 'pre')}</div>`, 22),
  } },
  parking: { styles: {
    ...family(null, T => [[T.duration, 'pkFor'], [T.x.lost, 'pkLoss'], [T.W.type.sentry, 'snPark'], [T.battery, 'pkSpan'], [T.x.st.asleep, 'pkAsleep'], [T.x.lostRange, 'pkRange', U.distU]], 'pkCap'),
    classic: sessionView('parking', T => [[T.duration, 'pkFor'], [T.x.lost, 'pkLoss'], [T.W.type.sentry, 'snPark'], [T.x.st.asleep, 'pkAsleep']]),
    place: T => d(20, 7.4, 'stack', `<div><span class="k" data-r="pkCap">–</span><b class="dest" data-r="pkPlace">–</b></div><div class="line">${c(T.duration, 'pkFor')}${c(T.x.lost, 'pkLoss')}${c(T.W.type.sentry, 'snPark')}</div>`, 22),
    focus: T => d(15, 7.5, 'mid', `<span class="k" data-r="pkCap">–</span>${n('pkFor', '', 'x2')}<div class="line">${n('pkLoss')}<b data-r="pkSpan">–</b></div>`, 34),
    shares: T => d(18, 8.4, 'stack', `<div class="rowline"><span class="k" data-r="pkCap">–</span>${n('pkFor')}</div><div class="cmp"><span>${T.x.st.asleep}</span>${bar('pkNap')}${n('pkAsleep')}<span>${T.W.type.sentry}</span>${bar('snShare', 'red')}${n('snPark')}</div>`),
  } },
  today: { styles: {
    ...family(T => T.x.today, T => [[T.distance, 'tdKm', U.distU], [T.duration, 'tdTime'], [T.used, 'tdKwh', 'kWh'], [T.useTrip, 'tdUse', U.useU], [T.x.drives, 'tdN'], [T.x.week, 'wkKm', U.distU]]),
    classic: todayView,
    week: { html: T => d(18, 9, 'stack', `<div class="rowline"><span class="k">${T.x.week}</span>${n('wkKm', U.distU, 'x1')}</div>${PLOT}<div class="days">${times(7, i => `<span data-r="day${i}">–</span>`)}</div>`), init: weekBars },
    focus: T => d(14, 7.5, 'mid', `<span class="k">${T.x.today}</span>${n('tdKm', U.distU, 'x4')}<div class="line"><b data-r="tdTime">–</b>${n('tdKwh', 'kWh')}</div>`, 40),
    compare: T => d(20, 9, 'versus', `<span></span><span class="k">${T.x.today}</span><span class="k">${T.x.week}</span><span class="k">${T.distance}</span>${n('tdKm', U.distU)}${n('wkKm', U.distU)}<span class="k">${T.duration}</span>${n('tdTime')}${n('wkTime')}<span class="k">${T.used}</span>${n('tdKwh', 'kWh')}${n('wkKwh', 'kWh')}<span class="k">${T.useTrip}</span>${n('tdUse')}${n('wkUse')}`, 22),
  } },
  software: { styles: {
    ...family(T => T.W.type.software, T => [[T.x.version, 'swVersion'], [T.x.update, 'swUpdate'], [T.x.model, 'swModel'], [T.odo, 'odo', U.distU], [T.x.installed, 'swSince'], [T.x.screen, 'swScreen']]),
    classic: softwareView,
    focus: T => d(13, 6.4, 'mid', `<span class="k">${T.x.version}</span>${n('swVersion', '', 'x2')}<span class="k" data-r="swUpdate" data-tone-of="update">–</span>`, 40),
    odo: T => d(13, 6, 'mid', `<span class="k">${T.odo}</span>${n('odo', U.distU, 'x3')}<span class="k" data-r="swModel">–</span>`, 40),
  } },
  health: { styles: {
    ...family(T => T.W.type.health, T => [[T.x.full, 'hFull', U.distU], [T.x.vsNew, 'hNew'], [T.x.capacity, 'hKwh', 'kWh'], [T.x.cycles, 'hCycles'], [T.x.usable, 'hUsable', '%']]),
    classic: healthView,
    ring: T => svg('0 0 240 206', `${scaleMarks(120, 116, 86)}<path class="track" d="${arc(120, 116, 98, -120, 120)}"/><path class="val charge" d="${arc(120, 116, 98, -120, 120)}" pathLength="100" data-arc="health"/>${tx(120, 124, '<tspan data-r="hShare">–</tspan>', 'big mid2')}${tx(120, 152, ts('hKwh', 'kWh'), 'charge-now')}${tx(120, 196, T.W.type.health, 'cap')}`),
    cell: T => d(15, 7.4, 'mid', `<div class="bigcell"><i data-w="health"></i><b class="n x2" data-r="hShare">–</b></div><span class="k">${T.x.full} <b data-r="hFull">–</b> ${U.distU}</span>`),
    focus: T => d(13, 6.6, 'mid', `<span class="k">${T.x.full}</span>${n('hFull', U.distU, 'x4')}<span class="k">${T.x.vsNew} <b data-r="hNew">–</b></span>`, 40),
  } },
  lastcharge: { styles: {
    ...family(T => T.x.lastCharge, T => [[T.added, 'lcKwh', 'kWh'], [T.x.cost, 'lcCost'], [T.battery, 'lcSpan'], [T.duration, 'lcTime'], [T.x.peak, 'lcPeak', 'kW'], [T.x.when, 'lcWhen']]),
    classic: sessionView('lastcharge', T => [[T.added, 'lcKwh', 'kWh'], [T.x.cost, 'lcCost'], [T.duration, 'lcTime'], [T.x.peak, 'lcPeak', 'kW']]),
    place: T => d(20, 7.4, 'stack', `<div><span class="k">${T.x.lastCharge} · <span data-r="lcWhen">–</span></span><b class="dest" data-r="lcPlace">–</b></div><div class="line">${c(T.added, 'lcKwh', 'kWh')}${c(T.battery, 'lcSpan')}${c(T.x.cost, 'lcCost')}</div>`, 22),
    battery: T => d(16, 7.5, 'stack', `<div class="rowline"><span class="k">${T.x.lastCharge}</span>${n('lcKwh', 'kWh')}</div><div class="span green"><i data-l="lcA" data-w="lcD"></i></div><div class="rowline">${n('lcFrom', '', 'x1')}<span class="k" data-r="lcTime">–</span>${n('lcTo', '', 'x1')}</div>`),
    focus: T => d(14, 7.5, 'mid', `<span class="k">${T.x.lastCharge}</span>${n('lcKwh', 'kWh', 'x4')}<div class="line"><b data-r="lcSpan">–</b><b data-r="lcCost">–</b></div>`, 40),
  } },
  day: { styles: {
    timeline: daySummary(false),
    clock: { html: dayClock, init: describeDay(dayRing) },
    shares: daySummary(true),
    rows: T => d(15, 11, 'day-rows', STATES.map(k => `<div class="${k}">${dayLabel(T, k)}${bar(k)}</div>`).join(''), 22),
    banner: { html: () => d(24, 2.1, 'day-banner', '<span data-r="h0">–</span><div class="dayline"></div><span data-r="h4">–</span>'), init: describeDay(dayLine) },
  } },
};
const both = (...l) => ({ update(m) { for (const x of l) x.update?.(m); }, frame(F) { for (const x of l) x.frame?.(F); }, resize() { for (const x of l) x.resize?.(); }, close() { for (const x of l) x.close?.(); } });
export const styleOf = (t, s) => Object.hasOwn(TYPES[t].styles, s) ? s : Object.keys(TYPES[t].styles)[0];
export const COLORS = ['blue', 'teal', 'violet', 'amber', 'rose', 'white'];

/* Connects markup with values:
   data-r text · data-arc/-w/-h/-l a share (0…1) as arc, width, height, position · data-seg lit parts · data-rot a turn
   data-if shown or not · data-tone-of the state of a value · data-lamp, data-g, data-pt lamps, gears, compass points */
/* Connects the markup of a widget with the values. The elements are looked up once, by their data attributes:
     data-r text · data-w, -h, -l width, height, distance from the left as a share · data-arc how much of an arc is drawn
     data-seg lit segments · data-rot rotation · data-if shown only when true · data-tone-of colour · data-lamp warning light */
export function bind(root) {
  const all = s => [...root.querySelectorAll(s)], group = (s, k) => all(s).map(e => [e, e.dataset[k]]);
  const texts = group('[data-r]', 'r'), arcs = group('[data-arc]', 'arc'), ws = group('[data-w]', 'w'), hs = group('[data-h]', 'h'), ls = group('[data-l]', 'l'), segs = group('[data-seg]', 'seg').map(([e, k]) => [[...e.children], k]);
  const tips = all('[data-tip]').map(e => [e, ...e.dataset.tip.split(' ').map(Number)]);
  const rots = all('[data-rot]').map(e => [e, e.dataset.rot, e.dataset.c]), ifs = group('[data-if]', 'if'), tones = group('[data-tone-of]', 'toneOf'), lampL = group('[data-lamp]', 'lamp'), gearL = group('[data-g]', 'g'), gearBox = all('[data-gears]'), pts = group('[data-pt]', 'pt'), titles = group('[data-title]', 'title'), cellsL = group('[data-cell]', 'cell');
  const powers = all('[data-power]').map(e => [e, ...e.dataset.power.split(',').map(Number)]);
  const set = (e, k, v) => { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }, pc = v => `${(Math.max(0, Math.min(1, v)) * 100).toFixed(2)}%`;
  // v: shares and angles; only the ones in v are touched
  function values(v) {
    if ('spd' in v) for (const [e, x, y, start, sweep] of tips) {
      set(e, 'visibility', v.spd > .002 ? 'visible' : 'hidden');
      set(e, 'transform', `rotate(${start + Math.min(1, v.spd) * sweep} ${x} ${y})`);
    }
    for (const [e, k] of arcs) if (k in v) { set(e, 'stroke-dasharray', `${(Math.max(0, Math.min(1, v[k])) * 100).toFixed(2)} 200`); set(e, 'visibility', v[k] > .002 ? 'visible' : 'hidden'); }
    for (const [e, k] of ws) if (k in v) e.style.width = pc(v[k]);
    for (const [e, k] of hs) if (k in v) e.style.height = pc(v[k]);
    for (const [e, k] of ls) if (k in v) e.style.left = pc(v[k]);
    for (const [e, k] of segs) if (k in v) { const on = Math.round(v[k] * e.length); e.forEach((x, i) => x.classList.toggle('on', i < on)); }
    for (const [e, k, at] of rots) if (k in v) set(e, 'transform', `rotate(${v[k].toFixed(1)} ${at})`);
    if ('out' in v) for (const [e, px, half] of powers) { set(e, 'x', (px - v.regen * half).toFixed(1)); set(e, 'width', ((v.regen + v.out) * half).toFixed(1)); set(e, 'class', v.regen > 0 ? 'regen' : 'use'); }
  }
  let size = '';
  function update(m) {
    let now = '';
    for (const [e, k] of texts) { const t = m.t[k] ?? '–'; now += t.length + ','; if (e.textContent !== t) e.textContent = t; }
    for (const [e, k] of ifs) { const on = k[0] === '!' ? !m.s[k.slice(1)] : !!m.s[k]; now += +on; e.toggleAttribute('hidden', !on); }
    for (const [e, k] of tones) set(e, 'data-tone', m.tone[k] ?? '');
    for (const [e, k] of lampL) { const on = m.lamps[k] ?? ''; now += on.length; if (e.dataset.on !== on) e.dataset.on = on; set(e, 'aria-hidden', String(!on)); }
    for (const [e, k] of gearL) e.classList.toggle('on', k === m.gear);
    for (const e of gearBox) set(e, 'aria-label', m.t.gearText);
    for (const [e, k] of titles) if (e.title !== m[k]) e.title = m[k];
    for (const [e, k] of pts) e.classList.toggle('on', +k === m.point);
    for (const [e, k] of cellsL) { set(e, 'width', (k * m.f.soc).toFixed(1)); set(e, 'class', m.tone.soc === 'low' ? 'low' : 'charge'); }
    values(m.f);
    const changed = now !== size; size = now; return changed; // whether the text may need another size
  }
  values(Object.fromEntries([...arcs, ...ws, ...hs, ...ls, ...segs].map(([, k]) => [k, 0]))); // empty until the first value
  return { update, values };
}

/* Puts one widget into its box. env: { T, f, demo } */
export function mount(host, w, env) {
  const s = styleOf(w.t, w.s), def = TYPES[w.t].styles[s];
  const alternate = w.t !== 'day' && s !== 'compact' && s !== Object.keys(TYPES[w.t].styles)[0];
  const icon = alternate && markedStyles.has(s) && variantIcons[sharedIcon[w.t] ?? w.t];
  const badge = icon ? `<svg class="variant-icon" aria-hidden="true" viewBox="0 0 20 20"><path d="${icon}"/></svg>` : '';
  host.className = `w w-${w.t} st-${s}${alternate ? ' variant' : ''}${icon ? ' marked' : ''}`;
  host.innerHTML = `<div class="wb">${badge}${(def.html ?? def)(env.T)}</div>`;
  const b = bind(host), more = def.init?.(host, env) ?? {}, texts = [...host.querySelectorAll('.d')];
  // Long words, other units or an odd shape: make the text smaller until everything is inside.
  function fit() {
    for (const e of texts) {
      if (!e.clientWidth) continue; let k = 1; e.style.setProperty('--fit', 1);
      for (let i = 0; i < 4; i++) { const r = Math.min(e.clientWidth / e.scrollWidth, e.clientHeight / e.scrollHeight); if (r >= .995) break; k *= Math.max(.5, r) * .99; e.style.setProperty('--fit', k.toFixed(3)); }
    }
  }
  const sized = new ResizeObserver(() => { fit(); more.resize?.(); }); sized.observe(host.firstElementChild);
  return {
    update(m) {
      const changed = b.update(m);
      more.update?.(m);
      // Measure the current layout, including any change to the number of visible alerts.
      if (changed) fit();
    },
    frame(F) { b.values(F); more.frame?.(F); },
    close() { sized.disconnect(); more.close?.(); },
  };
}

// The fixed driving view shares the same bindings, motion, map and trip widgets as the editor.
export function simpleBoard(ck, env) {
  const { T } = env, el = document.createElement('section');
  el.className = 'simple-board';
  const ticks = times(23, i => line(240, 176, 131, i % 2 ? 126 : 121, i * 10 - 110, i % 2 ? '' : 'strong'));
  const speed = svg('86 20 308 216', gauge(240, 176, 146, -110, 110, 'spd') + ticks +
    tx(240, 191, '<tspan data-r="spd">–</tspan>', 'big') + tx(240, 218, U.speedU, 'cap'));
  el.innerHTML = `<div class="simple-instruments wb">
    <div class="simple-speed">${speed}<span class="simple-spoken">${T.speed} <span data-r="spd">–</span> ${U.speedU}</span></div>
    <div class="simple-power"><div><span>${T.regen}</span><strong><span data-r="pwr">–</span> <small>kW</small></strong><span>${T.drivePower}</span></div>${split(false)}</div>
    <div class="simple-battery">
      <div>${T.currentBattery}<b data-r="socP" data-tone-of="soc">–</b></div>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7"/></svg>
      <div hidden data-if="route">${T.arrivalBattery}<b data-r="atArrival">–</b></div>
      <div data-if="!route">${T.range}<b data-r="rangeU">–</b></div>
    </div>
  </div>
  <div class="simple-journey">
    <div class="simple-destination"><div>${dest}<strong hidden data-if="route"><span data-r="eta">–</span> <small>${T.arrival}</small></strong></div>
      <div hidden data-if="route">${T.toGo} <span data-r="toGo">–</span> ${U.distU} · <span data-r="timeLeft">–</span></div>
    </div>
    <div data-host="map"></div>
    <div class="simple-details" hidden>${T.elevation} <span data-r="ele">–</span> ${U.heightU}
      <section data-host="figures"></section><section data-host="use"></section>
    </div>
    <button class="simple-toggle" aria-expanded="false">${T.tripDetails} <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg></button>
  </div>`;
  ck.append(el);
  const b = bind(el), map = el.querySelector('[data-host=map]'), details = el.querySelector('.simple-details'), toggle = el.querySelector('.simple-toggle');
  const digits = el.querySelector('.simple-speed .big');
  const views = [mount(map, { t: 'map', s: 'clean' }, env)];
  let last;
  toggle.onclick = () => {
    map.hidden = !map.hidden; details.hidden = !map.hidden;
    toggle.setAttribute('aria-expanded', String(map.hidden));
    if (map.hidden && views.length === 1) for (const t of ['figures', 'use']) {
      const w = mount(details.querySelector(`[data-host="${t}"]`), { t, s: 'classic' }, env);
      views.push(w); if (last) w.update(last);
    }
  };
  return {
    update(m) { last = m; digits.classList.toggle('three', m.t.spd.length >= 3); b.update(m); for (const view of views) view.update(m); },
    frame(F) { b.values(F); for (const view of views) view.frame(F); },
    close() { for (const view of views) view.close(); el.remove(); },
  };
}
