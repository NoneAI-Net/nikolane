// The main page: signing in, navigation, the car, drives, parking, charging, statistics, settings and users. The Cockpit,
// the database page, the setup steps, the larger maps and the charts have files of their own; this one puts them together.
//
// There is no framework. The variables under "data" hold what was loaded, the address after # says which page is open:
//   load()  asks the server for what the open page needs and stores it; then, if something changed, it calls
//   draw()  which writes the whole page anew as HTML text, or
//   drawBody()  which leaves the head of a page with a period, and so the focus in it, as it is.
// Functions that return HTML (home, chargeRow, settings, ...) only read those variables. Buttons carry data attributes
// (data-go="drives/12"); one click listener at the end of the file acts on them.
//
// Short names: T texts of the language in use, U units, f formatted number, has "is there a value", kv a name with its value,
// d a drive or a record, c a charge, p a stay or the open page, s status or statistics, l a list, at a position or a time.
// Text that comes from outside goes through esc() before it is put into HTML.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import reportIcons from './report-icons.js';
import L10N from './i18n.js';
import { looks, nextLook } from './looks.js';
import U, { unitKeys, getUnit, setUnit } from './units.js';
import cockpit from './cockpit.js';
import { decimalText, numberOf } from './decimal.js';
import { textWidth } from './textwidth.js';
import trips from './trips.js';
import chargeMap from './chargemap.js';
import parkingMap from './parking.js';
import setupPage, { LAST } from './setup.js';
import sourcePart, { arrivedSource, chooseSystem, resetSource, sourceForm, troubled, waitFor } from './source.js';
import { providers, allowEsri, esriOn, provider, setProvider, googleKey, setGoogleKey, tryGoogle, mapControls, edge, isDark, isFull, closeFull, onPage } from './maps.js';
import { MODELS, PAINTS, carPicture, carLabel, look, chosenLook, setLook } from './cars.js';
import { MIN, MAX, pageSize, setPageSize, paged, onPaged, foot, settle, join, local, forgetPages } from './pager.js';
import { mapsLink } from './gmaps.js';
import xlsx from './xlsx.js';
import { fileName, listBook, statBook, whole } from './export.js';
import timeChart, { holes } from './chart.js';
import { STATES, dayOf } from './day.js';
import { zone, savedZone, browserZone, setZone, moved, dayKey, offsetText, summer, zones } from './zone.js';
import { REPO, SITE } from './site.js';
// The logo of the brand guide, docs/brand/nikolane; style.css gives it the colours for light and dark.
import LOCKUP from './brand/lockup-light.svg?raw';
import MARK from './brand/mark-light.svg?raw';
import database, { isView, forgetDatabase } from './database.js';
import { pickDates, closeDates, daysIn } from './datepicker.js';

const $ = s => document.querySelector(s);
const view = $('#view'), nav = $('#nav');
// Place names come from people and OpenStreetMap: always escape before putting them in HTML.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* language */
const store = { get() { try { return localStorage.getItem('lang'); } catch { return null; } }, set(v) { try { localStorage.setItem('lang', v); } catch { /* private mode */ } } };
const detect = () => { for (const l of navigator.languages ?? [navigator.language]) { const k = l.slice(0, 2).toLowerCase(); if (Object.hasOwn(L10N, k)) return k; } return 'en'; };
let pref = store.get() ?? 'auto', T;
const setLang = () => { if (!Object.hasOwn(L10N, pref)) pref = 'auto'; T = L10N[pref === 'auto' ? detect() : pref]; document.documentElement.lang = T.locale; };
const chooseLang = k => { pref = k; store.set(pref); setLang(); };

/* formatting: missing values are shown as a dash, never guessed */
const wide = matchMedia('(min-width: 1000px) and (min-height: 500px)');
const rail = matchMedia('(min-width: 600px)'); // the navigation stands on the left
const DASH = '–', has = v => v !== null && v !== undefined && Number.isFinite(v);
const f = (n, d = 0) => has(n) ? n.toLocaleString(T.locale, { minimumFractionDigits: d, maximumFractionDigits: d }) : DASH;
const eur = n => has(n) ? n.toLocaleString(T.locale, { style: 'currency', currency }) : DASH;
let currency = 'EUR'; // of the whole installation
const costText = n => n === 0 ? T.pl.free : eur(n); // of one charge
const priceText = n => n === 0 ? T.pl.free : `${eur(n)}/kWh`;
const pct = (n, d = 0) => has(n) ? (n / 100).toLocaleString(T.locale, { style: 'percent', maximumFractionDigits: d }) : DASH;
const span = (a, b) => `${pct(a)} → ${pct(b)}`;
const time = s => new Date(s).toLocaleTimeString(T.locale, { timeZone: zone(), hour: '2-digit', minute: '2-digit', hour12: false });
const dated = (s, o) => new Date(s).toLocaleDateString(T.locale, { timeZone: zone(), ...o }), fullDate = s => dated(s, { day: 'numeric', month: 'long', year: 'numeric' });
const sameDay = (a, b) => dayKey(a) === dayKey(b);
function day(s) {
  const d = dayKey(s), now = dayKey(Date.now());
  if (d === now) return T.today;
  if (d === addDays(now, -1)) return T.yesterday;
  return dated(s, { day: 'numeric', month: 'long', ...(d.slice(0, 4) !== now.slice(0, 4) && { year: 'numeric' }) });
}
const dur = m => { if (!has(m)) return DASH; m = Math.max(0, Math.round(m)); if (m < 60) return `${m} ${T.min}`; const h = Math.floor(m / 60); return h < 48 ? `${h} ${T.h} ${m % 60} ${T.min}` : `${Math.floor(h / 24)} ${T.d} ${h % 24} ${T.h}`; };
const sinceMin = s => (Date.now() - new Date(s)) / 60e3;
const when = s => sameDay(new Date(s), new Date()) ? time(s) : `${day(s)} ${time(s)}`;
const clock = x => x.partial ? T.pl.partial : x.end_date ? `${time(x.start_date)} – ${time(x.end_date)}` : `${time(x.start_date)} ${T.started}`;
const placeName = p => p ? esc(p) : T.unknown;
const mins = x => x.partial ? null : x.duration_min ?? sinceMin(x.start_date);
const tyre = v => f(U.press(v), U.pressD);
const useOf = d => has(d.kwh) && d.distance > 0 ? d.kwh / d.distance * 1000 : null;

/* account */
let me; // undefined while starting, null when signed out
let epoch = 0, users = null;
// login: the shared account that the sign-in page fills in, only in the demo.
// The first installation: needed = no account yet, open = the administrator has not finished the steps after it.
let setup = { needed: false, open: false }, setupStep = 1, checks = null, source = null;
const inSetup = () => me === null ? setup.needed : !!me && setup.open && setupStep > 1;
class Refused extends Error { constructor(code, extra) { super(code); this.extra = extra; } }
async function send(path, body, method = 'POST') {
  const r = await fetch('/api/v1/' + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}), signal: AbortSignal.timeout(path === 'source' || path === 'signedin' ? 70000 : 20000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (d.error === 'signed_out') signedOut(); throw new Refused(d.error, d); }
  return d;
}
const reason = e => { const t = e instanceof Refused ? T.err[e.message] ?? T.err.other : T.failed; return typeof t === 'function' ? t(e.extra.minutes) : t; };
// Without https, as in the home network, browsers have no clipboard for pages; then the text is selected and copied.
async function copyText(b) {
  const code = b.parentElement.querySelector('code'); let ok = true;
  try { await navigator.clipboard.writeText(code.textContent); } catch { getSelection().selectAllChildren(code); ok = document.execCommand('copy'); }
  if (ok) { b.textContent = T.src.si.copied; setTimeout(() => { b.textContent = T.src.si.copy; }, 1500); }
}
function signedOut() {
  epoch++; me = null; forgetDatabase(); setup.open = false; setupStep = 1; checks = source = null; resetSource(); setGoogleKey(null); setLook(null, null); setZone(null); users = null; places = null; query = ''; status = null; lists = {}; routes = {}; details = new Map(); stat = {}; choice = null; kept = null; resetRecordFilters(); bigView = null; pageNo = {}; forgetPages(); setPageSize(null); Object.assign(chosen, { day: null, from: null, to: null, today: null }); offline = false; noCar = false; scroll.clear();
  if (homeMap) { homeMap.map.remove(); homeMap = null; }
  draw();
}
const solve = c => new Promise((ok, no) => { const w = new Worker(new URL('./pow.js', import.meta.url), { type: 'module' }); w.onmessage = e => { w.terminate(); ok(e.data); }; w.onerror = () => { w.terminate(); no(new Error('worker')); }; w.postMessage(c); });
async function signIn(name, password, website) {
  const c = await send('challenge', { name });
  me = (await send('login', { name, password, website, challenge: c.challenge, nonce: await solve(c) })).user;
}

/* building blocks: pieces of HTML used by many pages */
// A name with its value and unit; `also` is a smaller line below.
const kv = (k, v, u = '', also = '') => `<div><div class="k">${k}</div><div class="v">${v}${u && v !== DASH ? `<small>${u}</small>` : ''}</div>${also ? `<div class="also">${also}</div>` : ''}</div>`;
const table = (h, rows) => `<details><summary>${T.showTable}</summary><table><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></details>`;
const note = t => `<p class="note">${t}</p>`;
const empty = t => `<div class="empty">${t}</div>`;
const back = (to, t) => `<button class="back" data-go="${to}">‹ ${t}</button>`;
const ICON = { database: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12c0 1.700 3.100 3 7 3s7-1.300 7-3"/>', cockpit: '<path d="M4.500 18a9 9 0 1 1 15 0M12 13l4-5"/><circle cx="12" cy="14" r="1.500"/>', home: '<path d="M4 15v-3l2-5h12l2 5v5H4zM4 12h16M7.500 17v2M16.500 17v2"/>', drives: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>', charges: '<path d="M13 3 6 13h5l-1 8 8-11h-6z"/>', parking: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 17V8h3a2.700 2.700 0 0 1 0 5.400h-3"/>', stats: '<path d="M5 20v-7M12 20V5M19 20v-10"/>', users: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 19.500a6.500 6.500 0 0 1 13 0M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.300a6.500 6.500 0 0 1 3.500 5.200"/>', settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>' };

const icon = (d, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
// A charge shows what it was plugged into: a plug for alternating current, a fast bolt for direct current, a post for a Tesla Supercharger.
const SIGN = { bolt: ICON.charges, ac: '<path d="M9 3v5M15 3v5M6.500 8h11v3.500a5.500 5.500 0 0 1-11 0zM12 17v4"/>', dc: '<path d="M16 3 9.500 13H14l-1 8 7.500-11H15zM3.500 7.500h6M2.500 12h4.500M3.500 16.500h6"/>', supercharger: '<path d="M6 21V6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v15M3.500 21h17M12.800 6.500 9.500 12h2.300l-.6 4.500 3.300-5.500h-2.300z"/>', pin: '<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' };
Object.assign(SIGN, { map: '<path d="M4 6.500 9.500 4l5 2.500L20 4v13.500L14.500 20l-5-2.500L4 20zM9.500 4v13.500M14.500 6.500V20"/>', share: '<path d="M12 15V3.500M8 7l4-3.500L16 7M8 10.500H5.500V20.500h13V10.500H16"/>', edit: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.500V16M12 8v.1"/>' });
const sign = k => icon(SIGN[k]);
// The words beside it say AC or DC; only the Supercharger needs a name of its own for screen readers.
const chargeSign = c => c.supercharger ? `<svg class="ic" viewBox="0 0 24 24" role="img"><title>Tesla Supercharger</title>${SIGN.supercharger}</svg>` : sign(c.dc ? 'dc' : 'ac');
// The guide with pictures, for everyone and also before signing in. A tab of its own, so that nothing typed or shown here is lost.
const helpLink = (cls = '') => `<a class="docslink ${cls}" href="/help" target="_blank" rel="noopener" title="${T.help.title}"><span class="pill">${icon('<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.600a2.600 2.600 0 1 1 3.700 2.300c-.8.400-1.200.9-1.200 1.800M12 16.700v.1"/>')}</span><span class="name">${T.help.title}</span></a>`;
// Only the demo has a login for everyone; there the documentation for developers is shown everywhere.
const docsLink = (cls = '') => setup.login ? `<a class="docslink ${cls}" href="/docs" title="${T.api.tab}"><span class="pill">${icon('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.500 5l-3 14"/>')}</span><span class="name">${T.api.tab}</span></a>` : '';
// Also only in the demo: the source code.
const repoLink = (cls = '') => setup.login ? `<a class="docslink ${cls}" href="${REPO}" target="_blank" rel="noopener noreferrer" title="GitHub"><span class="pill">${icon('<circle cx="7" cy="5.500" r="2"/><circle cx="7" cy="18.500" r="2"/><circle cx="17" cy="8" r="2"/><path d="M7 7.500v9M17 10c0 3.500-3 4-6 4.300-2.500.200-4 .900-4 2.200"/>')}</span><span class="name">GitHub</span></a>` : '';
// Visitors of the demo have no server yet: the way to one of their own.
const serverLink = () => setup.login ? `<a class="docslink btn ownserver" href="/help?guide=server" target="_blank" rel="noopener"><span class="pill">${icon('<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.500v.1M8 16.500v.1"/>')}</span><span class="name">${T.help.own}</span></a>` : '';

/* data */
// lists, stat and routes are kept by the period they were asked for, details by 'tab/id' ('missing': the server has no such record).
// `epoch` goes up with every signing out, so an answer that arrives later is thrown away.
let recent = null; // for the last 24 hours on the car page: the answer of /extras, when it came and the state of the car then
let homeSync = null; // Last successful status request, separate from the timestamp of the reading.
let status = null, lists = {}, details = new Map(), stat = {}, routes = {}, offline = false, noCar = false; // noCar: no data about a car has arrived yet, as after a new installation
class Missing extends Error {}
async function get(path) {
  const at = epoch, r = await fetch('/api/v1/' + path, { headers: { 'X-Time-Zone': zone() }, signal: AbortSignal.timeout(12000) });
  if (r.status === 401) { if (at === epoch) signedOut(); throw new Error('signed out'); }
  if (r.status === 404) throw new Missing();
  if (!r.ok) throw new Error(r.status);
  const d = await r.json();
  if (at !== epoch) throw new Error('signed out');
  return d;
}

/* pages */
// Start and end of a drive below each other.
const route = d => `<span class="od"><span class="t">${placeName(d.from_place)}</span><span class="t">${placeName(d.to_place)}</span></span>`;
const sinceText = s => {
  const minutes = sinceMin(s.since);
  if (s.state === 'driving' && minutes < 1) return T.vh.justLeft;
  return ({ charging: T.chargingFor, parked: T.parkedFor, driving: T.drivingFor })[s.state](dur(minutes));
};
const syncTime = () => homeSync ? when(homeSync) : DASH;
function homeConnection(s) {
  const server = icon('<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.2M7 16.5h.2"/>');
  // A refresh replaces the page, so carry the disclosure state into the new markup.
  return `<details class="vehicle-source" ${$('.vehicle-source')?.open ? 'open' : ''}>
    <summary>${server}${T.vh.server}<span>${T.vh.synced} <time id="homeSync">${syncTime()}</time></span>${icon('<path d="m9 6 6 6-6 6"/>')}</summary>
    <div><span>${T.vh.last}</span><b>${s.updated ? when(s.updated) : DASH}</b></div>
    ${me.role === 'admin' ? `<button data-go="settings/source">${T.src.open}</button>` : ''}
  </details>`;
}
const noCarYet = () => empty(T.noCar + (setup.open ? `<br><button class="btn main" data-setup="resume">${T.su.resume}</button>` : me?.role === 'admin' ? `<br><button class="btn main" data-go="settings/source">${T.src.open}</button>` : ''));
// When the connection to Tesla has a problem, everyone sees that the values are old; administrators can do something about it.
const sourceNote = () => troubled(status?.source) ? `<div class="banner" role="status"><span><b>${T.src.state[status.source]}</b> ${T.src.hint[status.source]}</span>${me.role === 'admin' ? `<button class="btn" data-go="settings/source">${T.src.open}</button>` : ''}</div>` : '';
// The last 24 hours up to now. The clock of the server counts, as the times come from there. Without a new answer the
// line stops after two minutes, because nobody knows whether the last state still goes on.
function recentDay() {
  const wall = recent ? recent.more.now + Math.min(Date.now() - recent.at, 120e3) : Date.now(), { list, sum } = dayOf(recent?.more ?? {}, wall), at = x => wall - (1 - x) * 864e5, names = T.ck.x.st;
  const sums = STATES.filter(k => sum[k] > 0).map(k => [k, names[k], brief(sum[k] * 1440)]);
  return `<h2>${T.ck.x.day24}</h2>
    <div class="rc-line" role="img" aria-label="${[T.ck.x.day24, ...sums.map(([, name, t]) => `${name} ${t}`)].join(', ')}">${list.map(([k, a, b]) => `<i class="rc-${k}" style="left:${(a * 100).toFixed(3)}%;width:${((b - a) * 100).toFixed(3)}%" title="${names[k]} ${time(at(a))} – ${time(at(b))}"></i>`).join('')}</div>
    <div class="rc-hours" aria-hidden="true">${[0, .25, .5, .75, 1].map(x => `<span>${time(at(x))}</span>`).join('')}</div>
    <div class="rc-sums">${sums.map(([k, name, t]) => `<span class="rc-${k}">${name} <b>${t}</b></span>`).join('') || DASH}</div>`;
}
function drawRecent() { const e = $('#recent'), html = recentDay(); if (e && e.shows !== html) { e.innerHTML = html; e.shows = html; } }
// Changes slowly, so it is asked for once a minute, and at once when the car starts or stops something.
async function loadRecent() {
  const state = `${status.state} ${status.connection}`; if (!status.car || recent?.state === state && Date.now() - recent.at < 60e3) return;
  try { const more = await get('extras'); if (more.day) recent = { more, at: Date.now(), state }; drawRecent(); } catch { /* the last values stay */ }
}
function home() {
  const s = status;
  if (!s.car) return noCarYet();
  const line = { charging: T.charging, parked: s.connection === 'asleep' ? `${T.parked} · ${T.asleep}` : s.connection === 'offline' ? `${T.parked} · ${T.offline}` : T.parked, driving: T.driving }[s.state];
  const elapsed = s.since ? `<span class="sub" id="since">${sinceText(s)}</span>` : '';
  const position = has(s.lat) && has(s.lon);
  const place = s.place ? `<b>${esc(s.place)}</b>` : '';
  let live = '';
  if (s.charge) live = `<div class="now"><h2>${T.thisCharge}${elapsed}</h2><div class="grid">${kv(T.power, f(s.charge.kw), 'kW')}${kv(T.added, f(s.charge.kwh, 1), 'kWh')}${kv(T.kpi.gained, f(U.dist(s.charge.km)), U.distU)}${has(s.charge.cost) ? kv(T.estCost, costText(s.charge.cost)) : ''}</div></div>`;
  else if (s.drive) live = `<div class="now"><h2>${T.thisDrive}${elapsed}</h2><div class="grid road-values">${kv(T.cw.type.speed, f(U.speed(s.drive.speed)), U.speedU)}${kv(T.power, f(s.drive.kw), 'kW')}${kv(T.distance, f(U.dist(s.drive.km), 1), U.distU)}</div></div>`;
  else if (s.lastDrive) { const d = s.lastDrive; live = `<div class="last"><h2>${T.lastDrive}</h2><button data-go="drives/${d.id}">${route(d)}<span class="r"><span class="t">${f(U.dist(d.distance), 1)} ${U.distU}</span><span class="sub">${day(d.start_date)} ${time(d.start_date)}</span><span class="sub">${dur(mins(d))}</span></span></button></div>`; }
  const [fl, fr, rl, rr] = s.tyres ?? [], tile = (...x) => `<div class="tile">${kv(...x)}</div>`, low = s.level <= 10 ? 'flat' : s.level <= 20 ? 'low' : '';
  return `<div class="home"><div class="pane" data-scroll="home">${sourceNote()}<section class="hero ${has(s.level) ? low : ''} ${s.state}"><header><div><h1>${esc(s.car.name || 'Model ' + (s.car.model ?? ''))}</h1><div class="state"><i></i><b>${line}</b>${s.updated ? `<span>${T.updated} ${when(s.updated)}</span>` : ''}</div></div><span class="links">${helpLink('btn')}${docsLink('btn')}${repoLink('btn')}</span><button class="gear" data-go="settings" aria-label="${T.settings}">${icon(ICON.settings)}</button></header>
  ${carPicture(look().model, look().colour)}
  <div class="level"><div class="soc">${f(s.level)}<small>%</small></div><div class="range"><span class="k">${T.range}</span><b>${f(U.dist(s.rangeKm))}<small>${U.distU}</small></b></div></div>
  <div class="batt" role="img" aria-label="${T.battery} ${pct(s.level)}"><i style="width:${has(s.level) ? Math.min(100, Math.max(0, s.level)) : 0}%"></i></div>
  </section>
  ${homeConnection(s)}
  ${!s.drive && (place || (s.state === 'parked' && elapsed)) ? `<div class="where">${sign('pin')}${place}${s.state === 'parked' ? elapsed : ''}</div>` : ''}
  <section class="recent" id="recent">${recentDay()}</section>
  ${live || position ? `<section class="journey ${position ? 'located' : ''}">${live}
    ${position ? `<div id="mapSlot"></div><a class="open" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}"><span><b>${s.place ? esc(s.place) : T.here}</b><span class="sub">${T.openMap}</span></span>${sign('open')}</a>` : ''}
  </section>` : ''}
  <div class="facts"><h2>${T.vehicle}</h2><div class="tilegrid">${tile(T.inside, f(U.temp(s.inside), U.tempD), U.tempU)}${tile(T.outside, f(U.temp(s.outside), U.tempD), U.tempU)}${tile(T.odo, f(U.dist(s.odometer)), U.distU)}${tile(T.software, s.version ? esc(s.version) : DASH)}${tile(T.tyreF, `${tyre(fl)} / ${tyre(fr)}`, U.pressU)}${tile(T.tyreR, `${tyre(rl)} / ${tyre(rr)}`, U.pressU)}</div></div></div></div>`;
}

function grouped(items, row) {
  let out = '', cur = null;
  for (const x of items) { const d = day(x.start_date); if (d !== cur) { out += `${cur === null ? '' : '</div>'}<div class="day">${d}${x.dayCount ? `<span>${T.records.times(x.dayCount)} · ${f(U.dist(x.dayKm), 1)} ${U.distU}</span>` : ''}</div><div class="list">`; cur = d; } out += row(x); }
  return out + '</div>';
}
let openItem = null;
// One charge or stay in its list: the number of its place on the map, three lines at the left and three at the right.
const spotRow = (to, no, a, b, c, x, y, z) => `<button class="item" data-go="${to}" ${to === openItem ? 'aria-current="true"' : ''}><span class="pin">${no ? tripNo(no) : '<b class="no" aria-hidden="true">•</b>'}<span><span class="t">${a}</span><span class="sub">${b}</span><span class="sub">${c}</span></span></span><span class="r"><span class="t">${x}</span><span class="sub">${y}</span>${z ? `<span class="sub">${z}</span>` : ''}</span></button>`;
const pgBox = '<div class="pgrows"></div><div class="pgfoot"></div>';
const rowArrow = () => reportIcon('expand');
function chargeRow(c) {
  const to = 'charges/' + c.id, type = c.dc ? T.dc : T.ac, attrs = `data-go="${to}" ${to === openItem ? 'aria-current="true"' : ''}`;
  if (!c.end_date) {
    const level = c.end_level ?? c.start_level;
    return `<button class="live-charge" ${attrs}><span><b>${chargeSign(c)}${T.records.live}</b><strong>${placeName(c.place)}</strong>${rowArrow()}</span>
      <small>${clock(c)} · ${type}</small><span><b>${pct(level)}</b>${T.records.added} ${f(c.kwh, 1)} kWh</span>
      ${has(level) ? `<i><i style="width:${Math.min(100, Math.max(level, 0))}%"></i></i>` : ''}</button>`;
  }
  return `<button class="item charge-row" ${attrs}><span class="pin">${chargeSign(c)}<span><span class="t">${placeName(c.place)}</span>
    <span class="sub">${day(c.start_date)} · ${clock(c)}</span><span class="sub">${span(c.start_level, c.end_level)} · ${type} · ${dur(mins(c))}</span></span></span>
    <span class="r"><span class="t ${c.cost === 0 ? 'guard' : ''}">${has(c.cost) ? costText(c.cost) : T.report.missing}</span><span class="sub">${f(c.kwh, 1)} kWh</span></span>${rowArrow()}</button>`;
}
const ROWS = {
  drives: l => grouped(l, d => { const u = useOf(d), to = 'drives/' + d.id; return `<button class="item trip" data-go="${to}" ${to === openItem ? 'aria-current="true"' : ''}><span>${route(d)}<span class="sub">${clock(d)} · ${dur(mins(d))}${d.stops.length ? ` · ${stopsText(d)}` : ''}</span></span><span class="r"><span class="t">${f(U.dist(d.distance), 1)} ${U.distU}</span><span class="sub">${has(u) ? `${f(U.use(u))} ${U.useU}` : ''}</span></span>${rowArrow()}</button>`; }),
  charges: l => l.filter(c => c.end_date).map(chargeRow).join(''),
  parking: l => grouped(l.map(p => ({ ...p, start_date: p.from })), p => { const [loss, unit, also] = lossOf(p); return spotRow('parking/' + p.id, p.no, placeName(p.place), parkSpan(p), `<span class="${p.sentry >= 1 ? 'guard' : ''}">${sentryText(p)}</span>${p.charges.length ? ` · ${T.pk.charged} ${f(p.charges.reduce((s, x) => s + (x.kwh ?? 0), 0), 1)} kWh` : ''}`, dur(p.min), loss === DASH ? DASH : `${loss} ${unit}`, has(p.kwh) ? also : ''); }),
};
// What there is to say below a list. On touch screens a list can begin further back; a button leads to the newest again.
const under = (tab, l) => tab === 'charges' ? capped('spots', l.places?.length ?? 0, l.placesTotal ?? 0) : tab === 'parking' ? `${capped('stays', l.places.length, l.placesTotal)}${note(recordText(l.sum.recorded))}${has(l.sum.km) && !has(l.sum.kwh) ? note(T.pk.lossWait) : ''}${period() === 'all' ? '' : note(T.pk.shared)}` : '';
// Drives without names while addresses are not looked up: administrators read why, and where to change it.
const unnamed = (tab, l) => tab === 'drives' && me.role === 'admin' && !options.addresses && l.items.some(d => !d.from_place || !d.to_place) ? `<p class="note unnamed">${T.pl.unnamed} <button class="link" data-go="settings/places" data-to="addresses">${T.pl.unnamedGo}</button></p>` : '';
// Only the list is filtered. The map and the period summary keep their original scope.
let placeFilter = {}, missingOnly = false, staysOpen = false, placeLimit = 6;
function filterQuery(tab) {
  if (tab === 'charges' && missingOnly) return '&missing=1';
  return placeFilter[tab] ? '&place=' + placeFilter[tab] : '';
}
function filterRecords(no, missing = false) {
  const { tab, id } = page();
  if (id) history.replaceState(null, '', '#' + tab);
  placeFilter[tab] = no;
  if (tab === 'parking') staysOpen = true;
  if (tab === 'charges') missingOnly = missing;
  delete pageNo[listKey(tab)];
  delete lists[listKey(tab)];
  draw(); load();
}
function placeLegend(tab, l) {
  if (!l.places?.length) return '';
  const shown = l.places.slice(0, placeLimit);
  return `<div class="place-legend">${shown.map(p => `<button data-record-place="${p.no}" aria-pressed="${placeFilter[tab] === p.no}">${tripNo(p.no)}${placeName(p.place)}</button>`).join('')}</div>
    ${shown.length < l.places.length ? `<button data-more-spots class="link">${T.more}</button>` : ''}`;
}
function records(tab, none, noneHere) {
  const l = lists[listKey(tab)], parking = tab === 'parking', charging = tab === 'charges', selected = l.places?.find(p => p.no === placeFilter[tab]);
  const filter = filterQuery(tab) ? `<button class="clear-filter" data-clear-filter>× ${missingOnly && charging ? T.report.missing : placeName(selected?.place)} · ${missingOnly && charging ? T.all : T.pk.all}</button>` : '';
  const legend = wide.matches && isMap(tab) ? placeLegend(tab, l) : '';
  let heading = '';
  if (charging) {
    const active = l.items.filter(c => !c.end_date);
    const count = filter ? l.total - active.length : l.completed?.n ?? l.total - active.length;
    heading = `${active.map(chargeRow).join('')}<div class="history-title"><h2>${T.records.history}</h2><span>${T.records.times(count)}</span></div>`;
  }
  const lead = legend + heading + filter;
  if (!l.items.length) return lead + empty(period() === 'all' ? none : noneHere);
  const hidden = parking && !wide.matches && l.places?.length && !staysOpen;
  return lead + `${unnamed(tab, l)}${!paged() && pageNo[listKey(tab)] > 1 ? `<button class="btn more" data-newest>${T.pg.first}</button>` : ''}
    <div class="pgrows${charging ? ' list' : ''}" ${hidden ? 'hidden' : ''}>${hidden ? '' : ROWS[tab](l.items)}</div><div class="pgfoot" ${hidden ? 'hidden' : ''}></div>${under(tab, l)}`;
}
const drives = () => records('drives', T.noDrives, T.noneHere), charges = () => records('charges', T.noCharges, T.noneCharges), parking = () => records('parking', T.pk.none, T.pk.none);
// The server sends drives, charges and stays in parts; the lists of the statistics are here as a whole.
let pageNo = {}, turned = null; // the page of each list on a large screen, and the button that was just used
const listed = part => $(`#statBody > ${part}`);
function drawFoot(failed = false) {
  const { tab } = page(), k = listKey(tab), l = isList(tab) && lists[k], el = listed('.pgfoot'); if (!l || !el || el.hidden) return;
  foot(el, { ...l, count: l.more || failed ? l.items.length : l.total, failed }, T, {
    async turn(n, by) { const was = pageNo[k]; pageNo[k] = n; turned = by; $('#statBody').classList.add('busy'); await load(true); if (turned) { turned = null; $('#statBody')?.classList.remove('busy'); } if (offline) pageNo[k] = was; },
    async more() {
      const seen = () => lists[k] === l && page().tab === tab && k === listKey(tab), at = epoch; let n;
      try { n = await get(`${tab}?from=${l.from}&to=${l.to}&size=${pageSize()}&before=${l.items.at(-1).id}${filterQuery(tab)}`); } catch { if (at === epoch && seen()) drawFoot(true); return; }
      if (lists[k] !== l) return;
      lists[k] = { ...l, items: [...l.items, ...n.items], more: n.more };
      const rows = listed('.pgrows'); if (page().tab === tab && k === listKey(tab) && rows) { join(rows, ROWS[tab](n.items)); drawFoot(); }
    },
  });
}
/* the curves of one drive, charge or stay */
const line = (name, colour, points, key, unit = v => v) => ({ name, colour, points: points.filter(p => has(p[key])).map(p => [p.at, unit(p[key])]) });
// The temperature of the battery is not known, so there are two lines.
const warmth = (d, gap) => ({ key: 'warmth', tab: T.ck.climate, unit: U.tempU, digits: U.tempD, least: 4, gap, series: [line(T.inside, 'var(--orange)', d.points, 'inside', U.temp), line(T.outside, 'var(--blue)', d.points, 'outside', U.temp)] });
// Where nothing was recorded a curve is broken. Consumption has one point per stretch of road, which can take long in a
// jam, so there the recorded lines themselves decide.
const QUIET = { drives: 5 * 60e3, charges: 30 * 60e3 };
const CURVES = {
  drives: d => [
    { key: 'use', tab: T.ch.use, unit: U.useU, zero: true, missing: holes(d.points.map(p => p.at), QUIET.drives), ...(d.best && { ref: { value: U.use(d.best.use), name: `${T.ch.best} · ${d.best.estimated ? '≈ ' : ''}${f(U.use(d.best.use))} ${U.useU}` } }), note: d.best ? T.ch.bestNote : T.ch.noBest, series: [line(T.ch.use, 'var(--blue)', d.use, 'use', U.use)] },
    { key: 'speed', tab: T.speed, unit: U.speedU, zero: true, gap: QUIET.drives, series: [line(T.speed, 'var(--blue)', d.points, 'speed', U.speed)] },
    { key: 'elevation', tab: T.ck.elevation, unit: U.heightU, least: U.height(40), gap: QUIET.drives, series: [line(T.ck.elevation, 'var(--blue)', d.points, 'elevation', U.height)] },
    warmth(d, 15 * 60e3)],
  charges: d => [
    { key: 'level', tab: T.battery, unit: '%', range: [0, 100], gap: QUIET.charges, series: [line(T.battery, 'var(--good)', d.points, 'level')] },
    { key: 'power', tab: T.power, unit: 'kW', zero: true, gap: QUIET.charges, series: [line(T.power, 'var(--blue)', d.points, 'kw')] },
    warmth(d, QUIET.charges)],
  parking: d => [{ ...warmth(d, 90 * 60e3), to: d.end }],
};
const curvesOf = (tab, d) => CURVES[tab](d).map(c => ({ from: d.from, to: d.to, ...c, series: c.series.filter(s => s.points.length), named: c.series.length > 1 || !!c.ref })).filter(c => c.series.some(s => s.points.length > 1));
// The same values as a table: at most about a dozen lines.
function curveTable(c) {
  const times = [...new Set(c.series.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => a - b), step = Math.max(1, Math.ceil(times.length / 12)), maps = c.series.map(s => new Map(s.points)), long = c.to - c.from >= 864e5;
  return table([T.after, T.ch.clock, ...c.series.map(s => s.name)], times.filter((_, i) => i % step === 0 || i === times.length - 1).map(t => [dur((t - c.from) / 60e3), long ? dayClock(t) : time(t), ...maps.map(m => m.has(t) ? `${f(m.get(t), c.digits ?? 0)} ${c.unit}` : DASH)]));
}
// One card holds all curves of a record. The chosen one stays for the next record, the chosen moment belongs to this one.
let curveKey = {}, moment = { of: null, at: null };
const momentOf = of => moment.of === of ? moment.at : null;
const curveNow = (tab, l) => l.find(c => c.key === curveKey[tab]) ?? l[0];
const curveBody = c => `<div class="keys"><span class="unit">${c.unit}</span>${c.named ? c.series.map(s => `<span><i style="background:${s.colour}"></i>${s.name}</span>`).join('') : ''}${c.ref ? `<span><i class="ref"></i>${c.ref.name}</span>` : ''}</div>
  <div class="plot time" data-curve="${c.key}"></div><p class="reading" aria-live="off">${T.rec.hint}</p>${c.note ? note(c.note) : ''}${curveTable(c)}`;
function curveCard(tab, d, head) {
  const l = curvesOf(tab, d); if (!l.length) return `<div class="card curves">${head}${note(tab === 'parking' ? T.ch.noWarmth : T.rec.noCurve)}</div>`;
  const now = curveNow(tab, l);
  return `<div class="card curves" data-curves="${tab}">${head}${l.length > 1 ? `<div class="tabs" role="tablist" aria-label="${T.rec.curves}" style="--n:${l.length};--em:${nameWidth(l)}">${l.map(c => `<button role="tab" id="tab-${c.key}" aria-controls="curveBody" data-curve-tab="${c.key}" aria-selected="${c === now}" tabindex="${c === now ? 0 : -1}">${c.tab}</button>`).join('')}</div>` : ''}<div id="curveBody" ${l.length > 1 ? `role="tabpanel" aria-labelledby="tab-${now.key}"` : ''}>${curveBody(now)}</div></div>`;
}
/* About how wide the names are together, in em: the tabs take one text size from it at which no word has to be cut in two. */
const nameWidth = l => l.reduce((n, c) => n + textWidth(c.tab), 0).toFixed(1);
const dayClock = t => `${dated(t, { day: 'numeric', month: 'numeric' })} ${time(t)}`;
function drawCurves(box, tab, d) {
  const el = box?.querySelector('[data-curve]'); if (!el || !d || d === 'missing') return;
  const of = `${tab}/${d.id}`, c = curvesOf(tab, d).find(x => x.key === el.dataset.curve), out = el.nextElementSibling; if (!c) return;
  timeChart(el, c, { T, f, dur, clock: time, dayClock, height: wide.matches ? 220 : rail.matches ? 200 : 170, at: momentOf(of), picked: (at, text) => { moment = { of, at }; out.textContent = text; out.classList.add('on'); if (tab === 'drives') markRoute(d.points, at); } });
}
function chooseCurve(key, focus) {
  const { tab } = page(), d = details.get(`${tab}/${recordId(page())}`), card = view.querySelector('[data-curves]'); if (!card || !d) return;
  curveKey[tab] = key; const c = curveNow(tab, curvesOf(tab, d)), body = card.querySelector('#curveBody');
  for (const b of card.querySelectorAll('[data-curve-tab]')) { const on = b.dataset.curveTab === c.key; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus({ preventScroll: true }); }
  body.setAttribute('aria-labelledby', 'tab-' + c.key); body.innerHTML = curveBody(c); drawCurves(view, tab, d);
}

/* one drive, charge or stay: the head, on the left the figures and what can be done, on the right the map and the curves.
   On a narrow screen all of it stands in one column. */
const sheet = (head, action, side, main) => `<article class="rec"><header class="rechead">${action || head.back ? `<div class="rectop">${head.back ?? '<span></span>'}${action}</div>` : ''}<h1${head.way ? ' class="fromto"' : ''}>${head.title}</h1><div class="sub">${head.sub}</div></header><div class="recside">${side}</div><div class="recmain">${main}</div></article>`;
// Start and end; days are named where they differ.
const stretch = (a, b, first = true) => `${first ? day(a) + ' ' : ''}${b ? `${time(a)} – ${sameDay(new Date(a), new Date(b)) ? '' : day(b) + ' '}${time(b)}` : `${time(a)} ${T.started}`}`;
const spell = x => x.partial ? `${day(x.start_date)} ${T.pl.partial}` : stretch(x.start_date, x.end_date);
const brief = m => has(m) && m >= 59.5 && m < 2880 && Math.round(m) % 60 === 0 ? `${Math.round(m) / 60} ${T.h}` : dur(m);
const levelHead = (a, b) => `<h2 class="lvl"><span>${T.rec.level}</span><b>${span(a, b)}</b></h2>`;
const mapLink = p => !wide.matches && has(p.lat) && has(p.lon) ? `<button class="act" data-spot-map>${icon(SIGN.map)}${T.rec.map}</button>` : '';

const canExport = d => d.points.filter(p => has(p.lat) && has(p.lon)).length > 1;
const exportMenu = d => `<details class="export"><summary class="act">${icon(SIGN.share)}${T.rec.export}</summary><div class="menu">${canExport(d) ? ['kml', 'gpx'].map(k => `<button data-export="${k}" data-id="${d.id}"><b>${k.toUpperCase()}</b><span class="sub">${T.rec[k]}</span></button>`).join('') + '<p class="msg" role="alert"></p>' : note(T.rec.noTrack)}</div></details>`;
function saveFile(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); }
async function exportTrack(b) {
  const msg = b.parentElement.querySelector('.msg'); if (b.disabled) return; b.disabled = true; msg.textContent = '';
  try {
    const r = await fetch(`/api/v1/drives/${b.dataset.id}/track.${b.dataset.export}?tz=${encodeURIComponent(zone())}`, { signal: AbortSignal.timeout(30000) });
    if (r.status === 401) return signedOut();
    if (!r.ok) msg.textContent = r.status === 404 ? T.rec.noTrack : r.status === 403 ? T.rec.denied : T.rec.failed;
    else {
      saveFile(await r.blob(), /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') ?? '')?.[1] ?? `nikolane-${b.dataset.id}.${b.dataset.export}`);
      b.closest('details').open = false;
    }
  } catch { msg.textContent = T.failed; }
  b.disabled = false;
}
// The short stops of a drive; what the car needed meanwhile is not part of the drive.
const standing = x => dur(Math.max(1, x.min)), stopsText = d => T.rec.stopTimes(d.stops.length);
const stopsCard = d => d.stops.length ? `<div class="card stops"><h2>${stopsText(d)}<span class="sub">${standing({ min: d.stops.reduce((s, x) => s + x.min, 0) })}</span></h2>${d.stops.map(x => `<div><span>${placeName(x.place)}<small>${time(x.start_date)} – ${time(x.end_date)}</small></span><span>${standing(x)}${x.kwh >= .05 ? `<small>${f(x.kwh, 1)} kWh</small>` : ''}</span></div>`).join('')}</div>` : '';
function driveDetail(d) {
  const u = useOf(d), m = mins(d), to = mapsLink(d.points);
  return sheet({ way: true, back: wide.matches ? null : back('drives', T.drives), title: `<span>${placeName(d.from_place)}</span> <i>→</i> <span>${placeName(d.to_place)}</span>`, sub: spell(d) }, exportMenu(d),
    `<div class="card"><div class="grid lead2">${kv(T.rec.distance, f(U.dist(d.distance), 1), U.distU)}${kv(T.avgUse, f(U.use(u)), U.useU)}${kv(T.kpi.driveTime, dur(m))}${kv(T.report.energy, f(d.kwh, 1), 'kWh')}${kv(T.avgSpeed, m > 0 ? f(U.speed(d.distance / m * 60)) : DASH, U.speedU)}${kv(T.rec.level, span(d.start_level, d.end_level))}${d.odometer.some(has) ? `<div class="full">${kv(T.odo, d.odometer.map(x => f(U.dist(x), 1)).join(' → '), U.distU)}</div>` : ''}</div>${d.partial ? note(T.pl.partialNote) : has(u) ? '' : note(T.noUse)}</div>
    ${stopsCard(d)}
    ${to ? `<div class="card ways"><a class="open" target="_blank" rel="noopener noreferrer" href="${to}"><span><b>${T.gm.open}</b><span class="sub">${T.gm.note}</span></span>${sign('open')}</a></div>` : ''}`,
    `${d.points.some(p => has(p.lat) && has(p.lon)) ? '<div class="card mapcard"><div class="map" id="routeMap"></div></div>' : ''}${curveCard('drives', d, '')}`);
}
// The cost of a charge can be corrected beside the bill. What is typed stays until it has been saved.
let costFor = null, costDraft = null;
function keepDraft() { const i = view.querySelector('[data-form=cost] input'); if (i && costDraft !== null) i.value = costDraft; }
const costForm = c => costFor !== c.id ? '' : `<form data-form="cost" data-id="${c.id}">${number('cost', `${T.cost} (${currency})`, c.cost, 0, T.pl.costNote)}${message}<div class="row"><button class="btn main">${T.save}</button></div></form>`;
let cameFrom = null; // { charge, to }: a charge that was opened from a stay leads back to it
function chargeDetail(c) {
  const here = `charges/${c.id}`, stay = cameFrom?.charge === here ? cameFrom.to : null, live = !c.end_date, edit = me.role === 'admin' && !live;
  return sheet({ back: stay ? back(stay, T.parking) : wide.matches ? null : back('charges', T.charges), title: placeName(c.place), sub: `${spell(c)} · ${c.dc ? T.dc : T.ac}` }, mapLink(c),
    `<div class="card"><div class="grid lead2">${kv(live ? T.estCost : T.chargeCost, live ? eur(c.cost) : costText(c.cost))}${kv(live ? T.added : T.kpi.added, f(c.kwh, 1), 'kWh')}${kv(T.kpi.gained, f(U.dist(c.km)), U.distU)}${kv(T.kpi.avgPrice, has(c.cost) && c.kwh > 0 ? eur(c.cost / c.kwh) : DASH, '/kWh')}${kv(T.rec.chargeTime, brief(mins(c)))}${kv(T.peak, f(c.peak_kw), 'kW')}</div>
    ${edit ? `<div class="recfoot"><button class="act" data-cost="${c.id}" aria-expanded="${costFor === c.id}">${icon(SIGN.edit)}${has(c.cost) ? T.rec.editCost : T.pl.cost}</button></div>${costForm(c)}` : ''}${c.partial ? note(T.pl.partialNote) : has(c.cost) ? c.standard ? note(T.pl.byUsual) : '' : note(T.noCost)}</div>`,
    `${curveCard('charges', c, levelHead(c.start_level, c.end_level))}${!wide.matches && has(c.lat) && has(c.lon) ? `<div class="card mapcard placeview">${pointSlot(c, 'good')}<button data-spot-map aria-label="${T.rec.map}: ${placeName(c.place)}"></button></div>` : ''}`);
}

/* the period: a fixed one, one day, or any range of days. Days are 'YYYY-MM-DD' in the chosen time zone.
   Drives, charging and statistics share the choice. Before the first choice the lists show everything. */
const PERIODS = ['day', '7d', 'week', 'month', 'year', 'all', 'custom'], QUICK = ['7d', 'week', 'month', 'custom']; // a narrow screen shows the quick ones, the calendar has the others
let choice = null;
const period = () => choice ?? (page().tab === 'stats' ? 'week' : 'all');
const chosen = { day: null, from: null, to: null, today: null }; // what the user picked, and today as the server sees it
const utc = d => new Date(d + 'T12:00:00Z'), iso = d => d.toISOString().slice(0, 10);
const addDays = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const dayText = (d, o = { day: 'numeric', month: 'long' }) => (typeof d === 'string' ? utc(d) : d).toLocaleDateString(T.locale, { timeZone: 'UTC', ...o });
const today = () => chosen.today ?? dayKey(Date.now());
const statKey = () => { const p = period(); return p === 'custom' ? `from=${chosen.from}&to=${chosen.to}` : p === 'day' && chosen.day ? `from=${chosen.day}&to=${chosen.day}` : 'period=' + p; };
const listKey = tab => `${tab}?${statKey()}${filterQuery(tab)}`;
const current = () => { const { tab } = page(); return tab === 'stats' ? stat[statKey()] : lists[listKey(tab)]; };
const spanText = (a, b) => { const y = a.slice(0, 4) !== b.slice(0, 4) || b.slice(0, 4) !== today().slice(0, 4), o = { day: 'numeric', month: 'short', ...(y && { year: 'numeric' }) }; return a === b ? dayText(a, o) : `${dayText(a, o)} – ${dayText(b, o)}`; };
// Labels for the bars: short ones for the axis, long ones for the tooltip and the table.
function barLabels(s, p = period()) {
  const n = s.bars.map((_, i) => i), both = a => ({ short: a, long: a }), num = { day: 'numeric', month: 'numeric' };
  if (s.unit === 'hour') return { short: n.map(String), long: n.map(i => `${i}:00 – ${i + 1}:00`) };
  if (s.unit === 'day') return { short: n.map(i => dayText(addDays(s.from, i), s.bars.length === 7 ? { weekday: 'short' } : num)), long: n.map(i => dayText(addDays(s.from, i), { weekday: 'short', day: 'numeric', month: 'long' })) };
  if (s.unit === 'week') return { short: n.map(i => dayText(addDays(s.from, i * 7), num)), long: n.map(i => { const a = addDays(s.from, i * 7), b = addDays(a, 6); return spanText(a, b < s.to ? b : s.to); }) };
  const [y, m] = s.from.split('-').map(Number);
  if (s.unit === 'month') { const at = i => new Date(Date.UTC(y, m - 1 + i, 1, 12)); return { short: n.map(i => dayText(at(i), { month: 'short' })), long: n.map(i => dayText(at(i), { month: 'long', year: 'numeric' })) }; }
  if (s.unit === 'year') return both(n.map(i => String(y + i)));
  if (p === 'week') return both(n.map(i => new Date(2024, 0, i + 1).toLocaleDateString(T.locale, { weekday: 'short' }).replace('.', '')));
  if (p === 'month') return both(n.map(i => { const a = i * 7 + 1, b = Math.min(a + 6, s.days); return a === b ? `${a}` : `${a}–${b}`; }));
  return both(n.map(i => String(i + 1)));
}
// Keep the summary, drill-downs and charts on the same period, even before a preset has been clicked.
function reportCalendar(range) {
  const x = current(), to = x?.to ?? today(), from = x?.from ?? addDays(to, -6);
  function select(p, a, b) {
    if (p === 'custom') Object.assign(chosen, { from: a, to: b });
    if (p === 'day') chosen.day = a;
    choice = p; leaveRecord(); draw(); load();
  }
  pickDates({ anchor: () => $('[data-report-date]'), range, from, to, max: today(), T, spanText,
    done: (a, b) => select(range ? 'custom' : 'day', a, b), preset: wide.matches ? null : (p, day) => select(p, day) });
}
const reportDate = x => x ? spanText(x.from, x.to) : T.pickRange;
// The head of all pages with a period: title, dates and the row of periods. The dates open the calendar.
function chooser(title) {
  const p = period();
  const keys = wide.matches ? PERIODS : page().tab !== 'stats' && ['all', '7d', 'week', 'month'].includes(p) ? [...QUICK.slice(0, 3), 'all'] : QUICK;
  const on = keys.includes(p) ? p : 'custom';
  return `<div class="phead"><header class="report-title"><h1>${title}</h1>
    <button data-report-date aria-haspopup="dialog">${reportIcon('calendar')}<span id="when">${reportDate(current())}</span>${reportIcon('expand')}</button>${excelButton()}</header>
    <div class="report-periods">${keys.map(k => `<button data-period="${k}" aria-pressed="${k === on}">${k === '7d' ? T.report.short7 : T[k]}</button>`).join('')}</div>
    ${p === 'day' ? `<div class="report-steps"><button data-step="-1">${T.prevDay}</button><button data-step="1" ${(chosen.day ?? today()) >= today() ? 'disabled' : ''}>${T.nextDay}</button></div>` : ''}<p class="msg" role="alert" id="excelMsg"></p></div>`;
}
/* the data of the chosen period as an Excel file, on all pages with a period */
let exporting = false; // a file takes a moment, and the page can be drawn anew in the meantime
const excelButton = () => `<button class="excel" data-excel title="${T.xl.about}" aria-label="${T.xl.go}" aria-busy="${exporting}" ${exporting ? 'disabled' : ''}>${icon('<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M4.500 19.500h15"/>')}<span>${exporting ? T.xl.busy : T.xl.go}</span></button>`;
// Always everything in the period: a place chosen on the map or a page of the list does not narrow it.
async function exportExcel() {
  if (exporting) return;
  const { tab } = page(), key = statKey(), per = period(), at = epoch, show = () => { const b = $('[data-excel]'); if (b) b.outerHTML = excelButton(); };
  const say = t => { const m = $('#excelMsg'); if (m) m.textContent = t; };
  exporting = true; show(); say('');
  try {
    const c = { T, tz: zone(), currency, now: Date.now() }; let x, book;
    if (tab === 'stats') {
      x = await getCars('stats?' + key); const labels = barLabels(x, per).long;
      const l = x.drives ? await whole(getCars, 'drives', `from=${x.from}&to=${x.to}`) : { items: [] };
      book = statBook(x, labels, l.items, c);
    } else { x = await whole(getCars, tab, key); book = x.items.length ? listBook(tab, x, c) : null; }
    const file = book && await xlsx(book);
    if (at !== epoch) return;
    if (file) saveFile(file, fileName(tab, x)); else if (page().tab === tab) say(T.xl.none);
  } catch (e) { if (at === epoch) { console.error(e); say(T.xl.failed); } }
  finally { exporting = false; show(); }
}
const stats = () => `${chooser(T.stats)}<div id="statBody">${statCards()}</div>`;
const reportIcon = name => icon(reportIcons[name], 'report-icon ' + name);
function chargingReport(s) {
  const known = has(s.paid), complete = s.charges > 0 && s.paid === s.charges;
  const label = !s.charges ? T.noneCharges : !known ? T.report.detail : complete ? T.report.priced(s.charges) : T.report.partial(`${f(s.paid)}/${f(s.charges)}`);
  const caption = period() === 'week' ? T.report.weekCharge : period() === 'month' ? T.report.monthCharge : T.charges;
  const rows = s.unpriced?.map(c => `<button data-go="charges/${c.id}"><span>${day(c.start_date)} ${time(c.start_date)}</span><b>${c.dc ? T.dc : T.ac} · ${f(c.kwh, 1)} kWh</b></button>`).join('');
  return `<section class="card report-charge"><button data-go="charges">
    <span class="report-link">${sign('bolt')}${caption}${reportIcon('expand')}</span>
    <span class="report-pair">${kv(T.kpi.added, f(s.kwh, 1), 'kWh')}${kv(T.kpi.gained, f(U.dist(s.chargeKm)), U.distU)}${kv(T.report.known, eur(s.cost))}</span></button>
    ${rows ? `<details class="unpriced"><summary>${label}<b>${T.report.missing}</b>${reportIcon('expand')}</summary>
      <div class="sub">${T.report.recent}</div>${rows}<button data-go="charges">${T.report.detail}</button></details>`
    : `<button data-go="charges" class="report-coverage">${complete ? reportIcon('check') : ''}${label}</button>`}
    </section>`;
}
function statCards() {
  const s = stat[statKey()]; if (!s) return waiting();
  const lab = barLabels(s).long, p = period(), title = p === 'week' ? T.report.weekKm : p === 'month' ? T.report.monthKm : T.report.distance;
  const extra = statFigures(s).map(args => kv(...args)).join('');
  return `<div class="stats">
  <section class="card report-distance">
    <div class="report-total">${kv(title, f(U.dist(s.km), 1), U.distU)}<span>${reportIcon('clock')}${dur(s.min)}</span></div>
    <h2>${T.mileage} (${U.distU})</h2>${s.km > 0 ? '<div class="plot" id="bars"></div>' : empty(T.noneHere)}
    <div class="report-pair">${kv(T.avgUse, f(U.use(s.whkm)), U.useU)}${kv(T.report.energy, f(s.drives === 0 ? 0 : s.used, 1), 'kWh')}</div>
  </section>
  ${chargingReport(s)}
  <details class="report-more" ${$('.report-more')?.open ? 'open' : ''}><summary><span>${T.kpi.all}</span><b>${T.kpi.less}</b>${reportIcon('expand')}</summary>
    <div class="card"><div class="grid">${extra}</div>
    ${s.parked.estimated ? note(T.pk.estimate) : ''}${s.measured && has(s.used) ? note(T.measured) : ''}${s.kwh > 0 && !has(s.cost) ? note(T.noCost) : ''}${s.parked.min >= 1 && s.parked.known < s.parked.min * .97 ? note(recordText(s.parked.recorded)) : ''}
    ${s.km > 0 ? table([T.period[s.unit === 'hour' ? 'day' : s.unit === 'fixed' ? p : 'month'], T.mileage], lab.map((l, i) => [l, `${f(U.dist(s.bars[i]), 1)} ${U.distU}`])) : ''}</div>
  </details>
  <div class="card"><h2>${T.health}</h2><div class="grid">${kv(T.fullRange, f(U.dist(s.battery.fullKm)), U.distU)}${kv(T.vsNew, (s.battery.vsNew > 0 ? '+' : '') + pct(s.battery.vsNew, 1))}</div>${has(s.battery.vsNew) ? `<div class="batt" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, 100 + s.battery.vsNew))}%"></i></div>` : ''}${has(s.battery.vsNew) ? '' : note(T.noHealth)}</div>
  ${s.drives ? `<div class="card trips"><h2>${T.trips}</h2><div id="trips">${empty(T.loading)}</div></div>` : ''}
  ${s.spots.length ? `<div class="card trips"><h2>${T.cm.title}</h2><div id="spots"></div></div>` : ''}
  ${s.stays.length ? `<div class="card trips"><h2>${T.sm.title}</h2><div id="stays"></div></div>` : ''}</div>`;
}
// Said when the server has left something out because there is too much of it.
const capped = (what, shown, total) => total > shown ? note(T.capped[what](f(shown), f(total))) : '';
/* the map with all drives of the period */
const tripNo = n => `<b class="no">${n}</b>`;
const tripTime = d => `${day(d.start_date)} ${clock(d)}`;
const tripCard = (d, n, pin) => { const u = useOf(d), m = mins(d), v = (k, x, unit = '') => `<div><dt>${k}</dt><dd>${x}${unit && x !== DASH ? ` <small>${unit}</small>` : ''}</dd></div>`; return `<header>${tripNo(n)}<span><b>${placeName(d.from_place)} → ${placeName(d.to_place)}</b><small>${tripTime(d)}</small></span>${pin ? `<button data-close aria-label="${T.close}">×</button>` : ''}</header>
  <dl>${v(T.distance, f(U.dist(d.distance), 1), U.distU)}${v(T.duration, dur(m))}${v(T.avgUse, f(U.use(u)), U.useU)}${v(T.used, f(d.kwh, 1), 'kWh')}${v(T.battery, span(d.start_level, d.end_level))}${v(T.avgSpeed, m > 0 ? f(U.speed(d.distance / m * 60)) : DASH, U.speedU)}${v(T.ck.maxSpeed, f(U.speed(d.speed_max)), U.speedU)}${v(T.outside, f(U.temp(d.outside_temp_avg), U.tempD), U.tempU)}</dl>${d.track.length > 1 ? '' : note(T.noTrack)}${pin ? `<button class="btn" data-go="drives/${d.id}">${T.openDrive}</button>` : ''}`; };
const tripBrief = (l, pin) => { const most = pin ? 50 : 5; return `<header><span><b>${T.tripsHere(l.length)}</b></span>${pin ? `<button data-close aria-label="${T.close}">×</button>` : ''}</header><div class="few">${l.slice(0, most).map(([d, n]) => `<button data-pick="${n - 1}">${tripNo(n)}<span>${placeName(d.from_place)} → ${placeName(d.to_place)}<small>${tripTime(d)} · ${f(U.dist(d.distance), 1)} ${U.distU} · ${dur(mins(d))}</small></span></button>`).join('')}</div>${l.length > most ? `<small>${T.tripsMore(l.length - most)}</small>` : pin ? '' : `<small>${T.tripsPick}</small>`}`; };
let tripMap = null;
const closeTrips = () => { if (tripMap) { tripMap.close(); tripMap = null; } };
function drawTrips() {
  const el = $('#trips'), r = routes[statKey()]; if (!el) return;
  closeTrips();
  if (!r) { el.innerHTML = empty(T.loading); return; }
  if (r.failed) { el.innerHTML = `<div class="empty">${T.failed}<br><br><button class="btn" data-reload>${T.reload}</button></div>`; return; }
  const track = r.items.some(d => d.track.length > 1);
  el.innerHTML = `${capped('routes', r.items.length, r.total)}<div class="tripbox">${track ? '<div class="map"></div>' : empty(T.noTracks)}<div class="tripcard" hidden></div></div><div class="triplist" role="group" aria-label="${T.trips}">${pgBox}</div>`;
  const list = local({ kind: 'routes', key: statKey(), box: el.querySelector('.triplist'), total: r.items.length, T, after: () => tripMap?.mark(),
    html: (a, b) => r.items.slice(a, b).map((d, i) => `<button data-trip="${a + i}">${tripNo(a + i + 1)}<span>${placeName(d.from_place)} → ${placeName(d.to_place)}<small>${tripTime(d)}</small></span><em>${f(U.dist(d.distance), 1)} ${U.distU}</em></button>`).join('') });
  if (track) tripMap = trips({ box: el.querySelector('.map'), card: el.querySelector('.tripcard'), list: el.querySelector('.triplist'), items: r.items, controls, blue: blue(), dark: isDark(), full: tripCard, brief: tripBrief, reveal: i => { if (paged()) list.reveal(i); } });
}
/* the map with all places of charging of the period */
const spotCost = s => !has(s.cost) ? DASH : `${costText(s.cost)}${s.paid < s.n ? ` <small>(${s.paid}/${s.n})</small>` : ''}`;
const spotCard = (s, n, pin) => { const v = (k, x, unit = '') => `<div><dt>${k}</dt><dd>${x}${unit && x !== DASH ? ` <small>${unit}</small>` : ''}</dd></div>`; return `<header>${tripNo(n)}<span><b>${placeName(s.place)}</b><small>${T.cm.times(s.n)} · ${T.cm.last(day(s.last[0].start_date))}</small></span>${pin ? `<button data-close aria-label="${T.close}">×</button>` : ''}</header>
  <dl>${v(T.kpi.added, f(s.kwh, 1), 'kWh')}${v(T.kpi.gained, f(U.dist(s.km)), U.distU)}${v(T.chargeCost, spotCost(s))}${v(T.kpi.avgPrice, has(s.price) ? s.price === 0 ? T.pl.free : `${eur(s.price)} <small>/kWh</small>` : DASH)}${v(T.kpi.chargeTime, dur(s.min))}${v(T.peak, f(s.peak), 'kW')}${v(T.kpi.dcShare, s.kwh > 0 ? pct(s.dc / s.kwh * 100) : DASH)}</dl>${s.lat === null ? note(T.cm.noPlace) : ''}
  ${pin ? `<div class="few">${s.last.map(c => `<button data-go="charges/${c.id}"><span>${day(c.start_date)} ${time(c.start_date)}<small>${c.dc ? T.dc : T.ac} · ${f(c.kwh, 1)} kWh${has(c.cost) ? ' · ' + costText(c.cost) : ''}</small></span>›</button>`).join('')}</div>${s.n > s.last.length ? `<small>${T.cm.newest(s.last.length)}</small>` : ''}` : ''}`; };
const spotBrief = (l, pin) => `<header><span><b>${T.cm.here(l.length)}</b></span>${pin ? `<button data-close aria-label="${T.close}">×</button>` : ''}</header><div class="few">${l.slice(0, pin ? 50 : 5).map(([s, i]) => `<button data-pick="${i}">${tripNo(i + 1)}<span>${placeName(s.place)}<small>${T.cm.times(s.n)} · ${f(s.kwh, 1)} kWh${has(s.cost) ? ' · ' + costText(s.cost) : ''}</small></span></button>`).join('')}</div>${pin ? '' : `<small>${T.tripsPick}</small>`}`;
let spotMap = null;
const closeSpots = () => { if (spotMap) { spotMap.close(); spotMap = null; } };
function drawSpots() {
  const el = $('#spots'), s = stat[statKey()], l = s?.spots; closeSpots(); if (!el || !l) return;
  const where = l.some(s => s.lat !== null);
  el.innerHTML = `${capped('spots', l.length, s.spotsTotal)}<div class="tripbox">${where ? '<div class="map"></div>' : empty(T.cm.noPlace)}<div class="tripcard" hidden></div></div><div class="triplist" role="group" aria-label="${T.cm.title}">${pgBox}</div>`;
  const list = local({ kind: 'spots', key: statKey(), box: el.querySelector('.triplist'), total: l.length, T, after: () => spotMap?.mark(),
    html: (a, b) => l.slice(a, b).map((s, i) => `<button data-spot="${a + i}">${tripNo(a + i + 1)}<span>${placeName(s.place)}<small>${T.cm.times(s.n)}</small></span><em>${f(s.kwh, 1)} kWh<small>${has(s.cost) ? costText(s.cost) : DASH}</small></em></button>`).join('') });
  spotMap = chargeMap({ box: el.querySelector('.map'), card: el.querySelector('.tripcard'), list: el.querySelector('.triplist'), spots: l, controls, colour: getComputedStyle(document.documentElement).getPropertyValue('--good').trim(), full: spotCard, brief: spotBrief, reveal: i => { if (paged()) list.reveal(i); } });
}
/* the map with all places of parking of the period */
const stayCard = (s, n, pin) => { const v = (k, x, unit = '') => `<div><dt>${k}</dt><dd>${x}${unit && x !== DASH ? ` <small>${unit}</small>` : ''}</dd></div>`, [loss, unit, also] = lossOf(s, '≈ '); return `<header>${tripNo(n)}<span><b>${placeName(s.place)}</b><small>${T.pk.visits(s.n)}</small></span>${pin ? `<button data-close aria-label="${T.close}">×</button>` : ''}</header>
  <dl>${v(T.kpi.parkTime, dur(s.min))}${v(T.kpi.lossPark, loss, `${unit}${also ? ` · ${also}` : ''}`)}${v(T.pk.sentry, s.known < 1 ? DASH : s.sentry >= 1 ? dur(s.sentry) : T.ck.off)}</dl>${s.lat === null ? note(T.cm.noPlace) : ''}
  ${pin ? `<div class="few">${s.last.map(p => `<button data-go="parking/${p.id}"><span>${day(p.from)} ${parkSpan(p)}<small>${dur(p.min)}</small></span>›</button>`).join('')}</div>${s.n > s.last.length ? `<small>${T.cm.newest(s.last.length)}</small>` : ''}` : ''}`; };
const stayBrief = (l, pin) => `<header><span><b>${T.sm.here(l.length)}</b></span>${pin ? `<button data-close aria-label="${T.close}">×</button>` : ''}</header><div class="few">${l.slice(0, pin ? 50 : 5).map(([s, i]) => `<button data-pick="${i}">${tripNo(i + 1)}<span>${placeName(s.place)}<small>${T.pk.visits(s.n)} · ${dur(s.min)}</small></span></button>`).join('')}</div>${pin ? '' : `<small>${T.tripsPick}</small>`}`;
let stayMap = null;
const closeStays = () => { if (stayMap) { stayMap.close(); stayMap = null; } };
function drawStays() {
  const el = $('#stays'), s = stat[statKey()], l = s?.stays; closeStays(); if (!el || !l) return;
  el.innerHTML = `${capped('stays', l.length, s.staysTotal)}<div class="tripbox">${l.some(s => s.lat !== null) ? '<div class="map"></div>' : empty(T.cm.noPlace)}<div class="tripcard" hidden></div></div><div class="triplist" role="group" aria-label="${T.sm.title}">${pgBox}</div>`;
  const list = local({ kind: 'stays', key: statKey(), box: el.querySelector('.triplist'), total: l.length, T, after: () => stayMap?.mark(),
    html: (a, b) => l.slice(a, b).map((s, i) => { const [loss, unit] = lossOf(s); return `<button data-spot="${a + i}">${tripNo(a + i + 1)}<span>${placeName(s.place)}<small>${T.pk.visits(s.n)}</small></span><em>${dur(s.min)}<small>${loss === DASH ? DASH : `${loss} ${unit}`}</small></em></button>`; }).join('') });
  stayMap = chargeMap({ box: el.querySelector('.map'), card: el.querySelector('.tripcard'), list: el.querySelector('.triplist'), spots: l, controls, colour: blue(), full: stayCard, brief: stayBrief, weight: s => s.min, kind: 'stay', reveal: i => { if (paged()) list.reveal(i); } });
}
// Routes are loaded after the figures, and again only when the drives of the period changed.
async function loadTrips(key) {
  const s = stat[key], of = s && JSON.stringify([s.from, s.to, s.drives, s.km]);
  if (!s?.drives || routes[key]?.of === of) return;
  let r; const now = epoch;
  try { r = { ...await get('routes?' + key), of }; } catch { if (now !== epoch) return; r = routes[key]?.items ? routes[key] : { failed: true }; }
  routes[key] = r;
  if (page().tab === 'stats' && key === statKey()) drawTrips();
}
const statFigures = s => [[T.kpi.chargeTime, dur(s.chargeMin)], [T.kpi.charges, f(s.charges)],
  [T.kpi.parkTime, dur(s.parked.min)], [T.kpi.lossPark, ...lossOf(s.parked, '≈ ')], [T.kpi.sentry, s.parked.known > 0 ? dur(s.parked.sentry) : DASH], [T.kpi.stays, f(s.parked.n)]];
// What a parked car lost: energy first, then the range and the share of the battery behind it.
const lossOf = (s, about = '') => has(s.kwh) ? [`${s.estimated ? '≈ ' : ''}${f(s.kwh, s.kwh < 10 ? 2 : 1)}`, 'kWh', [has(s.km) && `${about}${f(U.dist(s.km), 1)} ${U.distU}`, has(s.level) && pct(s.level)].filter(Boolean).join(' · ')] : [f(U.dist(s.km), 1), U.distU, has(s.km) && has(s.level) ? pct(s.level) : ''];
let allKpis = false;
function kpis() {
  const { tab } = page(), x = current(); if (!x && !offline) return `<div class="kpis" aria-hidden="true">${'<div class="kpi load"><div class="k"></div><div class="v"></div></div>'.repeat(8)}</div>`;
  if (!x?.sum) return '';
  const s = x.completed ?? x.sum;
  let main, footer, extra, notes = '';
  if (tab === 'drives') {
    main = `<div class="drive-total">${kv(T.report.distance, f(U.dist(s.km), 1), U.distU)}<b>${icon(ICON.drives)}${T.records.drives(s.n)}</b></div>
      ${kv(T.kpi.driveTime, dur(s.min))}${kv(T.avgUse, f(U.use(s.whkm)), U.useU)}`;
    footer = kv(T.report.energy, f(s.n === 0 ? 0 : s.used, 1), 'kWh');
    extra = [[T.avgSpeed, s.min > 0 ? f(U.speed(s.km / s.min * 60)) : DASH, U.speedU], [T.ck.maxSpeed, f(U.speed(s.max_speed)), U.speedU], [T.kpi.longest, f(U.dist(s.longest), 1), U.distU]];
    if (s.measured && has(s.used)) notes = note(T.measured);
  } else if (tab === 'parking') {
    const days = s.lossMin / 1440, loss = lossOf(s);
    const daily = days > 0 && has(s.kwh ?? s.km) ? lossOf({ kwh: has(s.kwh) ? s.kwh / days : null, km: has(s.km) ? s.km / days : null, estimated: s.estimated }) : [DASH];
    main = kv(T.records.loss, loss[0], loss[1]) + kv(T.records.daily, daily[0], daily[1]) + kv(T.kpi.parkTime, dur(s.min)) + kv(T.records.sentry, s.known > 0 ? dur(s.sentry) : DASH);
    footer = `<span class="sub">ⓘ　${T.records.coverage}</span>`;
    extra = [[T.kpi.loss, ...loss], [T.kpi.lossDay, ...daily], [T.kpi.places, f(x.placesTotal)], [T.kpi.stays, f(s.n)],
      [T.kpi.lossRate, has(s.kwh) && days > 0 ? f(s.kwh / days / 24 * 1000) : DASH, 'W'], [T.kpi.asleep, dur(s.asleep)]];
    if (s.estimated) notes = note(T.pk.estimate);
  } else {
    main = kv(T.report.known, eur(s.cost)) + kv(T.kpi.added, f(s.kwh, 1), 'kWh') + kv(T.kpi.gained, f(U.dist(s.km)), U.distU) + kv(T.kpi.avgPrice, eur(s.price), '/kWh') + kv(T.kpi.chargeTime, dur(s.min)) + kv(T.peak, f(s.peak), 'kW');
    extra = [[T.kpi.charges, f(s.n)], [T.kpi.dcShare, s.kwh > 0 ? pct(s.dc / s.kwh * 100) : DASH], [T.kpi.eff, pct(s.efficiency)]];
    footer = s.n && has(s.paid) ? s.n === s.paid ? `<span class="priced">${reportIcon('check')}${T.records.priced(s.n)}</span>`
      : `<button class="link" data-missing aria-pressed="${missingOnly}">${missingOnly ? '× ' + T.report.missing : T.report.partial(s.paid + '/' + s.n) + ' ›'}</button>` : `<span class="sub">${T.cm.times(s.n)}</span>`;
    if (s.kwh > 0 && !has(s.cost)) notes = note(T.noCost);
  }
  return `<div class="record-summary"><div class="record-metrics${tab === 'charges' ? ' six' : ''}">${main}</div><div class="record-foot">${footer}
    <button class="link" data-kpis aria-expanded="${allKpis}">${allKpis ? T.kpi.less : T.kpi.all} ${reportIcon('expand')}</button></div>
    ${allKpis ? `<div class="record-extra">${extra.map(a => kv(...a)).join('')}</div>` : ''}</div>${notes}`;
}
/* parking */
const recordText = t => t ? T.pk.since(`${fullDate(t)} ${time(t)}`) : T.pk.sinceNone;
const parkSpan = p => { const a = new Date(p.from), b = p.to && new Date(p.to); return `${time(a)} – ${b ? (sameDay(a, b) ? '' : day(b) + ' ') + time(b) : T.pk.now}`; };
const complete = p => p.known >= p.min * .97;
const sentryText = p => p.known < 1 ? T.pk.noRecord : p.sentry >= 1 ? T.pk.sentryOn(dur(p.sentry)) : complete(p) ? T.pk.sentryOff : T.pk.noRecord;
// A stay is in the list, only its temperatures (`d`) are asked for. It stays open when the list turns to another page.
let kept = null;
const stayOf = id => { const p = lists[listKey('parking')]?.items.find(x => x.id === +id); if (p) kept = p; return p ?? (kept?.id === +id ? kept : null); };
const openLoads = new Set(); // stays whose charges are listed
// The battery at the start, what was gained or lost, and the room that is left. Without one of the ends there is no bar.
function levelBar(a, b) {
  if (!has(a) || !has(b)) return '';
  a = Math.round(a); b = Math.round(b); const net = b - a, n = Math.abs(net), change = net > 0 ? T.rec.gain(n) : net < 0 ? T.rec.drop(n) : T.rec.same;
  const piece = (cls, v) => v > 0 ? `<i class="${cls}" style="flex:${v}">${v >= 10 ? pct(v) : ''}</i>` : '';
  return `<div class="lvlbar" role="img" aria-label="${[T.rec.start(pct(a)), change, T.rec.room(pct(100 - b))].join(', ')}">${piece('was', Math.min(a, b))}${piece(net > 0 ? 'up' : 'down', n)}${piece('room', 100 - Math.max(a, b))}</div>${net < 0 ? `<p class="note fell" aria-hidden="true">${change}</p>` : ''}`;
}
function stayCharges(p) {
  const l = p.charges, row = (sign, to, name, about, kwh, more = '') => `<button class="load" ${to} ${more}>${sign}<span><b>${name}</b>${about ? `<span class="sub">${about}</span>` : ''}</span><span class="v">${kwh}</span>${reportIcon('expand')}</button>`;
  const energy = l => { const known = l.filter(x => has(x.kwh)); return known.length ? `${f(known.reduce((s, x) => s + x.kwh, 0), 1)} <small>kWh</small>` : DASH; }, when = x => has(x.from) ? stretch(x.from, x.to, !sameDay(new Date(x.from), new Date(p.from))) : '';
  if (!l.length) return '';
  if (l.length === 1) return row(chargeSign(l[0]), `data-go="charges/${l[0].id}"`, T.cm.times(1), when(l[0]), energy(l));
  const open = openLoads.has(p.id);
  return row(sign('bolt'), 'data-loads', T.cm.times(l.length), '', energy(l), `aria-expanded="${open}"`) + (open ? `<div class="loads">${l.map(x => row(chargeSign(x), `data-go="charges/${x.id}"`, when(x) || T.charges, '', energy([x]))).join('')}</div>` : '');
}
function stayDetail(p, d) {
  const [loss, unit] = lossOf(p), awake = (p.min - p.chargeMin) / 60;
  return sheet({ back: wide.matches ? null : back('parking', T.parking), title: placeName(p.place), sub: `${day(p.from)} ${parkSpan(p)}` }, mapLink(p),
    `<div class="card"><div class="grid lead1">${kv(has(p.kwh) ? T.records.loss : T.pk.rangeLoss, loss, unit)}${kv(T.kpi.parkTime, brief(p.min))}${has(p.kwh) ? kv(T.pk.rangeLoss, f(U.dist(p.km), 1), U.distU) : ''}${kv(T.kpi.lossRate, has(p.kwh) && awake >= 1 ? f(p.kwh / awake * 1000) : DASH, 'W')}</div>
      <details class="counted" data-of="${p.id}" ${$(`.counted[data-of="${p.id}"]`)?.open ? 'open' : ''}><summary>${icon(SIGN.info)}${T.rec.scope}</summary>${note(T.rec.counted(brief(Math.max(0, p.min - p.chargeMin))))}${has(p.level) ? note(T.rec.share(pct(p.level))) + note(T.rec.whole) : ''}${has(p.kwh) && p.estimated ? note(T.pk.estimate) : ''}</details></div>
    <div class="card">${levelHead(p.levelA, p.levelB)}${levelBar(p.levelA, p.levelB)}${stayCharges(p)}</div>
    <div class="card"><h2>${T.rec.status}</h2><div class="grid">${kv(T.records.sentry, p.known < 1 ? DASH : p.sentry < 1 && complete(p) ? T.ck.off : brief(p.sentry))}${kv(T.kpi.asleep, brief(p.asleep))}</div>${complete(p) ? '' : `<p class="note info">${icon(SIGN.info)}<span>${p.known < 1 ? T.rec.uncovered : T.rec.cover(`<b>${p.known / p.min < .01 ? '&lt;' + pct(1) : pct(p.known / p.min * 100)}</b>`)}</span></p>`}
      ${p.watch.length ? `<h3 class="k">${T.pk.watch}</h3><ul class="watch">${p.watch.map(([a, b]) => `<li>${stretch(a, b)}<small>${dur((b - a) / 60e3)}</small></li>`).join('')}</ul>` : ''}</div>`,
    d === 'missing' ? '' : d ? curveCard('parking', d, `<h2>${T.ck.climate}</h2>`) : note(T.loading));
}

/* parking and charging: the map with all places of the period. On a phone it stands above the list and a record has a page
   of its own; on a large screen it fills the page beside the list, and an open record stands below it. */
const isMap = tab => tab === 'charges' || tab === 'parking';
const placeBox = tab => isMap(tab) ? '<div class="placebox" id="placeBox"></div>' : '';
const placeCard = (s, times, values, tab, last) => `<header>${tripNo(s.no)}<span><b>${placeName(s.place)}</b><small>${times}</small></span><button data-close aria-label="${T.close}">×</button></header><dl>${values.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl><button class="btn" data-go="${tab}/${s.last}">${last}</button>`;
const PLACES = {
  charges: { title: () => T.cm.title, kind: 'spot', card: s => placeCard(s, T.cm.times(s.n), [[T.kpi.added, `${f(s.kwh, 1)} <small>kWh</small>`], [T.chargeCost, spotCost(s)], [T.kpi.chargeTime, dur(s.min)]], 'charges', T.cm.lastCharge) },
  parking: { title: () => T.sm.title, kind: 'stay', card: s => { const [loss, unit, also] = lossOf(s); return placeCard(s, T.pk.visits(s.n), [[T.duration, dur(s.min)], [T.pk.loss, loss === DASH ? DASH : `${loss} <small>${unit}${also ? ` · ${also}` : ''}</small>`], [T.pk.sentry, s.known < 1 ? DASH : s.sentry >= 1 ? dur(s.sentry) : T.ck.off]], 'parking', T.pk.lastStay); } },
};
let bigMap = null, bigView = null; // Preserve the viewport while refreshing the same set of places.
const closeBig = () => { if (bigMap) { bigView = { of: bigMap.of, ...bigMap.view() }; bigMap.close(); bigMap = null; } };
const placesKey = (l, tab) => `${wide.matches}${listKey(tab)}` + JSON.stringify(l.places.map(p => p.at));
// A map that fills the screen stays while the page below it is written anew, as after choosing a place on it.
const bigBox = () => bigMap.box.closest('.tripbox'), heldBig = () => !!bigMap && bigMap.tab === page().tab && onPage(bigBox()) !== bigBox();
function drawBig() {
  const el = $('#placeBox'), { tab, id } = page(), l = lists[listKey(tab)]; if (!el) return;
  const of = l?.places?.length ? placesKey(l, tab) : null, m = PLACES[tab];
  const frame = () => { el.innerHTML = `${wide.matches ? '' : `<div class="history-title"><h2>${tab === 'parking' ? T.kpi.places : T.cm.title}</h2><span>${T.records.spots(l.places.length)}</span></div>`}<div class="tripbox"><div class="map" role="group" aria-label="${m.title()}"></div><button class="allplaces" hidden>× ${T.pk.all}</button><div class="tripcard" hidden></div></div>${wide.matches ? '' : '<div class="place-key"></div>'}`; };
  if (heldBig()) {
    if (!l) { el.replaceChildren(onPage(bigBox())); return; } // the list is on its way
    if (of && bigMap.at === JSON.stringify(l.places.map(p => p.at))) { bigMap.of = of; frame(); el.querySelector('.tripbox').replaceWith(onPage(bigBox())); } else closeBig();
  }
  if (!of) { closeBig(); el.innerHTML = l?.items.length ? empty(T.cm.noPlace) : ''; return; }
  if (bigMap?.of === of && (heldBig() || el.contains(bigMap.box))) bigMap.update(l.places);
  else {
    closeBig(); frame();
    bigMap = parkingMap({ box: el.querySelector('.map'), card: el.querySelector('.tripcard'), all: el.querySelector('.allplaces'), places: l.places, controls, info: m.card, kind: m.kind, picked: pickedPlace, left: () => { location.hash = tab; }, start: bigView?.of === of ? bigView : null }); Object.assign(bigMap, { of, tab, at: JSON.stringify(l.places.map(p => p.at)) });
  }
  if (!wide.matches) el.querySelector('.place-key').innerHTML = placeLegend(tab, l) + (tab === 'parking' ? `<button class="link" data-stays aria-expanded="${staysOpen}">${staysOpen ? T.kpi.less : T.records.stays}${reportIcon('expand')}</button>` : '');
  const r = id && (l.items.find(x => x.id === +id) ?? (tab === 'parking' ? stayOf(id) : null)), d = id && (tab === 'parking' ? r : details.get(`${tab}/${id}`));
  bigMap.choose(id ? { id: +id, no: r?.no ?? null, at: has(d?.lat) && has(d?.lon) ? [d.lat, d.lon] : null } : null);
  if (!id) bigMap.select(placeFilter[tab] ?? null);
}
// Both the numbered map pins and the text legend select the same filtered list.
function pickedPlace(p) { filterRecords(p?.no ?? null); }

// Changing a date redraws only the figures, so the button keeps its focus.
function drawBody() {
  const body = $('#statBody'); if (!body) return draw();
  const next = $('[data-step="1"]'); if (next) next.disabled = (chosen.day ?? today()) >= today();
  const { tab, id } = page(), ready = !!current();
  body.classList.toggle('busy', !ready); $('#when').textContent = reportDate(current()); $('#excelMsg').textContent = '';
  if (tab === 'stats') {
    closeTrips(); closeSpots(); closeStays(); body.innerHTML = statCards();
    if (ready) { drawCharts(); drawTrips(); drawSpots(); drawStays(); }
    return;
  }
  $('#kpis').classList.toggle('busy', !ready);
  if (!ready) return;
  $('#kpis').innerHTML = kpis();
  const focus = document.activeElement?.closest?.('#statBody [data-go]')?.dataset.go, record = $('.record'), shown = recordId({ tab, id });
  openItem = record && shown ? `${tab}/${shown}` : null;
  body.querySelector('.pgfoot')?.watch?.disconnect();
  body.innerHTML = { drives, charges, parking }[tab](); drawFoot(); if (turned) { const by = turned; turned = null; settle(body.querySelector('.pgrows') ?? body, body.querySelector('.pgfoot') ?? body, by); }
  if (focus) body.querySelector(`[data-go="${focus}"]`)?.focus({ preventScroll: true });
  if (record && !(shown && record.shows && record.shows === details.get(openItem))) { record.shows = details.get(openItem); record.dataset.scroll = openItem ?? 'none'; if (routeMap) { routeMap.remove(); routeMap = null; } record.classList.toggle('whole', !shown); (record.querySelector('#placeRecord') ?? record).innerHTML = shown ? recordPage(tab, details.get(openItem), shown) : ''; drawRecordMap(); drawCharts(); keepDraft(); record.scrollTop = scroll.get(openItem) ?? 0; }
  drawBig(); seek();
}
// A record opened by its address is brought into sight in the list, once.
let sought = null;
// A link can lead to one part of a page. The list above it may still be loading and move it.
let partTo = null;
function seekPart() {
  const e = partTo && document.getElementById(partTo); if (!e) return;
  if (places) partTo = null;
  e.scrollIntoView({ block: 'center' }); e.classList.add('found'); e.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
}
function seek() {
  const { tab, id } = page();
  const k = `${tab}/${id}`, e = wide.matches && id && isList(tab) && k !== sought && view.querySelector(`.side [data-go="${k}"]`); if (!e) return;
  sought = k; const a = e.getBoundingClientRect(), b = e.closest('.side').getBoundingClientRect(), end = $('#statBody > .pgfoot')?.getBoundingClientRect().height ?? 0;
  if (a.top < b.top + 40 || a.bottom > b.bottom - end) e.scrollIntoView({ block: 'center' });
}
function drawRecordMap() { const route = $('#routeMap'), d = details.get(page().tab + '/' + recordId(page())); if (route) drawRoute(route, d.points, d.stops); drawPoint(); }
// On a large screen a new period shows its newest record, not the one opened before.
function resetRecordFilters() {
  placeFilter = {}; missingOnly = staysOpen = false; placeLimit = 6;
}
const leaveRecord = () => { resetRecordFilters(); const { tab, id } = page(); if (id && isList(tab)) history.replaceState(null, '', '#' + tab); pageNo = {}; };
function pickDate(days) { Object.assign(chosen, days); leaveRecord(); drawBody(); load(); }

/* login and settings */
const field = (id, label, attrs, hint = '') => `<label class="field" for="${id}"><span class="k">${label}</span><input id="${id}" name="${id}" ${attrs}>${hint ? `<span class="sub">${hint}</span>` : ''}</label>`;
const nameAttrs = 'autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="64" required';
// Plain text, because number fields drop a value typed with the "wrong" decimal sign without a word. The server checks the limits.
const number = (id, label, v, min, hint = '', more = '') => field(id, label, `type="text" inputmode="decimal" pattern="\\s*[0-9]{1,9}([.,][0-9]{0,6})?\\s*" autocomplete="off" value="${decimalText(v, T.locale)}" ${more}`, hint);
const message = '<p class="msg" role="alert"></p>';
// Language and appearance can be chosen before signing in. They are the same settings as later, kept in this browser.
const login = () => `<div class="login-road" aria-hidden="true"></div><header class="login-head">
  <a class="site" href="${SITE}" target="_blank" rel="noopener noreferrer" aria-label="Nikolane">${LOCKUP}</a>${looks(T, languages(), pref)}
  </header>
  <form class="login" data-form="login"><h1>${T.loginTitle}</h1><p class="sub">${T.loginIntro}</p>
  <div class="field"><label for="name">${T.userName}</label><div class="login-input">
    ${icon('<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 6 0 0 1 15 0"/>')}
    <input id="name" name="name" autocomplete="username" ${nameAttrs} value="${esc(setup.login?.name ?? '')}">
  </div></div>
  <div class="field"><label for="password">${T.password}</label><div class="login-input">
    ${icon('<rect x="4.5" y="10" width="15" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>')}
    <input id="password" name="password" type="password" autocomplete="current-password" maxlength="200" required autocapitalize="none" spellcheck="false" autocorrect="off" value="${esc(setup.login?.password ?? '')}">
    <button type="button" data-reveal aria-label="${T.showPassword}" aria-pressed="false" aria-controls="password">${icon('<path d="M2 12c5-9 15-9 20 0-5 9-15 9-20 0Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3l18 18"/>')}</button>
  </div></div>
  <div class="trap" aria-hidden="true"><input name="hp_extra" tabindex="-1" autocomplete="off"></div>${message}
  <button class="btn main">${T.signIn}</button><div class="login-links">${serverLink()}${helpLink('btn')}${docsLink('btn')}${repoLink('btn')}</div></form>${legal()}`;
const legal = () => `<p class="note legal">AGPL-3.0-or-later · <a href="/licenses.txt" target="_blank" rel="noopener">${T.licenses}</a> · <a href="/docs">${T.api.link}</a></p>`;
const roleName = r => r === 'admin' ? T.admin : T.user;
const segment = (key, now, options) => `<div class="seg">${options.map(([k, t, lang]) => `<button type="button" data-${key}="${k}" ${lang ? `lang="${k}"` : ''} aria-pressed="${k === now}">${t}</button>`).join('')}</div>`;
const opt = (name, choice, hint = '') => `<div class="opt" role="group" aria-label="${name}"><span>${name}${hint ? `<small>${hint}</small>` : ''}</span>${choice}</div>`;
const part = (title, body, tag = 'div', attrs = '') => `<${tag} class="card part" ${attrs}>${title ? `<h2>${title}</h2>` : ''}${body}</${tag}>`;
const SKETCH = { osm: ['#dfe8dc', '#a9cfe4', '#fff', '#f3b98a'], esri: ['#eeeade', '#b9d3e6', '#fff', '#e8c86a'], google: ['#e8eaed', '#8fd0ee', '#fff', '#fbd66b'] };
const sketch = k => { const [land, water, road, main] = SKETCH[k]; return `<svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="${land}" d="M0 0h120v64H0z"/><path fill="${water}" d="M0 46c26-12 38 6 62-2s34-20 58-16v36H0z"/><path fill="none" stroke="${road}" stroke-width="4" d="M-4 18l128 10M28-4l12 72M84-4 72 68"/><path fill="none" stroke="${main}" stroke-width="5" d="M-4 36C30 20 60 26 124 4"/></svg>`; };
const forAll = () => `<p class="scope">${icon(ICON.users)}${T.st.forAll}</p>`;
const esriChoice = () => `${opt(T.su.esri, segment('esri', esriOn() ? 'on' : 'off', [['off', T.su.off], ['on', T.su.on]]), T.su.esriNote)}`;
const currencyChoice = (hint = '') => { const names = new Intl.DisplayNames(T.locale, { type: 'currency' }); return opt(T.su.cur, `<select data-currency aria-label="${T.su.cur}">${Intl.supportedValuesOf('currency').map(c => `<option value="${c}" ${c === currency ? 'selected' : ''}>${c} · ${esc(names.of(c))}</option>`).join('')}</select>`, hint); };
const addressChoice = () => opt(T.pl.addr, segment('addr', options.addresses ? 'on' : 'off', [['off', T.su.off], ['on', T.su.on]]), T.pl.addrNote);
// The switch itself is on the page of the places; many look for it here.
const addressLink = () => opt(T.pl.addr, `<button type="button" class="link" data-go="settings/places" data-to="addresses">${T.pl.unnamedGo}</button>`, T.mp.addrNote(options.addresses));
const roadChoice = () => opt(T.mp.road, segment('road', options.roads ? 'on' : 'off', [['off', T.su.off], ['on', T.su.on]]), T.mp.roadNote);
function mapPart() {
  const admin = me.role === 'admin', k = googleKey(), now = provider();
  return part('', `<div class="providers" role="group" aria-label="${T.mp.title}">${providers().map(p => `<button data-provider="${p}" aria-pressed="${p === now}" ${p === 'google' && !k && !admin ? 'disabled' : ''}>${sketch(p)}<b>${T.mp.name[p]}</b><small>${p === 'google' && !k ? admin ? T.mp.needKey : T.mp.askAdmin : T.mp.about[p]}</small></button>`).join('')}</div><p class="note">${T.mp.where}</p>`, 'div', 'id="maps"') + (admin ? part(T.st.mapServices, `${forAll()}${esriChoice()}${roadChoice()}${addressLink()}${message}
  <details class="keybox" ${keyOpen ? 'open' : ''}><summary>${T.mp.key}<span class="sub">${k ? T.mp.isSet(esc(k.slice(-4))) : T.mp.notSet}</span></summary><form data-form="mapkey">${field('google', T.mp.keyLabel, `autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="120" required`)}${message}<div class="row"><button class="btn main">${T.mp.save}</button>${k ? `<button type="button" class="btn danger" data-dropkey>${T.mp.drop}</button>` : ''}</div>
  <ol class="steps">${T.mp.steps(`<a href="https://developers.google.com/maps/documentation/tile/cloud-setup" target="_blank" rel="noopener">Map Tiles API</a>`, `<code>${esc(location.origin)}/*</code>`).map(x => `<li>${x}</li>`).join('')}</ol></form></details>`) : '');
}
// Model and colour of the car's picture, saved with the account.
function lookPart() {
  const l = look(), known = Object.values(PAINTS).includes(l.colour);
  return part('', `<div class="stage">${carPicture(l.model, l.colour)}</div>
  <div class="k">${T.look.model}</div><div class="models" role="group" aria-label="${T.look.model}">${MODELS.map(m => { const [a, b] = carLabel(m); return `<button data-model="${m}" aria-pressed="${m === l.model}">${carPicture(m, l.colour)}<b>${a}</b><small>${b}</small></button>`; }).join('')}</div>
  <div class="k">${T.look.colour}</div><div class="paints" role="group" aria-label="${T.look.colour}">${Object.entries(PAINTS).map(([k, c]) => `<button data-paint="${c}" style="--paint:${c}" aria-pressed="${c === l.colour}" aria-label="${T.look.paint[k]}" title="${T.look.paint[k]}"></button>`).join('')}<label class="own ${known ? '' : 'on'}" style="--paint:${l.colour}" title="${T.look.own}"><input type="color" value="${l.colour}" aria-label="${T.look.own}" data-ownpaint></label></div>
  <p class="note"><b id="paintName">${known ? T.look.paint[Object.keys(PAINTS).find(k => PAINTS[k] === l.colour)] : `${T.look.own} ${l.colour.toUpperCase()}`}</b> · ${chosenLook() ? T.look.saved : T.look.auto}</p>${message}${chosenLook() ? `<button class="btn" data-autolook>${T.look.reset}</button>` : ''}`, 'div', 'id="look"');
}
async function saveOption(o, focus) {
  let bad = null; try { applyOptions(await send('options', o)); if ('addresses' in o) forget(); } catch (x) { bad = x; }
  if (!me) return; draw(); $(focus)?.focus({ preventScroll: true }); if (bad) { const m = view.querySelector('.msg'); if (m) m.textContent = reason(bad); }
}
// The time zone, kept with the account. The first choice follows the browser.
function zoneChoice() {
  const now = savedZone(), z = zone(), groups = zones(), listed = !now || groups.some(([, l]) => l.some(([id]) => id === now)), on = summer(z), one = ([id, text]) => `<option value="${id}" ${id === now ? 'selected' : ''}>${esc(text)}</option>`;
  return `${opt(T.st.zone, `<select data-zone aria-label="${T.st.zone}"><option value="">${T.auto} (${esc(browserZone().replaceAll('_', ' '))})</option>${listed ? '' : one([now, now])}${groups.map(([g, l]) => g ? `<optgroup label="${esc(g)}">${l.map(one).join('')}</optgroup>` : l.map(one).join('')).join('')}</select>`, T.st.zoneHint)}
  <p class="note">${T.st.zoneNow(time(Date.now()), offsetText(z))}${on === null ? T.st.dst.none : on ? T.st.dst.on : T.st.dst.off}</p>`;
}
async function saveZone(z) {
  const before = savedZone(), at = epoch; let bad = null; setZone(z);
  try { await send('prefs', { tz: z }); } catch (x) { bad = x; if (at === epoch) setZone(before); }
  if (at !== epoch) return; newZone(); $('[data-zone]')?.focus({ preventScroll: true }); if (bad) { const m = $('#zone .msg'); if (m) m.textContent = reason(bad); }
}
// Days begin at another moment, so everything sorted by days is asked for again.
function newZone() { forget(); forgetPages(); pageNo = {}; chosen.today = null; draw(); }
async function saveLook(b, focus) {
  const before = chosenLook(); setLook(b.model ? b : null); draw(); $(focus)?.focus({ preventScroll: true });
  try { await send('look', b); } catch (x) { setLook(before); draw(); const m = $('#look .msg'); if (m) m.textContent = reason(x); }
}
// Places with a name and a price, the battery's capacity, and whether addresses may be looked up.
let places = null, placeMap = null;
const placePart = () => `${part('', `<p class="note first">${T.pl.about}</p>${places ? places.length ? ownList('places') : note(T.pl.none) : waiting()}<button class="btn more" data-go="settings/place-new">${T.pl.add}</button>`)}
  ${part(T.pl.usual, `<p class="note first">${T.pl.usualAbout}</p>${number('usual', `${T.pl.price} (${currency})`, options.price, 0, T.pl.usualNote)}${message}<button class="btn main">${T.save}</button>`, 'form', 'data-form="usual"')}
  ${part('', `${addressChoice()}${message}`, 'div', 'id="addresses"')}`;
const capacityField = () => number('capacity', T.pl.capacity, options.capacity, 10, T.pl.capNote, 'max="300"');
function placePage(id) {
  if (!places) return waiting();
  const p = id === 'new' ? { name: '', radius: 50 } : places.find(x => x.id === +id);
  if (!p) return back('settings/places', T.pl.title) + empty(T.err.missing_place);
  return `${back('settings/places', T.pl.title)}<h1>${id === 'new' ? T.pl.add : esc(p.name)}</h1><form class="card" data-form="place" data-id="${id}"><div class="map" id="placeMap"></div><p class="note">${T.pl.pick}</p>
  ${field('name', T.pl.name, `autocomplete="off" maxlength="60" required value="${esc(p.name)}"`)}<div class="trio">${number('radius', T.pl.radius, p.radius, 10, '', 'max="2000" required')}${number('price', `${T.pl.price} (${currency})`, p.price, 0)}${number('fee', `${T.pl.fee} (${currency})`, p.fee, 0)}</div>
  ${message}<div class="row"><button class="btn main">${T.save}</button>${id === 'new' ? '' : `<button type="button" class="btn danger" data-dropplace="${id}">${T.pl.remove}</button>`}</div></form>`;
}
const closePlace = () => { if (placeMap) { placeMap.map.remove(); placeMap = null; } };
async function drawPlace() {
  closePlace(); const el = $('#placeMap'); if (!el) return;
  const id = el.closest('form').dataset.id, p = places.find(x => x.id === +id);
  if (!p && !status) { try { status = await get('status'); homeSync = Date.now(); } catch { /* the map then shows the whole world */ } if ($('#placeMap') !== el) return; }
  const at = p ? [p.lat, p.lon] : has(status?.lat) ? [status.lat, status.lon] : null, map = L.map(el, { zoomControl: false }); map.attributionControl.setPrefix(false); map.setView(at ?? [30, 10], at ? 16 : 2); controls(map, true);
  const radius = () => Math.max(10, Math.min(2000, numberOf($('#radius')?.value) || 50)), me = placeMap = { map, at: null };
  const put = q => { me.at = q; if (!me.mark) { me.ring = L.circle(q, { radius: radius(), color: blue(), weight: 2, fillOpacity: .12, interactive: false }).addTo(map); me.mark = L.marker(q, { draggable: true, keyboard: false, icon: L.divIcon({ className: 'trip-no on', iconSize: null, html: '<span>•</span>' }) }).addTo(map).on('drag', e => { const c = e.target.getLatLng(); put([c.lat, c.lng]); }); } me.mark.setLatLng(q); me.ring.setLatLng(q).setRadius(radius()); };
  if (at) put(at); map.on('click', e => { const c = e.latlng.wrap(); put([c.lat, c.lng]); }); $('#radius').oninput = () => me.ring?.setRadius(radius());
}
// The lists of places and of users.
const ownList = kind => `<div data-list="${kind}"><div class="list plain pgrows"></div><div class="pgfoot"></div></div>`;
const OWN = {
  places: p => `<button class="item" data-go="settings/place-${p.id}"><span><span class="t">${esc(p.name)}</span></span><span class="r sub">${has(p.price) ? priceText(p.price) : ''}</span></button>`,
  users: u => `<button class="item person" data-go="users/${u.id}" ${page().id === String(u.id) ? 'aria-current="true"' : ''}>${avatar(u)}<span class="id"><b>${esc(u.name)}${u.id === me.id ? `<em>${T.you}</em>` : ''}</b><small>${seenText(u)}</small></span><span class="col">${u.sessions ? T.us.sessions(u.sessions) : ''}</span>${badge(u.role)}${CHEVRON}</button>`,
};
function drawOwnLists() { for (const box of view.querySelectorAll('[data-list]')) { const kind = box.dataset.list, l = kind === 'users' ? found() : places; local({ kind, key: kind === 'users' ? query : '', box, total: l.length, T, html: (a, b) => l.slice(a, b).map(OWN[kind]).join('') }); if (kind === 'users') $('#nobody').hidden = l.length > 0; } }
const sizeChoice = () => `${opt(T.pg.size, `<div class="stepper"><button data-size="-1" aria-label="${T.pg.less}">−</button><input id="pagesize" type="text" inputmode="numeric" maxlength="2" autocomplete="off" value="${pageSize()}" aria-label="${T.pg.size}" aria-describedby="sizeHint"><button data-size="1" aria-label="${T.pg.moreRows}">+</button></div>`, `<span id="sizeHint">${T.pg.hint(MIN, MAX)}</span>`)}`;
let saving = null;
function setSize(v) {
  const input = $('#pagesize'), n = /^\s*\d+\s*$/.test(v) ? Math.max(MIN, Math.min(MAX, Number(v))) : pageSize(), say = (t, good) => { const m = input.closest('.card').querySelector('.msg'); m.textContent = t; m.classList.toggle('good', good); };
  input.value = n; for (const b of view.querySelectorAll('[data-size]')) b.disabled = n === (b.dataset.size > 0 ? MAX : MIN); if (n === pageSize()) return;
  setPageSize(n); lists = {}; pageNo = {}; forgetPages(); drawOwnLists(); say('', false); clearTimeout(saving);
  saving = setTimeout(async () => { const at = epoch; let bad = null; try { await send('prefs', { pageSize: n }); } catch (x) { bad = x; } if (at === epoch && input.isConnected) say(bad ? reason(bad) : T.pl.saved, !bad); }, 400);
}
let keyOpen = false;
const CHEVRON = '<svg class="ic go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const avatar = u => `<span class="avatar" data-tone="${u.id % 6}" aria-hidden="true">${esc([...u.name][0].toUpperCase())}</span>`;
const badge = r => `<span class="badge ${r}">${roleName(r)}</span>`;
/* The settings are a few short pages. A large screen shows their list beside the open one; others show the list first. */
const SECTION_ICON = {
  display: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', car: ICON.home,
  maps: '<path d="M9 4 4 6v14l5-2 6 2 5-2V4l-5 2zM9 4v14M15 6v14"/>',
  source: '<path d="M9.500 14.500l5-5M11 7l1.500-1.500a4 4 0 0 1 6 6L17 13M13 17l-1.500 1.500a4 4 0 0 1-6-6L7 11"/>',
  places: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>', general: '<rect x="3" y="7" width="16" height="10" rx="3"/><path d="M22 10.500v3M7 10.500v3M11 10.500v3"/>', users: ICON.users, database: ICON.database,
};
const OWN_SECTIONS = ['display', 'car', 'maps', 'account'], ADMIN_SECTIONS = ['source', 'places', 'general'];
const sectionTitle = k => ({ source: T.src.title, car: T.look.title, maps: T.mp.title, places: T.pl.title, users: T.us.title, database: T.db.title })[k] ?? T.st[k];
// What is chosen now, in a few words.
const sectionNow = k => ({
  display: () => [pref === 'auto' ? L10N[Object.keys(L10N).find(x => L10N[x] === T)].name : L10N[pref].name, themes().find(([x]) => x === theme.get())[1], U.distU].join(' · '),
  car: () => carLabel(look().model).join(' '), maps: () => T.mp.name[provider()],
  source: () => source ? T.src.state[source.state] : '',
  places: () => [places && T.st.nPlaces(places.length), has(options.price) && `${T.pl.usual}: ${priceText(options.price)}`].filter(Boolean).join(' · '), general: () => [currency, options.capacity && `${f(options.capacity)} kWh`].filter(Boolean).join(' · '), users: () => users ? T.us.count(users.length) : '', database: () => T.db.short,
})[k]();
function settingsMenu(open) {
  const row = (k, to = `settings/${k}`) => `<button class="setrow" data-go="${to}" ${k === open ? 'aria-current="true"' : ''}><span class="tile-ic" data-of="${k}">${icon(SECTION_ICON[k])}</span><span><b>${sectionTitle(k)}</b><small>${esc(sectionNow(k))}</small></span>${CHEVRON}</button>`;
  return `<button class="setrow whoami" data-go="settings/account" ${open === 'account' ? 'aria-current="true"' : ''}>${avatar(me)}<span><b>${esc(me.name)}</b><small>${roleName(me.role)} · ${T.st.account}</small></span>${CHEVRON}</button>
  ${setup.open ? `<button class="btn main su-resume" data-setup="resume">${T.su.resume}</button>` : ''}
  <h2 class="setgroup">${T.st.mine}</h2><div class="setlist">${OWN_SECTIONS.filter(k => k !== 'account').map(k => row(k)).join('')}</div>
  ${me.role === 'admin' ? `<h2 class="setgroup">${T.st.everyone}</h2><div class="setlist">${ADMIN_SECTIONS.map(k => row(k)).join('')}${wide.matches ? '' : row('users', 'users') + row('database', 'database')}</div>` : ''}`;
}
const themeChoice = () => { const now = theme.get(), pic = k => { const half = (x, dark) => `<g transform="translate(${x})"><path fill="${dark ? '#0b0c0e' : '#eef0f3'}" d="M0 0h96v56H0z"/><path fill="${dark ? '#24272c' : '#fff'}" d="M10 10h22v36H10zM38 10h48v16H38zM38 32h48v14H38z"/><path fill="#5a9dff" d="M42 14h18v4H42z"/></g>`; return `<svg viewBox="0 0 96 56" aria-hidden="true">${k === 'auto' ? `${half(0, false)}<svg x="48" width="48" height="56" viewBox="48 0 48 56">${half(0, true)}</svg>` : half(0, k === 'dark')}</svg>`; };
  return `<div class="themes" role="group" aria-label="${T.theme}">${themes().map(([k, t]) => `<button data-theme="${k}" aria-pressed="${k === now}">${pic(k)}<b>${t}</b></button>`).join('')}</div>`; };
const SECTIONS = {
  display: () => part(T.theme, themeChoice()) + part(T.language, segment('lang', pref, languages())) + part('', zoneChoice() + message, 'div', 'id="zone"') + part(T.st.units, unitChoices()) + part(T.st.lists, sizeChoice() + message),
  car: () => lookPart(), maps: () => mapPart(),
  account: () => `<div class="card row who">${avatar(me)}<span><b>${esc(me.name)}</b><span class="sub">${roleName(me.role)}</span></span><button class="btn" data-signout>${T.signOut}</button></div>
  ${me.fixed ? part(T.changePw, `<p class="note">${T.err.fixed}</p>`) : part(T.changePw, `<input class="trap" name="username" autocomplete="username" value="${esc(me.name)}" tabindex="-1" aria-hidden="true" readonly>
  ${field('current', T.curPw, 'type="password" autocomplete="current-password" maxlength="200" required')}${field('next', T.newPw, 'type="password" autocomplete="new-password" maxlength="200" required', me.role === 'admin' ? T.pwHint : T.pwStrong)}${field('repeat', T.repeatPw, 'type="password" autocomplete="new-password" maxlength="200" required')}
  ${message}<button class="btn main">${T.save}</button>`, 'form', 'data-form="password"')}`,
  source: () => source ? sourcePart(source, { T, segment, field, message, pull: options.pull ?? 'saving', car: status?.car?.name ?? null }) : waiting(),
  places: () => placePart(),
  general: () => part('', `${currencyChoice(T.su.curHint)}${message}`) + part(T.pl.battery, `${capacityField()}${message}<button class="btn main">${T.save}</button>`, 'form', 'data-form="capacity"'),
};
function settings(id) {
  const place = id?.startsWith('place-'), k = place ? 'places' : id ?? (wide.matches ? 'display' : null), done = flash ? `<p class="msg good done" role="status">${flash}</p>` : '';
  const body = () => place ? placePage(id.slice(6)) : `${done}${SECTIONS[k]()}`;
  if (wide.matches) return `<h1>${T.settings}</h1><div class="prefs"><aside aria-label="${T.settings}">${settingsMenu(k)}</aside><section>${place ? '' : `<h2 class="sechead">${sectionTitle(k)}</h2>`}${body()}${legal()}</section></div>`;
  if (!k) return `${rail.matches ? '' : back('home', T.home)}<h1>${T.settings}</h1>${settingsMenu()}${legal()}`;
  return place ? body() : `${back('settings', T.settings)}<h1>${sectionTitle(k)}</h1>${body()}`;
}
/* users: a module of its own that only administrators see */
let query = '', flash = '', flashNext = '';
const found = () => { const q = query.trim().toLowerCase(); return q ? users.filter(u => u.name.toLowerCase().includes(q)) : users; };
const seenText = u => u.seen ? T.us.seen(day(u.seen)) : T.us.notIn;
function usersPage(id) {
  if (!users) return `<h1>${T.us.title}</h1>${waiting()}`;
  if (id && !wide.matches) return back('users', T.us.title) + userForm(id);
  const n = users.filter(u => u.role === 'admin').length;
  return `${rail.matches ? '' : back('settings', T.settings)}<header class="uhead"><div><h1>${T.us.title}</h1><p class="sub">${T.us.count(users.length)} · ${T.us.admins(n)}</p></div><button class="btn main" data-go="users/new">${icon('<path d="M12 5v14M5 12h14"/>')}${T.addUser}</button></header>
  ${flash ? `<p class="msg good done" role="status">${flash}</p>` : ''}
  <div class="people ${id ? 'open' : ''}"><div class="card plist">${users.length > 5 ? `<input id="usersearch" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${T.us.search}" aria-label="${T.us.search}" value="${esc(query)}">` : ''}${ownList('users')}<p class="note" id="nobody" hidden>${T.us.nobody}</p></div>
  ${id ? `<section class="pform">${userForm(id)}</section>` : ''}</div>`;
}
function userForm(id) {
  const fresh = id === 'new', u = fresh ? { name: '', role: 'user' } : users.find(x => x.id === +id);
  if (!u) return empty(T.err.missing);
  const self = u.id === me.id, shut = wide.matches ? `<button class="gear" data-go="users" aria-label="${T.close}">${icon('<path d="M6 6l12 12M18 6L6 18"/>')}</button>` : '', H = wide.matches ? 'h2' : 'h1';
  const head = fresh ? `<${H}>${T.addUser}</${H}>` : `${avatar(u)}<div><${H}>${esc(u.name)}</${H}><p class="sub">${T.us.since(fullDate(u.created))}<br>${seenText(u)}${u.sessions ? ` · ${T.us.sessions(u.sessions)}` : ''}</p></div>`;
  const role = r => `<label class="role"><input type="radio" name="role" value="${r}" ${r === u.role ? 'checked' : ''}><span><b>${roleName(r)}</b><small>${T.us.may[r]}</small></span></label>`;
  return `<form class="card" data-form="user" data-id="${id}"><header class="phd">${head}${shut}</header>
  ${field('name', T.userName, `autocomplete="off" ${nameAttrs} value="${esc(u.name)}"`)}
  <fieldset class="roles"><legend class="k">${T.role}</legend>${role('user')}${role('admin')}</fieldset>
  ${self ? `<p class="note">${T.us.ownPw} <button type="button" class="link" data-go="settings/account">${T.st.account}</button></p>` : `<div class="pwrow">${field('password', fresh ? T.password : T.newPw, `autocomplete="off" ${nameAttrs.replace('64', '200').replace(' required', fresh ? ' required' : '')}`, fresh ? T.pwHint : `${T.keepPw} ${T.pwHint}`)}<button type="button" class="btn" data-genpw>${T.us.make}</button></div>`}
  ${message}<button class="btn main">${fresh ? T.addUser : T.save}</button>
  ${self || fresh ? '' : `<div class="drop"><p class="note">${T.us.dropNote}</p><button type="button" class="btn danger" data-remove="${u.id}">${T.remove}</button></div>`}</form>`;
}
// Easy to read out: no letters or digits that look alike.
const makePassword = () => { const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = ''; while (r.length < 14) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < 220 && r.length < 14) r += abc[x % 55]; return r; };
const languages = () => [['auto', T.auto], ...Object.keys(L10N).map(k => [k, L10N[k].name, true])], themes = () => [['auto', T.auto], ['light', T.light], ['dark', T.dark]];
const unitChoices = () => unitKeys.map(k => opt(T.unit[k], segment(k, getUnit(k), k === 'pressure' ? [['bar', 'bar'], ['psi', 'psi']] : [['metric', `${T.metric} (${k === 'distance' ? 'km' : '°C'})`], ['imperial', `${T.imperial} (${k === 'distance' ? 'mi' : '°F'})`]]))).join('');
function connectedTo(r) { source = r; resetSource(); forget(); noCar = false; draw(); loadChecks(); }
const FORMS = {
  async login(v) { await signIn(v.name, v.password, v.hp_extra); offline = false; await begin(); },
  async setup(v, form, say) {
    if (v.password !== v.repeat) return say(T.err.mismatch);
    const c = await send('challenge', { name: v.name });
    try { me = (await send('setup', { code: v.code, name: v.name, password: v.password, challenge: c.challenge, nonce: await solve(c) })).user; } catch (e) {
      if (e.message !== 'setup_done') throw e; // someone made the account meanwhile
      setup.needed = false; draw(); $('.msg').textContent = reason(e); return;
    }
    setup = { needed: false, open: true }; offline = false; await loadShared(); toStep(2);
  },
  async source(v, form, say) {
    const f = sourceForm(), about = { kind: f.kind, region: f.region, agree: v.agree === 'on' };
    if (!f.token) { const before = source?.connected; waitFor(await send('signin', about), before); draw(); view.querySelector('[data-copy]')?.focus({ preventScroll: true }); return; }
    say(T.src.state.connecting, true); connectedTo(await send('source', { ...about, token: v.token }));
  },
  async signedin(v, form, say) { say(T.src.si.finishing, true); connectedTo(await send('signedin', { back: v.back })); },
  async password(v, form, say) {
    if (v.next !== v.repeat) return say(T.err.mismatch);
    await send('password', { current: v.current, next: v.next });
    form.reset(); say(T.pwChanged, true);
  },
  async mapkey(v, form, say) {
    const k = v.google.trim(); keyOpen = true;
    // Google is asked first; a key limited to another address of this app is still saved.
    let problem = null; try { await tryGoogle(k); } catch (e) { problem = e; }
    if (problem?.status === 400 && !/referer|referrer/i.test(problem.detail)) return say(T.mp.rejected);
    applyOptions(await send('options', { google: k })); if (!problem) setProvider('google');
    draw(); const m = $('[data-form=mapkey] .msg'); if (m) { m.textContent = problem ? `${T.mp.savedBut}${problem.detail ? ` (${problem.detail})` : ''}` : T.mp.works; m.classList.toggle('good', !problem); }
  },
  async usual(v, form, say) {
    applyOptions(await send('options', { price: numberOf(v.usual) })); forget(); say(T.pl.saved, true);
    const now = $('.setrow[data-go="settings/places"] small'); if (now) now.textContent = sectionNow('places');
  },
  async capacity(v, form, say) { applyOptions(await send('options', { capacity: numberOf(v.capacity) })); lists = {}; stat = {}; say(T.pl.saved, true); },
  async cost(v, form, say) {
    const id = form.dataset.id; await send('cost/' + id, { cost: numberOf(v.cost) });
    // A newly priced record no longer belongs to the missing-only page.
    if (missingOnly && numberOf(v.cost) !== null) { missingOnly = false; delete pageNo[listKey('charges')]; }
    lists = {}; stat = {}; costFor = costDraft = null;
    try { await loadRecord('charges', id); } catch { details.delete('charges/' + id); }
    draw(); $('[data-cost]')?.focus({ preventScroll: true }); load();
  },
  async place(v, form, say) {
    if (!placeMap?.at) return say(T.pl.noPick);
    const id = form.dataset.id; places = await send(id === 'new' ? 'places' : 'places/' + id, { name: v.name, lat: placeMap.at[0], lon: placeMap.at[1], radius: numberOf(v.radius), price: numberOf(v.price), fee: numberOf(v.fee) });
    forget(); flashNext = T.pl.saved; location.hash = 'settings/places';
  },
  async user(v, form) {
    const id = form.dataset.id;
    users = await send(id === 'new' ? 'users' : 'users/' + id, { name: v.name, role: v.role, ...(v.password && { password: v.password }) });
    if (+id === me.id) me = (await get('me')).user;
    flashNext = id === 'new' ? T.us.added(esc(v.name)) : T.us.changed(esc(v.name)); location.hash = 'users';
  },
};
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, btn = form.querySelector('.main'), label = btn.textContent, msg = form.querySelector('.msg');
  const say = (t, good = false) => { msg.textContent = t; msg.classList.toggle('good', good); };
  if (btn.disabled) return;
  btn.disabled = true; btn.textContent = T.working; say('');
  try { await FORMS[form.dataset.form](Object.fromEntries(new FormData(form)), form, say); } catch (x) { say(reason(x)); }
  btn.disabled = false; btn.textContent = label;
});

/* charts */
const nice = m => { if (!(m > 0)) return 1; const p = 10 ** Math.floor(Math.log10(m)); return [1, 1.5, 2, 3, 4, 5, 8, 10].map(x => x * p).find(x => x >= m * 0.9999); };
let W = 326, H = 170;
const measure = el => { W = Math.max(260, el.clientWidth); H = wide.matches ? 216 : rail.matches ? 190 : 136; };
function tip(el, x, val, lab) { const t = el.querySelector('.tip'), b = document.createElement('b'); b.textContent = val; t.replaceChildren(b, lab); t.style.display = 'block'; const w = el.clientWidth, h = t.offsetWidth / 2; t.style.left = Math.max(h, Math.min(w - h, x * w)) + 'px'; t.style.top = '-34px'; }
const frame = max => [0, .5, 1].map(r => { const y = 14 + (H - 14) * (1 - r), v = max * r; return `<line x1="34" x2="${W}" y1="${y}" y2="${y}" stroke="var(${r ? '--line' : '--base'})"/><text x="28" y="${y + 4}" text-anchor="end">${f(v, Number.isInteger(v) ? 0 : 1)}</text>`; }).join('');
function drawBars(el, { short: lab, long }, v) {
  measure(el);
  const W0 = W, top = Math.max(...v), max = nice(top), b = (W - 34) / v.length, w = Math.min(64, b * .72);
  const every = Math.ceil((Math.max(...lab.map(l => l.length)) * 6.6 + 6) / b); // leave out labels that would touch
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H + 22}">${frame(max)}${v.map((n, i) => { const x = 34 + b * i + (b - w) / 2, h = (H - 14) * n / max, y = H - h, r = Math.min(4, h, w / 2); return `<g tabindex="0" role="img" aria-label="${long[i]} ${f(n, 1)} ${U.distU}" data-i="${i}"><rect x="${34 + b * i}" y="0" width="${b}" height="${H}" fill="transparent"/>${n > 0 ? `<path d="M${x} ${H}V${y + r}q0-${r} ${r}-${r}h${w - 2 * r}q${r} 0 ${r} ${r}V${H}Z" fill="var(--blue)"/>` : ''}<text x="${x + w / 2}" y="${H + 18}" text-anchor="middle">${i % every ? '' : lab[i]}</text></g>`; }).join('')}</svg><div class="tip"></div>`;
  el.querySelectorAll('g[data-i]').forEach(g => { const i = +g.dataset.i, on = () => tip(el, (34 + b * (i + .5)) / W0, `${f(v[i], 1)} ${U.distU}`, long[i]), off = () => { el.querySelector('.tip').style.display = 'none'; }; g.onpointerenter = on; g.onpointerdown = on; g.onfocus = on; g.onpointerleave = off; g.onblur = off; });
}

/* maps */
const controls = (map, zoom, whole) => mapControls(map, T, zoom, whole);
const blue = () => getComputedStyle(document.documentElement).getPropertyValue('--blue').trim();
const dot = (p, r = 7) => L.circleMarker(p, { radius: r, color: '#fff', weight: 2, fillColor: blue(), fillOpacity: 1 });
const still = { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false };
// The home map is kept between refreshes so that it does not flicker or reload.
let homeMap = null, routeMap = null;
function drawHomeMap(slot, at) {
  const look = `${provider()} ${isDark()} ${T.locale}`;
  if (homeMap && (homeMap.wide !== wide.matches || homeMap.look !== look)) { homeMap.map.remove(); homeMap = null; }
  if (!homeMap) {
    const el = document.createElement('div'); el.className = 'map'; el.id = 'homeMap'; slot.replaceWith(el);
    const map = L.map(el, { zoomControl: false, scrollWheelZoom: wide.matches });
    map.attributionControl.setPrefix(false); map.setView(at, 15);
    const layers = controls(map, wide.matches);
    const halo = L.circleMarker(at, { radius: 29, stroke: false, fillColor: blue(), fillOpacity: .16, interactive: false }).addTo(map);
    const mark = dot(at, 9).setStyle({ weight: 3 }).addTo(map);
    const centre = L.control({ position: 'bottomright' });
    centre.onAdd = () => {
      const button = L.DomUtil.create('button', 'vehicle-centre');
      button.setAttribute('aria-label', T.ck.recentre); button.title = T.ck.recentre;
      button.innerHTML = icon('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>');
      L.DomEvent.disableClickPropagation(button);
      button.onclick = () => { map.setView(mark.getLatLng(), 15, { animate: false }); homeMap.following = true; };
      return button;
    };
    centre.addTo(map);
    homeMap = { el, map, at, look, layers, wide: wide.matches, mark, halo, following: true };
    map.on('dragstart zoomstart', () => { if (!map.resizing) homeMap.following = false; });
    return;
  }
  const { el, map, layers, mark, halo, following } = homeMap;
  mark.setStyle({ fillColor: blue() }); halo.setStyle({ fillColor: blue() }); layers.sync();
  slot.replaceWith(onPage(el)); map.invalidateSize({ pan: false });
  if (homeMap.at[0] !== at[0] || homeMap.at[1] !== at[1]) {
    homeMap.at = at; mark.setLatLng(at); halo.setLatLng(at);
    if (following) map.setView(at, map.getZoom(), { animate: false });
  }
}
function drawRoute(el, points, stops) {
  const p = points.filter(x => has(x.lat) && has(x.lon)).map(x => [x.lat, x.lon]);
  if (!p.length) return;
  routeMap = L.map(el, wide.matches ? { zoomControl: false } : { ...still, dragging: !L.Browser.mobile, touchZoom: true, doubleClickZoom: true }); routeMap.attributionControl.setPrefix(false);
  const line = L.polyline(p, { color: blue(), weight: 4 }); routeMap.fitBounds(line.getBounds(), { padding: [22, 22], maxZoom: 16 }); controls(routeMap, wide.matches); edge(routeMap, p, 7); line.addTo(routeMap); L.circleMarker(p[0], { radius: 6, color: blue(), weight: 3, fillColor: '#fff', fillOpacity: 1 }).addTo(routeMap); dot(p.at(-1)).addTo(routeMap);
  for (const x of stops) if (has(x.lat) && has(x.lon)) L.marker([x.lat, x.lon], { icon: L.divIcon({ className: 'stopmark', html: 'P', iconSize: [22, 22] }), title: `${x.place ? x.place + ' · ' : ''}${time(x.start_date)} · ${standing(x)}`, keyboard: false }).addTo(routeMap);
  const at = momentOf(`drives/${recordId(page())}`); if (at !== null) markRoute(points, at);
}
// The moment chosen on a curve, on the route. Without a position near that moment there is no mark.
function markRoute(points, at) {
  if (!routeMap) return;
  const p = points.reduce((a, x) => has(x.lat) && has(x.lon) && Math.abs(x.at - at) <= 120e3 && !(a && Math.abs(a.at - at) <= Math.abs(x.at - at)) ? x : a, null), mark = routeMap.moment;
  if (!p) { mark?.remove(); routeMap.moment = null; return; }
  if (mark) mark.setLatLng([p.lat, p.lon]); else routeMap.moment = L.circleMarker([p.lat, p.lon], { radius: 8, color: '#fff', weight: 3, fillColor: getComputedStyle(document.documentElement).getPropertyValue('--orange').trim(), fillOpacity: 1, interactive: false }).addTo(routeMap);
}

// Where one charge or stay was. Like the home map it is kept while the page around it is written anew.
const pointSlot = (p, colour) => `<div id="pointSlot" data-lat="${p.lat}" data-lon="${p.lon}" data-colour="${colour}"></div>`;
let pointMap = null;
const closePoint = () => { if (pointMap) { pointMap.map.remove(); pointMap = null; } };
function drawPoint() {
  const slot = $('#pointSlot'); if (!slot) { if (pointMap && !view.contains(onPage(pointMap.el))) closePoint(); return; }
  const { lat, lon, colour } = slot.dataset, at = [+lat, +lon], look = `${lat} ${lon} ${colour} ${provider()} ${isDark()} ${T.locale} ${wide.matches}`;
  if (pointMap?.look === look) { slot.replaceWith(onPage(pointMap.el)); pointMap.map.invalidateSize({ pan: false }); pointMap.layers.sync(); return; }
  closePoint(); const el = document.createElement('div'); el.className = 'map'; el.id = 'pointMap'; slot.replaceWith(el);
  const map = L.map(el, wide.matches ? { zoomControl: false } : { ...still, dragging: !L.Browser.mobile, touchZoom: true, doubleClickZoom: true }); map.attributionControl.setPrefix(false); map.setView(at, 15);
  const layers = controls(map, wide.matches); dot(at, 9).setStyle({ fillColor: getComputedStyle(document.documentElement).getPropertyValue(`--${colour}`).trim() }).addTo(map); pointMap = { el, map, look, layers };
}
// On a narrow screen the place of a charge or stay opens over the page, with zoom and the choice of the map style.
const closeSpotMap = () => $('dialog.spotmap')?.close();
function openSpotMap(by) {
  const { tab, id } = page(), p = tab === 'parking' ? stayOf(id) : details.get(`${tab}/${id}`); if (!has(p?.lat) || !has(p?.lon)) return;
  const box = document.createElement('dialog'); box.className = 'spotmap'; box.setAttribute('aria-label', T.rec.map);
  box.innerHTML = `<header><b>${placeName(p.place)}</b><button class="x" data-close aria-label="${T.close}">×</button></header><div class="map"></div>`; document.body.append(box); box.showModal();
  const map = L.map(box.querySelector('.map'), { zoomControl: false }); map.attributionControl.setPrefix(false); map.setView([p.lat, p.lon], 16); controls(map, true, false);
  dot([p.lat, p.lon], 10).setStyle({ fillColor: getComputedStyle(document.documentElement).getPropertyValue(tab === 'charges' ? '--good' : '--blue').trim() }).addTo(map);
  box.querySelector('[data-close]').onclick = () => box.close(); box.onclose = () => { map.remove(); box.remove(); pointMap?.layers.sync(); if (by.isConnected) by.focus({ preventScroll: true }); };
}

// Without an answer the maps of OpenStreetMap and a default car are used.
const loadShared = () => Promise.allSettled([get('options').then(applyOptions), get('look').then(r => setLook(r.own, r.car)), get('prefs').then(r => { setPageSize(r.pageSize); setZone(r.tz); }), me?.role === 'admin' && get('source').then(r => { source = r; })]);
// The state of the connection, while its page is open. A form that is being filled in is left alone.
async function loadSource() {
  const { tab, id } = page(), form = () => view.querySelector('[data-form=source], .signin'); if (me?.role !== 'admin' || inSetup() || document.hidden || tab !== 'settings' || id !== 'source' || form() && !sourceForm().wait) return;
  let r; try { r = await get('source'); } catch { return; }
  if (sourceForm().wait) { if (arrivedSource(r)) connectedTo(r); else signInOver(); return; }
  if (JSON.stringify(r) !== JSON.stringify(source) && !form() && page().id === 'source') { source = r; draw(); }
}
// The page of a sign-in that is over changes by itself.
function signInOver() { const w = sourceForm().wait; if (Date.now() >= w.end && view.querySelector('.signin .cmd')) draw(); }
// The helper opens this app with #tesla/ and the address Tesla opened. It holds a code that works once, so it leaves the
// address bar and the history at once. Whoever is not signed in here does that first.
let brought = null;
function takeBrought() {
  const m = /^#\/?tesla\/(tesla:\/\/.+)$/.exec(location.hash); if (!m) return false;
  brought = m[1]; history.replaceState(null, '', location.pathname + '#settings/source'); return true;
}
async function finishSignIn() {
  if (!brought || me?.role !== 'admin') return; const back = brought; brought = null; resetSource(); if (setup.open) setupStep = 3;
  try { if (!source) source = await get('source'); } catch { /* the answer brings it */ }
  sourceForm().open = true; draw(); const say = (t, good) => { const m = view.querySelector('.msg'); if (m) { m.textContent = t; m.classList.toggle('good', good); m.scrollIntoView({ block: 'center' }); } }; say(T.src.si.finishing, true);
  try { connectedTo(await send('signedin', { back })); } catch (e) { say(reason(e), false); }
}
// Names and prices appear on every page, so what was loaded before is dropped.
function forget() { resetRecordFilters(); status = null; homeSync = null; recent = null; lists = {}; stat = {}; routes = {}; details = new Map(); }
let options = { capacity: null, addresses: false };
function applyOptions(o) { options = o; if (o.esri !== esriOn() && homeMap) { homeMap.map.remove(); homeMap = null; } setGoogleKey(o.google); allowEsri(o.esri); currency = o.currency; }
// "Do this later" is remembered in this browser, so the steps do not come back with every visit.
const later = { get() { try { return localStorage.getItem('setupLater') === '1'; } catch { return false; } }, set() { try { localStorage.setItem('setupLater', '1'); } catch { /* private mode */ } } };
// After signing in, or when the page is opened by someone signed in.
async function begin() {
  await Promise.all([loadShared(), get('setup').then(r => { setup = r; }).catch(() => {})]);
  draw(); load(); finishSignIn();
}
/* the steps after the first installation */
function toStep(n) { setupStep = Math.max(2, Math.min(LAST, n)); draw(); view.querySelector('h1')?.focus({ preventScroll: true }); view.querySelector('.pane')?.scrollTo({ top: 0 }); loadChecks(); }
async function loadChecks() {
  if (!inSetup() || !me || document.hidden) return;
  const now = () => JSON.stringify([checks, source]), before = now(), waits = () => setupStep === 3 && sourceForm().wait;
  try { [checks, source] = await Promise.all([get('checks'), get('source')]); } catch { return; }
  if (waits() && me) { if (arrivedSource(source)) { resetSource(); forget(); noCar = false; draw(); } else signInOver(); return; }
  if (!inSetup() || !me || view.querySelector('[data-form=source] input[name=token]')?.value) return; // nobody likes to paste twice
  if (setupStep > 2 && now() !== before) { const f = document.activeElement?.dataset?.setup; draw(); if (f) $(`[data-setup="${f}"]`)?.focus({ preventScroll: true }); }
}
const drawSetup = () => setupPage({ step: me ? setupStep : 1, T, checks, source, opt, segment, field, nameAttrs, message, legal, langs: { now: pref, all: languages() }, theme: { now: theme.get(), all: themes() }, units: unitChoices(), shared: me ? forAll() + currencyChoice(T.su.curHint) + esriChoice() + addressChoice() : '', capacity: me ? capacityField() : '' });

/* navigation: the address after # is the page, so the phone's back gesture works */
const TABS = ['home', 'cockpit', 'drives', 'parking', 'charges', 'stats', 'users', 'database', 'settings'], ADMIN_TABS = ['users', 'database'], tabs = () => TABS.filter(k => !ADMIN_TABS.includes(k) || me?.role === 'admin');
const isOwn = tab => tab === 'home' || tab === 'settings' || ADMIN_TABS.includes(tab); // pages without a period
const page = () => { const [t, id] = location.hash.replace(/^#\/?/, '').split('/'); const admin = me?.role === 'admin', ok = t === 'settings' ? OWN_SECTIONS.includes(id) || admin && (ADMIN_SECTIONS.includes(id) || /^place-(new|\d+)$/.test(id ?? '')) : t === 'users' ? /^(new|\d+)$/.test(id ?? '') : t === 'database' ? isView(id) : isList(t) && /^\d+$/.test(id ?? ''); return { tab: tabs().includes(t) ? t : 'home', id: ok ? id : null }; };
const scroll = new Map();
const banner = () => offline ? `<div class="banner" role="status"><span>${T.stale}</span><button class="btn" data-reload>${T.reload}</button></div>` : '';
const isList = tab => tab === 'drives' || isMap(tab);
// On a large screen the list and one record are shown side by side; without a choice, the newest drive or the map with all places.
const recordId = ({ tab, id }) => id ?? (wide.matches && tab === 'drives' ? lists[listKey(tab)]?.items[0]?.id ?? null : null);
const waiting = () => offline ? `<div class="empty">${T.failed}<br><br><button class="btn" data-reload>${T.reload}</button></div>` : `<div class="skel" role="status" aria-label="${T.loading}"><i></i><i></i><i></i><i></i></div>`;
const listHead = tab => `${chooser(T[tab])}<div id="kpis">${kpis()}</div>`;
const listPage = tab => `${listHead(tab)}${placeBox(tab)}<div id="statBody">${lists[listKey(tab)] ? { drives, charges, parking }[tab]() : waiting()}</div>`;
function recordPage(tab, d, id) {
  if (tab === 'parking') { const p = stayOf(id); if (p) return stayDetail(p, d); if (d) d = 'missing'; }
  if (!d) return waiting();
  if (d === 'missing') return (wide.matches ? '' : back(tab, T[tab])) + empty(T.missing);
  return { drives: driveDetail, charges: chargeDetail }[tab](d);
}

// The open record alone is written anew, the list and the map beside it stay.
function redrawRecord(focus) {
  const p = page(), id = recordId(p), d = details.get(`${p.tab}/${id}`), box = view.querySelector('.rec'), pane = box?.closest('.pane'); if (!box) return;
  const y = pane.scrollTop; if (routeMap) { routeMap.remove(); routeMap = null; }
  box.outerHTML = recordPage(p.tab, d, id); drawRecordMap(); drawCharts(); keepDraft(); pane.scrollTop = y; view.querySelector(focus)?.focus({ preventScroll: focus !== '#cost' });
}
function drawCharts() {
  const { tab } = page(), bars = $('#bars');
  if (isList(tab)) drawCurves(view, tab, details.get(tab + '/' + recordId(page())));
  if (bars) { const s = stat[statKey()]; drawBars(bars, barLabels(s), s.bars.map(U.dist)); }
}

let ck = null; // a page that looks after itself: the Cockpit or the database
// Writes the open page anew. What must survive that is put back at the end: positions of scrolling, the focus, typed text.
function draw() {
  if (ck) { ck.close(); ck = null; }
  const wizard = inSetup(); $('.app').classList.toggle('out', !me || wizard); nav.hidden = !me || wizard;
  const inCockpit = !!me && !wizard && page().tab === 'cockpit';
  $('.app').classList.toggle('cockpit', inCockpit);
  if (!inCockpit) { $('.app').classList.remove('immersive'); if (document.fullscreenElement && !isFull()) document.exitFullscreen().catch(() => {}); }
  if (!me || wizard) { closeDates(); closeTrips(); closeSpots(); closeStays(); closeBig(); closePoint(); closePlace(); nav.innerHTML = ''; if (routeMap) { routeMap.remove(); routeMap = null; } const form = view.querySelector('[data-form=setup],[data-form=login]')?.dataset.form, inputs = () => [...view.querySelectorAll(`[data-form=${form}] input`)], typed = form ? inputs().map(i => i.value) : []; // kept when the language changes
    view.innerHTML = `<div class="pane">${wizard ? drawSetup() : me === null ? login() : waiting()}</div>`; if (form) inputs().forEach((i, n) => { i.value = typed[n] ?? ''; }); return; }
  const p = page(), { tab } = p, id = recordId(p), d = id && details.get(tab + '/' + id);
  const focus = document.activeElement?.closest?.('[data-go]')?.dataset.go;
  const onCost = !!document.activeElement?.matches?.('[data-cost]');
  nav.setAttribute('aria-label', T.mainNav);
  view.dataset.tab = tab;
  nav.innerHTML = `<a class="brand" href="${SITE}" target="_blank" rel="noopener noreferrer" aria-label="Nikolane">${LOCKUP}${MARK}</a>` + tabs().map(k => `<button data-go="${k}" ${k === (!rail.matches && (tab === 'settings' || ADMIN_TABS.includes(tab)) ? 'home' : tab) ? 'aria-current="page"' : ''}><span class="pill">${icon(ICON[k])}</span><span class="name">${T[k]}</span></button>`).join('') + helpLink() + docsLink() + repoLink();
  if (routeMap) { routeMap.remove(); routeMap = null; } closeTrips(); closeSpots(); closeStays(); if (!heldBig()) closeBig(); closePlace(); if (!isMap(tab)) closePoint();
  if (tab === 'cockpit') {
    view.innerHTML = '<div class="pane ck-pane" data-scroll="cockpit"></div>';
    ck = cockpit(view.firstChild, { app: T, f, dur, clock: t => time(t), eur, date: t => dated(t, { day: 'numeric', month: 'short' }), get, send, reason, user: me.id }); return;
  }
  if (tab === 'database') {
    view.innerHTML = '<div class="pane dbpane"></div>';
    ck = database(view.firstChild, { app: T, f, esc, icon, changed: () => { forget(); users = places = null; noCar = false; loadShared(); }, signedOut, head: rail.matches ? '' : back('settings', T.settings) }, p.id); return;
  }
  openItem = wide.matches && id ? `${tab}/${id}` : null;
  const pane = (key, html, cls = '') => `<div class="pane ${cls}" data-scroll="${key}">${html}</div>`;
  let html;
  if (noCar && !isOwn(tab)) html = pane(tab, `${banner()}<h1>${T[tab]}</h1>${noCarYet()}`);
  else if (isList(tab)) {
    if (wide.matches) html = `<div class="top">${banner()}${listHead(tab)}</div><div class="split">${pane(tab, `<div id="statBody">${lists[listKey(tab)] ? { drives, charges, parking }[tab]() : waiting()}</div>`, 'side')}${isMap(tab) ? pane(openItem ?? 'none', `${placeBox(tab)}<div id="placeRecord">${id ? recordPage(tab, d, id) : ''}</div>`, `record atlas ${id ? '' : 'whole'}`) : pane(openItem ?? 'none', id ? recordPage(tab, d) : '', 'record')}</div>`;
    else html = pane(p.id ? `${tab}/${p.id}` : tab, banner() + (p.id ? recordPage(tab, d, p.id) : listPage(tab)));
  }
  else if (tab === 'home') html = status ? home() : pane('home', waiting());
  else if (tab === 'settings') html = pane(p.id ? 'settings/' + p.id : 'settings', banner() + settings(p.id), wide.matches ? '' : 'narrow');
  else if (tab === 'users') html = pane(p.id ? 'users/' + p.id : 'users', banner() + usersPage(p.id), wide.matches || !p.id ? 'userspane' : 'narrow');
  else html = pane('stats', banner() + stats());
  view.innerHTML = html;
  if (tab === 'home' && status && offline) view.querySelector('.pane').insertAdjacentHTML('afterbegin', banner());
  const record = $('.record'); if (record) record.shows = d || null;
  drawRecordMap(); drawCharts(); drawTrips(); drawSpots(); drawStays(); drawBig(); drawPlace(); keepDraft(); drawFoot(); drawOwnLists();
  const slot = $('#mapSlot');
  if (slot) drawHomeMap(slot, [status.lat, status.lon]);
  view.querySelectorAll('[data-scroll]').forEach(e => { e.scrollTop = scroll.get(e.dataset.scroll) ?? 0; });
  seek(); seekPart();
  if (focus) document.querySelector(`[data-go="${focus}"]`)?.focus({ preventScroll: true });
  if (onCost) $('[data-cost]')?.focus({ preventScroll: true });
}

// Everything the open page shows, as text, to see whether an answer changed anything.
const snapshot = p => { const id = recordId(p); return JSON.stringify([offline, noCar, p.tab === 'home' ? status : p.tab === 'stats' ? stat[statKey()] : p.tab === 'settings' ? [users?.length, places] : p.tab === 'users' ? p.id ? users?.map(u => [u.id, u.name, u.role]) : users :  lists[listKey(p.tab)], id && details.get(p.tab + '/' + id)]); };
async function loadRecord(tab, id) {
  try {
    const d = await get(`${tab}/${id}`), p = page(); details.set(`${tab}/${id}`, d);
    // A link to a later part of a drive with stops leads to the whole drive.
    if (d.id !== Number(id) && p.tab === tab && p.id === String(id)) { details.set(`${tab}/${d.id}`, d); location.replace(`#${tab}/${d.id}`); }
  }
  catch (e) { if (!(e instanceof Missing)) throw e; details.set(`${tab}/${id}`, 'missing'); }
}
// Addresses are looked up after they were first needed, so a page without them asks again a few times.
let asking = null, asked = { key: null, n: 0 };
function askAgain(p) {
  clearTimeout(asking); if (!options.addresses) return;
  const key = `${location.hash}?${statKey()}`, trips = p.tab === 'stats' ? routes[statKey()] : null;
  if (asked.key !== key) asked = { key, n: 0 };
  if (asked.n >= 10 || !/"(from_place|to_place|place)":null/.test(snapshot(p) + (trips ? JSON.stringify(trips.items ?? null) : ''))) return;
  asking = setTimeout(() => { if (document.hidden || !me) return; asked.n++; if (trips) trips.of = null; load(); }, 3000);
}
class NoCar extends Error {}
const getCars = async path => { const r = await get(path); if (r.car === null) throw new NoCar(); return r; };
// Loads what the open page needs. When it fails, the values from before stay and a line says that they are old (`offline`).
// turning: only another page of the list is wanted, the open record stays as it is
async function load(turning = false) {
  if (!me || inSetup() || ['cockpit', 'database'].includes(page().tab)) return; // these load their own data
  const at = epoch, p = page(), { tab, id } = p, per = statKey(), before = snapshot(p), wasOffline = offline, hadNone = noCar;
  try {
    if (tab === 'home') { status = await get('status'); homeSync = Date.now(); noCar = !status.car; }
    else if (tab === 'settings') { if (me.role === 'admin') [users, places] = await Promise.all([get('users'), get('places')]); }
    else if (tab === 'users') users = await get('users');
    else if (tab === 'stats') { stat[per] = await getCars('stats?' + per); chosen.today = stat[per].today; noCar = false; }
    else {
      const k = listKey(tab), size = pageSize(), pages = paged(), was = pageNo[k], at = pages && !was || tab === 'parking' && id && !stayOf(id) ? id : null, part = `&size=${size}${(at ?? null) !== null ? `&at=${at}` : was ? `&page=${was}` : ''}`;
      const list = async () => {
        let l = await getCars(k + part); const old = lists[k]; noCar = false; if (size !== pageSize() || pages !== paged() || was !== pageNo[k]) return;
        if (pages || has(at)) pageNo[k] = l.page; if (l.today) chosen.today = l.today;
        // On touch screens the parts loaded before stay, unless something was added.
        if (!pages && old?.items.length > size && l.items[0]?.id === old.items[0]?.id && l.sum?.n === old.sum?.n) l = { ...l, items: [...l.items, ...old.items.slice(l.items.length)], more: old.more };
        if (JSON.stringify(l) !== JSON.stringify(old)) lists[k] = l;
      };
      if (!wide.matches) await Promise.all([!id || tab === 'parking' && !stayOf(id)?.to ? list() : null, id ? loadRecord(tab, id) : null]); // a stay is in the list only, and the last one goes on
      else if (id) await Promise.all([list(), turning && details.has(`${tab}/${id}`) ? null : loadRecord(tab, id)]);
      else { await list(); const first = page().tab === tab && per === statKey() && recordId(p); if (first) await loadRecord(tab, first); }
    }
    offline = false;
  } catch (e) { if (at !== epoch) return; if (e instanceof NoCar) { noCar = true; offline = false; } else offline = true; }
  const now = page();
  if (now.tab !== tab || now.id !== id || !isOwn(tab) && per !== statKey()) return; // the user moved on
  // Redraw only when something changed, so an open table or a chart in use is left alone.
  if (snapshot(p) !== before) { if ($('#statBody') && offline === wasOffline && noCar === hadNone) drawBody(); else draw(); }
  else if (tab === 'home' && status) refreshAges();
  if (tab === 'home' && status && !offline) await loadRecent();
  if (tab === 'stats') await loadTrips(per);
  if (at === epoch) askAgain(page());
}
// "Parked for ..." keeps counting even when the car sends nothing new.
function refreshAges() {
  const e = $('#since'), sync = $('#homeSync');
  if (e && status.since) e.textContent = sinceText(status);
  if (sync) sync.textContent = syncTime();
  drawRecent();
}

view.addEventListener('scroll', e => { const k = e.target.dataset?.scroll; if (k) scroll.set(k, e.target.scrollTop); }, { passive: true, capture: true });
// The cars show an own colour while it is being picked; it is saved once it is chosen.
view.addEventListener('input', e => { if (e.target.id === 'cost') costDraft = e.target.value; if (e.target.id === 'usersearch') { query = e.target.value; drawOwnLists(); } if ('ownpaint' in e.target.dataset) for (const p of document.querySelectorAll('#look svg > g, #look .own')) p.style.setProperty('--paint', e.target.value); });
view.addEventListener('change', e => {
  if (e.target.id === 'pagesize') setSize(e.target.value);
  if (e.target.name === 'kind' && e.target.closest('[data-form=source]')) sourceForm().kind = e.target.value;
  if ('usecar' in e.target.dataset) send('usecar', { key: e.target.value }).then(r => { source = r; forget(); draw(); load(); }, x => { e.target.value = source.car; const m = view.querySelector('.msg'); if (m) m.textContent = reason(x); });
  if ('picklang' in e.target.dataset) { chooseLang(e.target.value); draw(); $('[data-picklang]')?.focus(); return; }
  if ('zone' in e.target.dataset) saveZone(e.target.value || null);
  if ('currency' in e.target.dataset) saveOption({ currency: e.target.value }, '[data-currency]'); if ('ownpaint' in e.target.dataset) saveLook({ model: look().model, colour: e.target.value.toLowerCase() }, '[data-ownpaint]'); });
document.addEventListener('click', async e => {
  for (const x of document.querySelectorAll('.export[open]')) if (!x.contains(e.target)) x.open = false;
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) {
    const from = page(); if (d.go.startsWith('charges/')) cameFrom = from.tab === 'parking' && from.id ? { charge: d.go, to: `parking/${from.id}` } : null;
    partTo = d.to ?? null;
    if (page().tab === 'stats' && d.go.split('/')[0] === 'charges') { choice = period(); leaveRecord(); }
    if (location.hash === '#' + d.go && b.matches('.side .item') && isMap(page().tab)) location.hash = page().tab; // a second click takes the choice back
    else if (location.hash === '#' + d.go) view.querySelector('.pane')?.scrollTo({ top: 0 }); else location.hash = d.go;
  }
  else if (d.curveTab) chooseCurve(d.curveTab);
  else if (d.export) exportTrack(b);
  else if ('excel' in d) exportExcel();
  else if ('spotMap' in d) openSpotMap(b);
  else if ('loads' in d) { const id = +recordId(page()); if (!openLoads.delete(id)) openLoads.add(id); redrawRecord('[data-loads]'); }
  else if (d.cost) { costFor = costFor === +d.cost ? null : +d.cost; costDraft = null; redrawRecord(costFor ? '#cost' : '[data-cost]'); }
  else if ('reveal' in d) {
    const password = b.form.elements.namedItem('password'), show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(show));
  }
  else if ('nextlook' in d) nextLook(T);
  else if (d.lang) { chooseLang(d.lang); draw(); $(`[data-lang="${pref}"]`)?.focus(); }
  else if (d.theme) { theme.set(d.theme); draw(); $(`button[data-theme="${d.theme}"]`)?.focus(); }
  else if (d.provider) {
    if (d.provider === 'google' && !googleKey()) { keyOpen = true; draw(); $('#google')?.focus(); return; }
    setProvider(d.provider); draw(); $(`[data-provider="${d.provider}"]`)?.focus({ preventScroll: true });
  }
  else if (d.region) { sourceForm().region = d.region; for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); }
  else if (d.system) { chooseSystem(d.system); draw(); $(`[data-system="${d.system}"]`)?.focus({ preventScroll: true }); }
  else if ('copy' in d) copyText(b);
  else if (d.source === 'way') { sourceForm().token = !sourceForm().token; const ok = view.querySelector('[name=agree]')?.checked; draw(); const a = view.querySelector('[name=agree]'); if (a) a.checked = ok; }
  else if (d.source === 'again') {
    b.disabled = true; const f = sourceForm(), before = f.wait.before; try { waitFor(await send('signin', { kind: f.kind, region: f.region, agree: true }), before); draw(); } catch (x) { b.disabled = false; const m = view.querySelector('.signin [role=status]'); if (m) m.textContent = reason(x); }
  }
  else if (d.source === 'change' || d.source === 'cancel') { resetSource(); sourceForm().open = d.source === 'change'; draw(); }
  else if (d.source === 'drop') {
    if (!('sure' in d)) { d.sure = ''; b.textContent = T.removeSure; return; }
    b.disabled = true; try { source = await send('source', {}, 'DELETE'); resetSource(); forget(); draw(); } catch (x) { b.disabled = false; const m = view.querySelector('.msg'); if (m) m.textContent = reason(x); }
  }
  else if (d.pull) saveOption({ pull: d.pull }, `[data-pull="${d.pull}"]`);
  else if (d.esri) saveOption({ esri: d.esri === 'on' }, `[data-esri="${d.esri}"]`);
  else if (d.road) saveOption({ roads: d.road === 'on' }, `[data-road="${d.road}"]`);
  else if (d.addr) saveOption({ addresses: d.addr === 'on' }, `[data-addr="${d.addr}"]`);
  else if (d.dropplace) {
    if (!('sure' in d)) { d.sure = ''; b.textContent = T.removeSure; return; }
    b.disabled = true; try { places = await send('places/' + d.dropplace, {}, 'DELETE'); forget(); location.hash = 'settings/places'; } catch (x) { b.disabled = false; const m = view.querySelector('.msg'); if (m) m.textContent = reason(x); }
  }
  else if (d.setup) {
    if (d.setup === 'resume') toStep(2);
    else if (d.setup === 'next') toStep(setupStep + 1);
    else if (d.setup === 'back') toStep(setupStep - 1);
    else {
      if (d.setup === 'end') { b.disabled = true; try { const v = $('#capacity')?.value; if (v !== undefined && numberOf(v) !== options.capacity) applyOptions(await send('options', { capacity: numberOf(v) })); await send('setupdone'); setup.open = false; } catch (x) { b.disabled = false; const m = view.querySelector('.msg'); if (m) m.textContent = reason(x); return; } }
      else later.set();
      setupStep = 1; checks = null; resetSource(); location.hash = 'home'; draw(); load();
    }
  }
  else if (d.model) saveLook({ model: d.model, colour: look().colour }, `[data-model="${d.model}"]`);
  else if (d.paint) saveLook({ model: look().model, colour: d.paint }, `[data-paint="${d.paint}"]`);
  else if ('autolook' in d) saveLook({ model: null }, '#look button');
  else if ('dropkey' in d) {
    if (!('sure' in d)) { d.sure = ''; b.textContent = T.removeSure; return; }
    b.disabled = true; try { applyOptions(await send('options', { google: '' })); keyOpen = false; draw(); } catch (x) { b.disabled = false; const m = $('[data-form=mapkey] .msg'); if (m) m.textContent = reason(x); }
  }
  else if (unitKeys.some(k => d[k])) { const k = unitKeys.find(x => d[x]); setUnit(k, d[k]); draw(); $(`[data-${k}="${d[k]}"]`)?.focus({ preventScroll: true }); }
  else if ('signout' in d) { b.disabled = true; try { await send('logout'); signedOut(); } catch (x) { if (me) { b.disabled = false; offline = true; draw(); } } }
  else if ('genpw' in d) { const i = $('#password'); i.value = makePassword(); i.focus(); i.select(); }
  else if (d.remove) {
    if (!('sure' in d)) { d.sure = ''; b.textContent = T.removeSure; return; }
    b.disabled = true;
    try { users = await send('users/' + d.remove, {}, 'DELETE'); flashNext = T.us.dropped; location.hash = 'users'; } catch (x) { b.disabled = false; const m = view.querySelector('.msg'); if (m) m.textContent = reason(x); }
  }
  else if ('reportDate' in d) reportCalendar(period() !== 'day');
  else if (d.period) {
    if (d.period === 'custom') return reportCalendar(true);
    choice = d.period; leaveRecord(); draw(); load(); $(`[data-period="${d.period}"]`)?.focus({ preventScroll: true });
  }
  else if (d.recordPlace) filterRecords(placeFilter[page().tab] === +d.recordPlace ? null : +d.recordPlace);
  else if ('clearFilter' in d) filterRecords(null);
  else if ('missing' in d) filterRecords(null, !missingOnly);
  else if ('moreSpots' in d) { placeLimit += 12; drawBody(); }
  else if ('stays' in d) { staysOpen = !staysOpen; drawBody(); $('[data-stays]')?.focus({ preventScroll: true }); if (staysOpen) $('.pgrows .day')?.scrollIntoView({ block: 'nearest' }); }
  else if ('kpis' in d) { allKpis = !allKpis; $('#kpis').innerHTML = kpis(); $('[data-kpis]')?.focus({ preventScroll: true }); }
  else if ('newest' in d) { pageNo = {}; delete lists[listKey(page().tab)]; draw(); load(); }
  else if (d.size) setSize(String(pageSize() + Number(d.size)));
  else if (d.step) pickDate({ day: addDays(chosen.day ?? today(), +d.step) });
  else if ('reload' in d) location.reload();
});
addEventListener('hashchange', () => {
  if (takeBrought()) { if (me) { draw(); finishSignIn(); } return; }
  const { tab, id } = page(); closeSpotMap(); closeFull();
  if (tab !== view.dataset.tab && isMap(tab) && !(cameFrom && cameFrom.to === `${tab}/${id}`)) { // back from a charge to its stay the list is as it was
    if (tab === 'charges') missingOnly = false;
    placeFilter[tab] = null;
  }
  const k = listKey(tab); if (id && isList(tab) && lists[k] && !lists[k].items.some(x => x.id === +id)) delete pageNo[k]; // the list then shows the page with this record
  flash = flashNext; flashNext = ''; closeDates();
  if (wide.matches && isMap(tab) && view.dataset.tab === tab && $('#placeBox') && current()) drawBody(); else draw(); // the map stays and moves to the place, or back to all places
  load();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (moved() && me && !inSetup()) newZone(); load(); });
setInterval(() => { loadChecks(); loadSource(); }, 3000);
// A charge that goes on is asked for again like the home page, until its bill is there.
const goesOn = p => p.tab === 'charges' && p.id && details.get('charges/' + p.id)?.end_date === null;
setInterval(() => { if (!document.hidden && (page().tab === 'home' || goesOn(page()))) load(); }, 10000);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const x = $('.export[open]'); if (x) { x.open = false; x.firstElementChild.focus(); } }
  if (!e.target.matches?.('[data-curve-tab]') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const l = [...e.target.parentElement.children], i = l.indexOf(e.target), to = { ArrowLeft: (i || l.length) - 1, ArrowRight: (i + 1) % l.length, Home: 0, End: l.length - 1 }[e.key];
  e.preventDefault(); chooseCurve(l[to].dataset.curveTab, true);
});
onPaged(() => { lists = {}; pageNo = {}; draw(); load(); });
for (const q of [wide, rail]) q.addEventListener('change', () => { draw(); load(); });
let lastWidth = 0;
// What was typed takes the form of the language as soon as the field is left or sent.
document.addEventListener('change', e => { if (e.target.matches?.('input[inputmode=decimal]')) { const n = numberOf(e.target.value); if (typeof n === 'number') e.target.value = decimalText(n, T.locale); } });
new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== lastWidth) { lastWidth = w; drawCharts(); homeMap?.map.invalidateSize({ pan: false }); tripMap?.resize(); spotMap?.resize(); stayMap?.resize(); bigMap?.resize(); pointMap?.map.invalidateSize({ pan: false }); routeMap?.invalidateSize({ pan: false }); } }).observe(view);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw());
takeBrought(); setLang(); draw();
try {
  setup = await get('setup');
  if (setup.needed) { me = null; draw(); } else { me = (await get('me')).user; if (setup.open && !later.get()) setupStep = 2; await begin(); }
} catch { if (me === undefined) { offline = true; draw(); } }
