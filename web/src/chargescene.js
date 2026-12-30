// The charging panel of the Cockpit: a car of glass with its battery, the energy that flows into it, the figures and
// the curves of this charge. It is a style of the widget "charging" (widgets.js) and fills the page during a charge (cockpit.js).
// Alternating current, direct current and Superchargers differ in colour, charger, way of the energy and movement.
import U from './units.js';
import timeChart from './chart.js';
import { glassCar } from './cars.js';

const has = v => typeof v === 'number' && Number.isFinite(v), n = v => +v.toFixed(1);
const CELLS = 24, CAR = [212, 34], GROUND = 216; // where the car's picture stands in the drawing of 760 x 236
let count = 0;

const ICONS = {
  ac: 'M9 3v5M15 3v5M6.5 8h11v3.500a5.5 5.5 0 0 1-11 0zM12 17v4',
  dc: 'M16 3 9.5 13H14l-1 8 7.5-11H15zM3.5 7.500h6M2.5 12h4.500M3.5 16.500h6',
  super: 'M13 2 4 14h6l-1 8 10-13h-7z',
};
// A polished shell, brushed aluminium edges and a recessed display.
function finishes(id) {
  const metal = (name, stops) => `<linearGradient id="${id}${name}">${stops.map(([offset, hex]) => `<stop offset="${offset}" stop-color="#${hex}"/>`).join('')}</linearGradient>`;
  return metal('alloy', [[0, '425670'], [.16, 'e2edfa'], [.34, '91a6bf'], [.8, '34485f'], [1, '101925']]) +
    metal('ceramic', [[0, '91a4ba'], [.08, 'ffffff'], [.45, 'edf4fc'], [.82, 'c9d6e5'], [.94, '91a6bf'], [1, '536882']]) +
    metal('recess', [[0, '710d21'], [.12, 'ff4155'], [.77, 'c91131'], [1, '570916']]) +
    `<linearGradient id="${id}face" x2=".28" y2="1"><stop stop-color="#53677e"/><stop offset=".34" stop-color="#263548"/><stop offset=".35" stop-color="#182535"/><stop offset="1" stop-color="#09121d"/></linearGradient>`;
}

function chargers(id) {
  const shell = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#${id}alloy)"/>
    <rect x="${x + 2}" y="${y + 1}" width="${w - 10}" height="${h - 3}" rx="${r - 1}" fill="url(#${id}face)" stroke="#bcd4ef" stroke-opacity=".7" stroke-width="1"/>`;
  const foot = `<rect x="24" y="207" width="80" height="9" rx="3" fill="url(#${id}alloy)"/><rect x="24" y="211" width="80" height="5" rx="2" fill="#121e2d"/>`;
  return `<g data-of="ac"><rect x="55" y="146" width="16" height="66" fill="url(#${id}alloy)"/><rect x="37" y="209" width="52" height="7" rx="3" fill="url(#${id}alloy)"/>
    ${shell(29, 68, 70, 88, 16)}<rect class="cs-screen" x="39" y="81" width="44" height="34" rx="7"/>
    <svg x="39" y="83" width="44" height="30" viewBox="0 0 44 30"><path class="cs-sine" d="M-44 15${'q5.5 -20 11 0t11 0'.repeat(5)}"/></svg>
    <text x="61" y="135">AC</text><path class="cs-base" d="M49 145H73"/></g>
  <g data-of="dc">${shell(25, 34, 74, 177, 12)}<rect class="cs-screen" x="33" y="47" width="52" height="38" rx="6"/><text x="59" y="71">DC</text>
    <path class="cs-base" d="M39 94H79"/><rect class="cs-screen" x="37" y="105" width="44" height="94" rx="7"/>
    <g class="cs-leds">${Array.from({ length: 6 }, (_, i) => `<rect x="43" y="${184 - i * 14}" width="32" height="7" rx="3" style="--i:${i}"/>`).join('')}</g>${foot}</g>
  <g data-of="super"><rect x="28" y="18" width="72" height="196" rx="14" fill="url(#${id}ceramic)"/>
    <rect x="38" y="31" width="48" height="139" rx="10" fill="url(#${id}recess)"/><rect class="cs-core" x="44" y="38" width="36" height="125" rx="6"/>
    <path class="cs-bolt" d="M65 72 50 104h11l-4 26 18-36H63z"/><path class="cs-base" d="M45 189H79"/>${foot}</g>
  <rect x="91" y="120" width="13" height="16" rx="4" fill="url(#${id}alloy)"/>`;
}

// Keep the spacing and the leading ends of all three light strokes in phase.
// One beat moves the pulse one step along the entire cable, including the part inside the car.
const pulses = {
  ac: [20, 1.4, 5, 2.5, .3], dc: [24, 1.25, 11, 7, 2], super: [30, 1.12, 17, 12, 4.5],
};

function drawing(id) {
  const { html, pack: p, port } = glassCar(), [px, py] = [CAR[0] + port[0], CAR[1] + port[1]], x = CAR[0] + p.x, y = CAR[1] + p.y, box = x - 4, down = x + 58, step = (p.w - 10) / CELLS;
  const cable = `M98 128C150 246 214 ${n(py)} ${n(px)} ${n(py)}`, way = `${cable}H${n(down - 10)}Q${n(down)} ${n(py)} ${n(down)} ${n(py + 10)}V${n(y)}`;
  const stream = ['trail', 'beam', 'tip'].map(k => `<path class="cs-pulse cs-${k}" d="${way}" pathLength="120" style="--on:var(--${k})"/>`).join('');
  const cells = Array.from({ length: CELLS }, (_, i) => {
    const left = i % 6 === 0 ? 1.25 : .65, right = i % 6 === 5 ? 1.25 : .65;
    return `<rect x="${n(x + 5 + i * step + left)}" y="${n(y + 5)}" width="${n(step - left - right)}" height="${n(p.h - 10)}" rx="1.25"/>`;
  }).join('');
  const grid = Array.from({ length: 17 }, (_, i) => `M${380 + (i - 8) * 46} 201L${380 + (i - 8) * 60} 236`).join('');
  return { x: x + 5, w: p.w - 10, html: `<svg class="cs-art" viewBox="0 0 760 236" aria-hidden="true"><defs>
      ${finishes(id)}
      <radialGradient id="${id}glow"><stop class="cs-tint" stop-opacity=".34"/><stop class="cs-tint" offset="1" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}floor"><stop stop-color="#45ffb3" stop-opacity=".36"/><stop offset="1" stop-color="#45ffb3" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}rim" x2="0" y2="1"><stop stop-color="#c5e8ff"/><stop offset=".18" stop-color="#486279"/><stop offset=".72" stop-color="#233849"/><stop offset="1" stop-color="#84a8c1"/></linearGradient>
      <linearGradient id="${id}full" x2="0" y2="1"><stop stop-color="#d5fff3"/><stop offset=".12" stop-color="#71ffcb"/><stop offset=".42" stop-color="#30eda4"/><stop offset=".44" stop-color="#17d58c"/><stop offset=".84" stop-color="#059772"/><stop offset="1" stop-color="#54f3be"/></linearGradient>
      <linearGradient id="${id}wave" x2="1" y2=".16"><stop stop-color="#aaffea" stop-opacity="0"/><stop offset=".7" stop-color="#aaffea" stop-opacity=".36"/><stop offset=".84" stop-color="#fff" stop-opacity=".83"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}cells">${cells}</clipPath>
      <clipPath id="${id}level"><rect class="cs-level" x="${n(x + 5)}" y="${n(y)}" width="0" height="${n(p.h)}"/></clipPath></defs>
    <ellipse class="cs-aura" cx="${n(x + p.w / 2)}" cy="150" rx="330" ry="112" fill="url(#${id}glow)"/>
    <ellipse cx="${n(x + p.w / 2)}" cy="217" rx="214" ry="17" fill="url(#${id}floor)"/>
    <g class="cs-road"><path d="M0 201H760M0 207H760M0 230H760${grid}" fill="none"/><path d="M0 ${GROUND + 1}H760"/>${[222, 228].map(v => `<path class="cs-streak" d="M0 ${v}H760" pathLength="120"/>`).join('')}</g>
    <g class="cs-charger"><ellipse cx="67" cy="213" rx="67" ry="22" fill="url(#${id}glow)"/>${chargers(id)}</g>
    <g transform="translate(${CAR})">${html}</g>
    <rect class="cs-pack" x="${n(x)}" y="${n(y)}" width="${n(p.w)}" height="${n(p.h)}" rx="6" stroke="url(#${id}rim)"/>
    <g clip-path="url(#${id}cells)">
      <rect x="${n(x)}" y="${n(y)}" width="${n(p.w)}" height="${n(p.h)}" fill="#223743"/>
      <g clip-path="url(#${id}level)">
        <rect x="${n(x)}" y="${n(y + 5)}" width="${n(p.w)}" height="${n(p.h - 10)}" fill="url(#${id}full)"/>
        <rect class="cs-wave" x="${n(x - 51)}" y="${n(y + 5)}" width="56" height="${n(p.h - 10)}" fill="url(#${id}wave)"/>
      </g>
      <path d="M${n(x)} ${n(y + 8)}h${n(p.w)}" stroke="#fff" stroke-opacity=".38" stroke-width="1.4"/>
    </g>
    <path class="cs-edge" d="M0 ${n(y + 3)}v${n(p.h - 6)}"/>
    <g class="cs-limit"><path d="M0 ${n(y + 3)}v${n(p.h - 6)}"/><path d="M0 ${n(y + p.h - 3)}l-4 5h8z" fill="#fff"/></g>
    <g class="cs-supply">
      <path class="cs-sleeve" d="${way}"/><path class="cs-cable" d="${cable}"/><path class="cs-wire" d="${cable}"/>
      <path class="cs-halo" d="${way}"/><path class="cs-line" d="${way}"/>${stream}
      <g data-of="ac" class="cs-convert"><rect x="${n(box)}" y="${n(py - 11)}" width="46" height="22" rx="6"/><text x="${n(box + 23)}" y="${n(py + 3.5)}">AC › DC</text></g>
      <g transform="translate(${n(px)} ${n(py)})">
        <rect x="-25" y="-7" width="25" height="14" rx="4" fill="url(#${id}alloy)"/>
        <circle r="11" fill="#081523" stroke="url(#${id}rim)" stroke-width="1.5"/>
        <circle class="cs-ring" r="13" pathLength="60" stroke-dasharray="12 8"/><circle class="cs-port" r="6"/><circle class="cs-pilot" r="2.6"/>
      </g>
      <g transform="translate(${n(down)} ${n(y)})">
        <rect x="-10" y="-3.5" width="20" height="7" rx="3.5" fill="#081523" stroke="#83a6bd" stroke-width="1"/>
        <circle class="cs-flare" r="15" fill="url(#${id}glow)"/><path class="cs-contact" d="M-5 0H5"/>
      </g>
    </g>
    <text class="cs-soc" x="${n(x + p.w / 2 + 28)}" y="${n(y - 9)}"><tspan data-r="soc">–</tspan><tspan class="cs-pc" dx="3">%</tspan></text></svg>` };
}

const symbols = {
  cKwh: ICONS.super,
  chGain: 'M4 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0M16 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  chRate: 'M4.5 18a9 9 0 1 1 15 0M12 13l4-5M10.5 14a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0',
  chVolts: 'M2 12C6 12 5 5 9 5S12 19 16 19 18 12 22 12',
  cAmpText: ICONS.ac,
  chMore: 'M5 19v-6M12 19V4M19 19V9',
  phases: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  cLimit: 'M4 6h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM22 10v4M6 10v4M10 10v4M14 10v4',
  chFor: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  chCost: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20M6 15h3',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0M14.4 10a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0',
  power: 'M2 12h5l3-9 4 18 3-9h5',
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[key]}"/>${key === 'chMore' ? `<path d="${symbols.phases}"/>` : ''}</svg>`;
const tile = (label, key, unit = '', changing = false) => `<div class="cs-tile${label.length > 13 ? ' cs-tight' : ''}" data-figure="${key}">
  <div>${icon(key)}<span ${changing ? `data-r="${label}"` : ''}>${changing ? '–' : label}</span></div>
  <b><i data-r="${key}">–</i>${unit ? `<small>${unit}</small>` : ''}</b></div>`;
const plot = (kind, title, extra = '<small></small>') => `<div class="cs-plot cs-of-${kind}"><header>${icon(kind === 'power' ? 'power' : 'cLimit')}<span>${title}</span><b></b>${extra}</header><div class="cs-curve"></div></div>`;

export default {
  html(T) {
    const X = T.ch;
    return `<div class="scene"><header class="cs-head">
        <span class="cs-kind"><span class="cs-source">${Object.entries(ICONS).map(([k, d]) => `<svg viewBox="0 0 24 24" data-of="${k}" aria-hidden="true"><path d="${d}"/></svg>`).join('')}</span><b data-r="chKind">–</b></span>
        <span class="cs-place">${icon('pin')}<span data-r="chPlace"></span></span>
        <span class="cs-state" data-r="cState">–</span>
      </header>
      <div class="cs-stage" role="img"></div>
      <div class="cs-hero">
        <div class="cs-power"><span>${icon('power')}${T.chargePower}</span><b><i data-r="cKw">–</i><small>kW</small></b></div>
        <div class="cs-left"><span>${icon('chFor')}${T.untilFull}</span><b data-r="cLeft">–</b><span>${X.ready} <em data-r="chReady">–</em></span></div>
      </div>
      <div class="cs-summary">${tile(T.added, 'cKwh', 'kWh')}${tile(X.gained, 'chGain', U.distU)}${tile(X.rate, 'chRate', U.speedU)}</div>
      <div class="cs-tiles">${tile(X.volts, 'chVolts', 'V')}${tile(T.x.current, 'cAmpText', 'A')}${tile('chMoreName', 'chMore', '', true)}${tile(T.limit, 'cLimit')}${tile(X.time, 'chFor')}${tile(T.x.cost, 'chCost')}</div>
      <div class="cs-plots">${plot('power', T.chargePower, `<small>${T.x.peak} <i data-r="chPeak">–</i> · ${X.avg} <i data-r="chAvg">–</i> kW</small>`)}${plot('level', T.battery)}<p class="cs-none">${X.none}</p></div></div>`;
  },
  init(host, { A, f, dur, clock }) {
    const box = host.querySelector('.scene'), stage = host.querySelector('.cs-stage'), id = 'scene' + ++count, art = drawing(id); stage.innerHTML = art.html + '<div class="cs-meter" aria-hidden="true"></div>';
    const find = s => stage.querySelector(s), level = find('.cs-level'), edge = find('.cs-edge'), limit = find('.cs-limit'), soc = find('.cs-soc [data-r]'), plots = host.querySelector('.cs-plots');
    const curves = ['power', 'level'].map(k => ({ k, el: plots.querySelector(`.cs-of-${k} .cs-curve`), told: plots.querySelector(`.cs-of-${k} header b`), note: plots.querySelector(`.cs-of-${k} header small`), at: null, key: '' }));
    const tiles = [...host.querySelectorAll('.cs-tile')].map(e => [e, e.querySelector('b [data-r]').dataset.r]);
    const left = box.querySelector('.cs-left b'), place = box.querySelector('.cs-place');
    let model = null, pace = '';
    // Keep the localised duration intact for speech and give the units less weight.
    function duration() {
      if (left.firstElementChild) return;
      const parts = left.textContent.split(' ');
      if (parts.length < 2) return;
      left.replaceChildren(...parts.map((word, i) => {
        const part = document.createElement(i % 2 ? 'small' : 'i');
        part.textContent = (i ? ' ' : '') + word; return part;
      }));
    }
    // Each curve has an axis of its own: kW and % do not share a scale.
    function draw(c) {
      const p = model?.charge?.points ?? [], w = c.el.clientWidth, h = c.el.clientHeight, enough = p.length > 1; plots.classList.toggle('cs-empty', !enough);
      const key = [w, h, p.length, p.at(-1)?.at, p.at(-1)?.kw, p.at(-1)?.level, model?.kind].join(); if (key === c.key) return; c.key = key;
      if (!enough || w < 60 || h < 30) { c.el.replaceChildren(); c.told.textContent = ''; return; }
      const power = c.k === 'power', low = h < 120, height = h - (h < 58 ? 8 : low ? 22 : 38);
      const points = p.map(x => [x.at, power ? x.kw : x.level]).filter(x => has(x[1]));
      if (!power) c.note.textContent = points.length > 1 ? `${f(points[0][1])}% → ${f(points.at(-1)[1])}%` : '';
      if (!points.length) { c.el.replaceChildren(); c.told.textContent = ''; return; }
      const series = [{ name: power ? A.power : A.battery, colour: 'var(--trace)', points }];
      timeChart(c.el, { from: p[0].at, to: p.at(-1).at, series, unit: power ? 'kW' : '%', zero: power, least: power ? 4 : 8, gap: 10 * 60e3 },
        { T: A, f, dur, clock, dayClock: clock, height, minWidth: 140, at: c.at, picked(t, text) { c.at = t; c.told.textContent = text; } });
      const svg = c.el.firstElementChild, wash = id + c.k;
      // Use one gradient across gaps so areas of equal height have the same intensity.
      svg.insertAdjacentHTML('afterbegin', `<defs><linearGradient id="${wash}" gradientUnits="userSpaceOnUse" x2="0" y1="14" y2="${height}">
        <stop stop-opacity=".4"/><stop offset=".5" stop-opacity=".13"/><stop offset="1" stop-opacity=".01"/></linearGradient></defs>`);
      for (const area of svg.querySelectorAll(':scope > path[opacity]')) {
        area.setAttribute('fill', `url(#${wash})`); area.removeAttribute('opacity');
      }
      for (const tick of svg.querySelectorAll(':scope > line[y1="' + height + '"][y2="' + (height + 4) + '"]')) tick.setAttribute('y1', 14);
      // Use the last recorded point, including an isolated sample after a gap.
      const last = [...svg.querySelectorAll(':scope > path[stroke], :scope > circle')].at(-1);
      if (last) {
        const end = last.localName === 'circle' ? { x: last.getAttribute('cx'), y: last.getAttribute('cy') } : last.getPointAtLength(last.getTotalLength());
        svg.querySelector('g').insertAdjacentHTML('beforebegin', `<g class="cs-tip" transform="translate(${end.x} ${end.y})" fill="var(--trace)">
          <circle r="7.5" opacity=".24"/><circle r="4.5"/><circle r="2.4" fill="white"/></g>`);
      }
      const marks = [...svg.querySelectorAll('text[text-anchor=end][x="34"]')]; c.el.classList.toggle('cs-low', low);
      if (marks.length * 14 > h - 24) marks.forEach((e, i) => { if (i % 2) e.remove(); });
      svg.addEventListener('pointerleave', () => { c.at = null; c.key = ''; c.told.textContent = ''; draw(c); });
    }
    const redraw = () => curves.forEach(draw);
    // More power, more speed. The movements themselves are in chargescene.css; who asked for less motion has none.
    function hurry(kw) {
      const rate = n(.45 + 2.6 * Math.sqrt(Math.min(1, kw / 250))), moving = stage.getAnimations?.({ subtree: true }) ?? [], now = `${rate} ${moving.length} ${model.kind}`;
      if (now !== pace) { pace = now; for (const a of moving) a.updatePlaybackRate(rate); }
    }
    return {
      update(m) {
        model = m; box.dataset.kind = m.kind ?? ''; box.classList.toggle('flowing', m.flowing); box.classList.toggle('plugged', m.s.charging || m.lamps.plugged === 'info');
        duration();
        if (place.title !== (m.t.chPlace ?? '')) place.title = m.t.chPlace ?? '';
        stage.setAttribute('aria-label', `${A.battery} ${m.t.socP}`);
        stage.style.setProperty('--level', (m.f.soc ?? 0) * 100 + '%');
        stage.style.setProperty('--target', (m.f.limit ?? 0) * 100 + '%');
        stage.classList.toggle('has-target', !!m.s.limit);
        const [step, beat, trail, beam, tip] = pulses[m.kind] ?? pulses.ac;
        stage.style.setProperty('--beat', beat + 's'); stage.style.setProperty('--step', step);
        stage.style.setProperty('--trail', trail); stage.style.setProperty('--beam', beam); stage.style.setProperty('--tip', tip);
        stage.style.setProperty('--sweep', n(art.w * m.f.soc + 56) + 'px');
        if (soc.textContent !== m.t.soc) soc.textContent = m.t.soc; // the drawing was made after bind() had looked for its elements
        const at = v => art.x + art.w * v; level.setAttribute('width', n(art.w * m.f.soc)); edge.setAttribute('transform', `translate(${n(at(m.f.soc))} 0)`);
        limit.setAttribute('transform', `translate(${n(at(m.f.limit))} 0)`); limit.style.display = m.s.limit ? '' : 'none'; edge.style.display = m.f.soc > 0 ? '' : 'none';
        for (const [e, k] of tiles) e.classList.toggle('cs-long', (m.t[k] ?? '').length > 8);
        hurry(has(m.kw) ? m.kw : 0); redraw();
      },
      resize: redraw,
    };
  },
};
