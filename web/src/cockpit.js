// The Cockpit: collects the car's data, turns it into what the widgets show, and lays the widgets out.
// Widgets are in widgets.js, places in layouts.js, choosing and changing layouts in editor.js.
import './cockpit.css';
import './chargescene.css';
import U from './units.js';
import { metres, gradient } from './geo.js';
import { dayOf } from './day.js';
import { TYPES, bind, mount, simpleBoard, gears, lamps, speedScale, REGEN, OUT } from './widgets.js';
import { CHARGE, DEFAULT, GRID, listOf, rowsOf } from './layouts.js';
import createEditor from './editor.js';

const has = v => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), part = (v, max) => has(v) ? clamp(v / max, 0, 1) : 0;
const STALE = 60e3; // while driving, no news for this long means the values are old
const NOTHING = { car: {}, now: null, trip: null, driving: false };
const TYRES = ['fl', 'fr', 'rl', 'rr'];

/* What the widgets show, from the state of the car. It only works things out and changes nothing.
   S     the state (see `S` in cockpit() below): base, the stored values from /cockpit; live, the newest live values; link, whether
         they are arriving; more, the answer of /extras; news, when something was last heard; track, prof and hist for the pictures
   The second value has the texts (A: the whole app, T: the Cockpit) and the functions that format.
   Returns  t: texts, s: yes or no, f: shares 0…1 and angles, tone: colours, lamps: warning lights, want: values that move smoothly.
   The names in t, s, f and tone are what the widgets refer to with data-r, data-if, data-w and so on: see bind() in widgets.js. */
function read(S, { A, T, f, dur, clock, eur, date }) {
  const { base, live, link } = S, n = base.now ?? {}, trip = base.trip;
  // The live value if there is one, otherwise the last one this app has written down.
  const val = (k, stored) => link && live[k] !== undefined ? live[k] : stored ?? null;
  const minus = s => s.replace('-', '−'), state = val('state', null), gear = val('shift_state', null);
  const driving = link && state ? state === 'driving' : base.driving, charging = state === 'charging', asleep = state === 'asleep' || state === 'suspended', away = state === 'offline';
  // Old values are shown again after a restart, so for a car out of reach only the stored time is true.
  const age = S.now - (link && !asleep && !away ? Math.max(S.news.live, S.news.stored) : S.news.stored), stale = driving && age > STALE;
  // A parked car has no speed or power; while driving, nothing is invented for a missing value.
  const spd = driving ? val('speed', n.speed) : 0, pwr = driving ? val('power', n.power) : charging ? null : 0, ele = val('elevation', n.elevation), hdg = val('heading', null);
  // Below walking pace the figure would jump to extremes and says nothing.
  const inst = driving && spd >= 10 && has(pwr) ? pwr / spd * 1000 : null, g = driving ? gradient(S.track.points) : null;
  const soc = val('battery_level', n.level), limit = val('charge_limit_soc', null), range = val((base.car.rangeType === 'ideal' ? 'ideal' : 'rated') + '_battery_range_km', n.range_km);
  const inside = val('inside_temp', n.inside), outside = val('outside_temp', n.outside), route = asleep || away ? null : val('active_route', null), km = trip?.km, now = !!(trip?.live && driving);
  const soft = TYRES.map(k => val('tpms_soft_warning_' + k, null) === true), locked = val('locked', null), climate = val('is_climate_on', n.climate);
  const lit = { doors: val('doors_open'), trunk: val('trunk_open'), frunk: val('frunk_open'), windows: val('windows_open'), tyres: soft.some(Boolean), unlocked: locked === false && !driving, sentry: val('sentry_mode'), climate, plugged: val('plugged_in'), sleep: S.mayDim };
  const lampsOn = Object.fromEntries(Object.entries(lit).map(([k, v]) => [k, v !== true ? '' : ['sentry', 'climate', 'plugged'].includes(k) ? 'info' : driving && ['doors', 'trunk', 'frunk'].includes(k) ? 'alarm' : 'warn']));
  const bearing = has(hdg) ? (hdg % 360 + 360) % 360 : null;
  const point = has(bearing) ? Math.round(bearing / 45) % 8 : null, degrees = has(bearing) ? `${Math.round(bearing) % 360}°` : '–';
  const v = val('charger_voltage'), a = val('charger_actual_current'), h = val('time_to_full_charge'), toGo = U.dist(route?.km), loc = val('location', null) ?? (has(n.lat) ? { lat: n.lat, lon: n.lon } : null);
  const shownGear = driving ? gear ?? null : 'P', tone = {};
  // The charge that is going on, with its curve. Only alternating current has phases; a Supercharger names itself, or its place does.
  const load = S.charge && !S.charge.end_date && (charging || !link) ? S.charge : null, kw = val('charger_power', null), wires = val('charger_phases', null);
  const kind = !charging && !load ? null : wires > 0 ? 'ac' : link && live.supercharger === true ? 'super' : kw > 0 || load?.peak_kw > 0 ? load?.supercharger ? 'super' : !link && !load.dc ? 'ac' : 'dc' : null;
  /* the values that are asked for once a minute */
  const M = S.more ?? {}, X = T.x, wall = S.wall ?? Date.now(), yes = v => v === true ? T.on : v === false ? T.off : '–', text = v => typeof v === 'string' && v ? v : '–', mins = v => has(v) ? dur(v) : '–', money = v => has(v) ? eur(v) : '–';
  const pk = M.parking, parked = !!pk && !pk.to && !driving, stayMin = pk ? parked ? (wall - pk.from) / 60e3 : pk.min : null, W7 = M.week, D1 = M.today, hp = M.health, lc = M.charge, sw = M.software;
  const guard = driving || asleep ? false : away || !link ? null : val('sentry_mode', null), guardFor = guard && has(M.sentry?.since) ? (wall - M.sentry.since) / 60e3 : null;
  const recorded = pk && pk.known >= 1, plug = val('plugged_in', null), cs = val('charging_state', null), amps = val('charger_actual_current', null), ampMax = val('charge_current_request_max', null) ?? val('charge_current_request', null);
  const phases = val('charger_phases', null), sched = Date.parse(val('scheduled_charging_start_time', null) ?? ''), keep = val('climate_keeper_mode', null), screen = val('center_display_state', null), newer = val('update_available', null), next = val('update_version', null);
  const gate = val('charge_port_door_open', null), dayT = new Date(wall), first = W7 ? new Date(W7.first + 'T12:00:00Z') : null, shareNew = has(hp?.vsNew) ? 100 + hp.vsNew : null, ends = has(lc?.start_level) && has(lc?.end_level);
  const SIDES = { fl: 'driver_front', fr: 'passenger_front', rl: 'driver_rear', rr: 'passenger_rear' }, parts = Object.entries(SIDES).flatMap(([k, n]) => [['d' + k, val(n + '_door_open', null)], ['w' + k, val(n + '_window_open', null)]]);
  const openAt = [...parts, ['frunk', lit.frunk], ['trunk', lit.trunk]], day = dayOf(M, wall);
  for (const [k, v] of parts) lampsOn[k] = v === true ? driving && k[0] === 'd' ? 'alarm' : 'warn' : '';
  const calm = !Object.values(lampsOn).some(x => x === 'warn' || x === 'alarm'); lampsOn.port = gate === true ? 'info' : '';
  const lasted = load ? Math.max(0, wall - Date.parse(load.start_date)) / 60e3 : null, gained = load?.km;
  const mean = lasted >= 1 && has(load.kwh) ? load.kwh / lasted * 60 : null;
  // kWh per km of range. Older servers do not send it: then from the battery, or from this charge once it has given a few km.
  const rate = hp?.rate ?? (hp?.kwh > 0 && hp.fullKm > 0 ? hp.kwh / hp.fullKm : gained >= 5 && load.kwh > 0 ? load.kwh / gained : null);
  // The texts by group: sn Sentry Mode, c charging, ch the charging panel, pk parking, td today, wk week, sw software, h battery health, lc last charge.
  const t = {
    snNow: yes(guard), snText: guard === true ? X.watching : guard === false ? X.notWatching : '–', snFor: mins(guardFor), snToday: M.sentry?.known >= 1 ? dur(M.sentry.today) : '–', snPark: recorded ? dur(pk.sentry) : '–',
    cState: X.cs[cs] ?? (plug === false ? X.cs.Disconnected : '–'), cPhases: charging && has(phases) ? f(phases) : charging && has(a) ? 'DC' : '–', cLimit: has(limit) ? `${f(limit)} %` : '–', cAmpText: f(charging ? amps : null), cMax: f(ampMax), cPort: gate === true ? X.open : gate === false ? X.shut : '–', cPlug: plug === true ? X.yes : plug === false ? X.no : '–', cSched: sched > wall ? clock(sched) : '–',
    chKind: T.ch[kind] ?? A.cw.type.charging, chPlace: load?.place ?? '', chGain: has(gained) ? `+${f(U.dist(gained))}` : '–', chRate: charging && kw > 0 && rate > 0 ? f(U.dist(kw / rate)) : '–', chVolts: f(charging ? v : null), chReady: charging && h > 0 ? clock(wall + h * 36e5) : '–',
    chMoreName: kind === 'ac' ? X.phases : X.peak, chMore: kind === 'ac' ? f(wires) : has(load?.peak_kw) ? `${f(Math.max(load.peak_kw, kw ?? 0))} kW` : '–', chFor: mins(lasted), chCost: load?.cost === 0 ? A.pl.free : money(load?.cost), chPeak: f(has(load?.peak_kw) ? Math.max(load.peak_kw, kw ?? 0) : null), chAvg: f(mean, mean < 20 ? 1 : 0),
    keeper: X.keep[keep] ?? '–', pre: yes(val('is_preconditioning', null)), someone: { true: X.yes, false: X.no }[val('is_user_present', null)] ?? '–',
    pkCap: parked ? X.nowPark : X.lastPark, pkPlace: text(pk?.place), pkFor: mins(stayMin), pkLoss: has(pk?.kwh) ? `${pk.estimated ? '≈ ' : ''}${f(pk.kwh, pk.kwh < 10 ? 2 : 1)} kWh` : has(pk?.km) ? `${f(U.dist(pk.km), 1)} ${U.distU}` : '–', pkRange: f(U.dist(pk?.km), 1), pkSpan: has(pk?.levelA) && has(pk?.levelB) ? `${f(pk.levelA)} → ${f(pk.levelB)} %` : '–', pkAsleep: mins(pk?.asleep),
    tdKm: f(U.dist(D1?.km), 1), tdTime: mins(D1?.min), tdKwh: f(D1 && (D1.n ? D1.used : 0), 1), tdUse: f(U.use(D1?.whkm)), tdN: f(D1?.n), wkKm: f(U.dist(W7?.km)), wkTime: mins(W7?.min), wkKwh: f(W7 && (W7.n ? W7.used : 0), 1), wkUse: f(U.use(W7?.whkm)),
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['day' + i, first ? new Date(+first + i * 864e5).toLocaleDateString(A.locale, { timeZone: 'UTC', weekday: A.locale === 'zh-CN' ? 'narrow' : 'short' }).replace('.', '') : '–'])),
    swVersion: text(val('version', null)?.split(' ')[0] ?? sw?.version), swUpdate: newer === true ? next ? X.ready(next.split(' ')[0]) : X.yes : newer === false ? X.upToDate : '–', swModel: text(M.model), swSince: has(sw?.since) ? date(sw.since) : '–', swScreen: has(screen) ? screen === 0 ? T.off : T.on : '–',
    hFull: f(U.dist(hp?.fullKm)), hNew: has(hp?.vsNew) ? `${hp.vsNew < 0 ? '−' : '+'}${f(Math.abs(hp.vsNew), 1)} %` : '–', hKwh: f(hp?.kwh, 1), hCycles: f(hp?.cycles), hUsable: f(val('usable_battery_level', null)), hShare: has(shareNew) ? `${f(Math.min(100, shareNew))} %` : '–',
    lcPlace: text(lc?.place), lcKwh: f(lc?.kwh, 1), lcCost: lc?.cost === 0 ? A.pl.free : money(lc?.cost), lcTime: mins(lc?.duration_min), lcPeak: f(lc?.peak_kw), lcWhen: lc ? date(Date.parse(lc.start_date)) : '–', lcSpan: ends ? `${f(lc.start_level)} → ${f(lc.end_level)} %` : '–', lcFrom: has(lc?.start_level) ? `${f(lc.start_level)} %` : '–', lcTo: has(lc?.end_level) ? `${f(lc.end_level)} %` : '–',
    dayTime: clock(wall), ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ['h' + i, i === 4 ? A.pk.now : clock(+dayT - (4 - i) * 6 * 36e5)])),
    spd: f(U.speed(spd)), pwr: minus(f(pwr)), ele: f(U.height(ele)), inst: has(inst) ? minus(f(U.use(inst))) : '–', grd: has(g) ? `${g < -.05 ? '−' : '+'}${f(Math.abs(g), 1)} %` : '–',
    hdg: has(bearing) ? `${T.points[point]} ${degrees}` : '–', pt: has(bearing) ? T.points[point] : '–', deg: degrees,
    mode: stale ? T.stale : driving ? A.driving : charging ? A.charging : asleep ? `${A.parked} · ${A.asleep}` : away ? `${A.parked} · ${A.offline}` : A.parked, gear: shownGear ?? '–', gearText: `${T.gear}: ${shownGear ?? '–'}`,
    link: S.failed ? T.noLink : !link ? T.noLive : age === Infinity ? T.waiting : age < 10e3 ? T.liveNow : T.ago(age < 90e3 ? `${Math.round(age / 1000)} ${T.sec}` : dur(age / 60e3)),
    soc: f(soc), socP: has(soc) ? `${f(soc)} %` : '–', range: f(U.dist(range)), rangeU: has(range) ? `${f(U.dist(range))} ${U.distU}` : '–',
    cKw: f(val('charger_power')), cKwh: f(val('charge_energy_added'), 1), cSupply: has(v) && has(a) ? `${f(v)} V · ${f(a)} A` : '–', cLeft: has(h) && h > 0 ? dur(h * 60) : '–',
    tripCap: now ? T.thisTrip : T.lastTrip, useCap: now ? T.useNow : T.useLast, km: f(U.dist(km), 1), time: trip ? dur(trip.min) : '–', avg: trip && trip.min > 0 && has(km) ? f(U.speed(km / trip.min * 60)) : '–', max: f(U.speed(trip?.maxSpeed)), kwh: f(trip?.kwh, 1),
    socSpan: has(trip?.levelA) && has(trip?.levelB) ? `${f(trip.levelA)} → ${f(trip.levelB)} %` : '–', socA: has(trip?.levelA) ? `${f(trip.levelA)} %` : '–', socB: has(trip?.levelB) ? `${f(trip.levelB)} %` : '–', useTrip: f(U.use(trip?.use)), useAll: f(U.use(trip?.useAll)),
    inside: f(U.temp(inside), U.tempD), outside: f(U.temp(outside), U.tempD), climate: climate === true ? T.on : climate === false ? T.off : '–', odo: f(U.dist(val('odometer', n.odometer))),
    dest: route ? route.name : T.noRoute, toGo: f(toGo, toGo < 100 ? 1 : 0), timeLeft: has(route?.min) ? dur(route.min) : '–', eta: has(route?.eta) ? clock(route.eta) : '–', atArrival: has(route?.level) ? `${f(route.level)} %` : '–',
    profCap: S.prof ? `${T.profile} · ${f(U.height(S.prof.lo))}–${f(U.height(S.prof.hi))} ${U.heightU}` : T.profile,
  };
  for (const [k, share] of Object.entries(day.sum)) {
    const minutes = Math.round(share * 1440);
    t['d_' + k] = !day.list.length ? '–' : minutes && minutes % 60 === 0 ? `${minutes / 60} ${A.h}` : dur(minutes);
  }
  TYRES.forEach((k, i) => { const p = val('tpms_pressure_' + k, n[k]); t[k] = f(U.press(p), U.pressD); tone[k] = soft[i] ? 'warn' : ''; });
  Object.assign(tone, { mode: stale ? 'warn' : driving || charging ? 'on' : '', link: S.failed || !link ? 'warn' : age < STALE ? 'on' : '', soc: has(soc) && soc <= 10 ? 'low' : '', dest: route ? '' : 'none', eta: route?.delay >= 1 ? 'warn' : '' });
  Object.assign(tone, { sentry: guard === true ? 'watch' : guard === false ? 'idle' : '', update: newer === true ? 'warn' : '' });
  const share = v => part(v, 300);
  return {
    day, week: W7?.bars ?? [0, 0, 0, 0, 0, 0, 0], t, tone, lamps: lampsOn, gear: shownGear, point, trip, prof: S.prof, track: S.track, hist: S.hist, driving, stale, link, charging, kind, kw, charge: load, flowing: charging && kw > 0,
    s: { charging, route: !!route, bearing: has(hdg), limit: has(limit), calm, shut: openAt.every(x => x[1] === false) },
    f: { ...day.sum, snShare: recorded ? clamp(pk.sentry / Math.max(1, pk.min), 0, 1) : 0, cPower: charging ? Math.sqrt(part(val('charger_power', null), 250)) : 0, cAmps: charging && has(ampMax) && ampMax > 0 ? part(amps, ampMax) : 0, pkNap: pk ? clamp(pk.asleep / Math.max(1, pk.min), 0, 1) : 0, health: part(shareNew, 100), lcA: part(lc?.start_level, 100), lcD: ends ? part(lc.end_level - lc.start_level, 100) : 0,
      ...(has(pk?.levelA) && has(pk?.levelB) && { pkA: part(pk.levelA, 100), pkB: part(pk.levelB, 100) }),
      ...(ends && { lcB: part(lc.end_level, 100) }),
      soc: part(soc, 100), limit: part(limit, 100), inst: share(inst), useTrip: share(trip?.use), useAll: share(trip?.useAll), inT: has(inside) ? clamp((inside + 20) / 70, 0, 1) : 0, outT: has(outside) ? clamp((outside + 20) / 70, 0, 1) : 0, levelB: part(trip?.levelB, 100), levelD: has(trip?.levelA) && has(trip?.levelB) ? part(trip.levelA - trip.levelB, 100) : 0,
      way: route && has(route.km) && now && has(km) ? clamp(km / (km + route.km), 0, 1) : 0, slope: has(g) ? clamp(-g * 1.5, -25, 25) : 0, ...Object.fromEntries(TYRES.map(k => ['p' + k, part(val('tpms_pressure_' + k, n[k]), 4)])) },
    at: loc ? [loc.lat, loc.lon] : null, target: route && has(route.lat) && has(route.lon) ? [route.lat, route.lon] : null, road: route ? val('road', null) : null, delay: route?.delay >= 1 ? T.delay(f(route.delay)) : '',
    want: { spd: clamp(U.speed(spd) ?? 0, 0, speedScale().top), pwr: pwr ?? 0, ...(has(hdg) && { hdg }) }, pwr, ele,
  };
}
// The eased values as shares and angles. Power follows a square root, like the scale it is drawn on (widgets.js).
const moving = c => { const s = clamp(c.spd / speedScale().top, 0, 1); return { spd: s, spdDeg: s * 240 - 120, hdg: (c.hdg % 360 + 360) % 360, regen: c.pwr < 0 ? Math.sqrt(part(-c.pwr, REGEN)) : 0, out: c.pwr > 0 ? Math.sqrt(part(c.pwr, OUT)) : 0 }; };
// The heights along the track, for a small picture: both axes as shares 0…1. Null when there is too little to show.
function elevationProfile(track) {
  const pts = []; let d = 0;
  track.forEach((p, i) => { if (i) d += metres(track[i - 1], p); if (has(p[2])) pts.push([d, p[2]]); });
  if (pts.length < 3 || d < 300) return null;
  const lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), span = Math.max(20, hi - lo), end = pts.at(-1)[0] || 1;
  return { lo, hi, key: `${pts.length} ${d}`, pts: pts.map(p => [p[0] / end, (p[1] - lo) / span]) };
}

/* An example drive for the style previews, so that they show something even when the car is parked. */
function example(env) {
  const H = 36e5, wall = new Date(2026, 5, 18, 16, 30).getTime(), back = h => wall - h * H;
  const wave = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)), track = wave(80, i => [52.5 + i * .0004, 13.4 + i * .0005, 60 + 24 * Math.sin(i / 9) + 10 * Math.sin(i / 4) + i / 4]);
  const more = { now: wall, model: 'Model Y 74D', today: { n: 3, km: 46.2, min: 71, used: 7.7, whkm: 167 }, week: { km: 312, min: 402, n: 14, used: 54.6, whkm: 175, bars: [38, 61, 12, 74, 45, 36, 46], first: '2026-06-12' }, health: { fullKm: 498, vsNew: -3.4, kwh: 72.4, cycles: 86 },
    charge: { place: 'Supercharger Leipzig', kwh: 41.3, cost: 18.17, start_level: 18, end_level: 74, duration_min: 27, peak_kw: 187, start_date: new Date(back(20)).toISOString() },
    parking: { from: back(9.5), to: back(1), min: 510, place: 'Augustusplatz, Leipzig', kwh: 1.4, km: 8.2, levelA: 74, levelB: 72, asleep: 215, sentry: 262, known: 510 }, sentry: { since: back(2.4), today: 262, known: 900 }, software: { version: '2026.20.3', since: back(300) },
    day: [['online', back(24), back(21)], ['driving', back(21), back(20)], ['charging', back(20), back(19)], ['online', back(19), back(17)], ['asleep', back(17), back(9)], ['online', back(9), back(6)], ['offline', back(6), back(4.5)], ['online', back(4.5), back(1)], ['driving', back(1), wall]] };
  const demo = { charger_power: 11, charger_voltage: 230, charger_actual_current: 16, charge_energy_added: 12.6, time_to_full_charge: 1.4, charger_phases: 3, charge_current_request_max: 16, charging_state: 'Charging', plugged_in: true, charge_port_door_open: true };
  const S = { more, wall, now: 0, link: true, failed: false, mayDim: false, news: { live: 0, stored: 0 }, track: { version: 1, points: track }, prof: elevationProfile(track), hist: { version: 1, points: wave(120, i => 60 * Math.sin(i / 11) + 45 * Math.sin(i / 5) + 25) },
    base: { car: { rangeType: 'rated' }, driving: true, now: { }, trip: { live: true, km: 24.6, min: 31, maxSpeed: 118, kwh: 4.1, levelA: 78, levelB: 72, use: 167, useAll: 182, curve: { step: 1, points: wave(24, i => [i + .5, 170 + 70 * Math.sin(i / 2.2) + (i % 5) * 9]) } } },
    live: { state: 'driving', shift_state: 'D', speed: 84, power: 46, heading: 48, elevation: 86, battery_level: 72, rated_battery_range_km: 361, charge_limit_soc: 80, odometer: 46912, inside_temp: 21.5, outside_temp: 4.5, is_climate_on: true, windows_open: true, version: '2026.20.3', update_available: true, update_version: '2026.24', climate_keeper_mode: 'dog', is_user_present: true, is_preconditioning: false, center_display_state: 3, usable_battery_level: 71, driver_front_door_open: false, passenger_front_door_open: false, driver_rear_door_open: false, passenger_rear_door_open: true, driver_front_window_open: true, passenger_front_window_open: false, driver_rear_window_open: false, passenger_rear_window_open: false, doors_open: false, trunk_open: false, frunk_open: false, tpms_pressure_fl: 2.9, tpms_pressure_fr: 2.8, tpms_pressure_rl: 2.9, tpms_pressure_rr: 2.5, tpms_soft_warning_rr: true,
      active_route: { name: 'Leipzig Hbf', km: 72.4, min: 58, eta: new Date(2026, 0, 1, 18, 25).getTime(), level: 41, delay: 0 } } };
  // The widgets for the standing car show it parked and plugged in.
  const load = { ...more.charge, id: 0, end_date: null, start_date: new Date(back(1.15)).toISOString(), dc: false, supercharger: false, start_level: 55, kwh: 12.6, km: 84, cost: 5.54, peak_kw: 11, points: wave(40, i => ({ at: back(1.15) + i * 1.15 / 39 * H, kw: i < 2 ? i * 5 : 11, level: 55 + i * 17 / 39 })) };
  const m = read(S, env), still = read({ ...S, charge: load, live: { ...S.live, ...demo, state: 'charging', speed: 0, sentry_mode: true } }, env);
  return { ...m, still };
}

/* Widgets on their grid. Used for the page itself and inside the editor. */
export function createBoard(el, env) {
  const shown = new Map(); let model = null, F = null; // the widget as saved -> { el, view }
  function place(list, scr) {
    const { cols } = GRID[scr]; el.style.gridTemplate = `repeat(${rowsOf(list, scr)},minmax(0,1fr)) / repeat(${cols},minmax(0,1fr))`;
    for (const w of list) { const x = shown.get(w.id); if (!x) continue; x.el.style.gridArea = `${w.y + 1} / ${w.x + 1} / span ${w.h} / span ${w.w}`; x.el.classList.toggle('bare', w.f === false); x.el.dataset.color = w.c ?? 'blue'; }
  }
  return {
    set(list, scr) {
      for (const [id, x] of shown) if (!list.some(w => w.id === id && w.s === x.s)) { x.view.close(); x.el.remove(); shown.delete(id); }
      for (const w of list) if (!shown.has(w.id)) { const e = document.createElement('section'); e.setAttribute('aria-label', env.W.type[w.t]); e.dataset.id = w.id; el.append(e); shown.set(w.id, { el: e, s: w.s, view: mount(e, w, env) }); }
      place(list, scr);
      for (const w of list) el.append(shown.get(w.id).el); // reading order
      if (model) for (const x of shown.values()) x.view.update(model); if (F) for (const x of shown.values()) x.view.frame(F);
    },
    place, get: id => shown.get(id)?.el,
    shows: style => shown.size === 1 && shown.values().next().value.s === style, // only this one widget
    update(m) { model = m; for (const x of shown.values()) x.view.update(m); },
    frame(v) { F = v; for (const x of shown.values()) x.view.frame(v); },
    close() { for (const x of shown.values()) { x.view.close(); x.el.remove(); } shown.clear(); },
  };
}
let nextId = 1;
export const withIds = list => list.filter(w => Object.hasOwn(TYPES, w.t)).map(w => ({ ...w, id: nextId++ }));

// Which arrangement suits the window.
const low = matchMedia('(max-height: 499px)'), narrow = matchMedia('(max-width: 699px), (max-aspect-ratio: 4/5)'), upright = matchMedia('(orientation: portrait)');
const screenNow = () => low.matches && !upright.matches ? 's' : narrow.matches ? 'p' : 'l';

// ctx: { app (all texts), user, f (number formatting), dur, clock, get, send, reason }
export default function cockpit(root, ctx) {
  const { app: A, f, dur, clock, eur, date, get } = ctx, T = { ...A.ck, W: A.cw, speed: A.speed, distance: A.distance, duration: A.duration, avgSpeed: A.avgSpeed, battery: A.battery, used: A.used, inside: A.inside, outside: A.outside, odo: A.odo, added: A.added, range: A.range, power: A.power, minShort: A.min };
  const env = { A, T, W: A.cw, f, dur, clock, eur, date }, S = { base: null, live: {}, link: false, failed: false, mayDim: false, now: 0, news: { live: -Infinity, stored: -Infinity }, track: { version: 0, points: [] }, prof: null, hist: { version: 0, points: [] }, charge: null };
  root.innerHTML = `<div class="ck"><header class="ck-top"><div class="ck-state">${gears()}<strong class="mode" data-r="mode" data-tone-of="mode" role="status">–</strong>${lamps(T, ['sleep'])}</div>
    <span class="link" data-r="link" data-tone-of="link"></span>
    <button class="tool" data-act="charge" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 10-13h-7z"/></svg></button><button class="tool" data-act="layouts" aria-haspopup="dialog" aria-label="${A.cw.layouts}" title="${A.cw.layouts}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="9" rx="1.500"/><rect x="13" y="4" width="7" height="5" rx="1.500"/><rect x="4" y="15" width="7" height="5" rx="1.500"/><rect x="13" y="11" width="7" height="9" rx="1.500"/></svg></button><button class="tool full" data-full aria-label="${T.fullscreen}" title="${T.fullscreen}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="enter" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="leave" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg></button></header>
    <div class="ck-stage"><div class="ck-grid"></div></div></div>`;
  const ck = root.firstElementChild, head = bind(ck.querySelector('.ck-top')), stage = ck.querySelector('.ck-stage'), board = createBoard(stage.firstElementChild, env);
  const seen = (from, age) => { if (has(age)) S.news[from] = Math.max(S.news[from], performance.now() - age); };
  let gone = false, lock = null, tripId = null, model = null, layout = DEFAULT;
  const frame = document.querySelector('.app'), big = () => !!document.fullscreenElement || frame.classList.contains('immersive'), calm = matchMedia('(prefers-reduced-motion: reduce)');

  // The built-in simple layout is not made of widgets: while it is in use, `simple` stands in for the board.
  let brief = false, simple = null;

  function leaveSimple() {
    if (!simple) return;
    simple.close(); simple = null; ck.classList.remove('simple');
    if (model) { board.update(model); board.frame(moving(cur)); }
  }

  /* The charging panel takes the place of the built-in layouts while the car charges. An own layout stays, and the button at
     the top changes between the two. That choice (`wish`) counts for this charge only. */
  let loading = false, wish = null, panel = false;
  const wanted = () => loading && (wish ?? (brief || layout === DEFAULT));
  const swap = ck.querySelector('[data-act=charge]');
  swap.onclick = () => { wish = !panel; arrange(); render(); };
  function follow(m) {
    // Without a connection nobody knows whether it still charges: then everything stays as it is.
    if (m.link && m.charging !== loading) { loading = m.charging; wish = null; if (loading) chargeCurve(); else S.charge = null; }
    if (wanted() !== panel && !editor.editing()) arrange();
  }

  /* the layout */
  function arrange() {
    const scr = screenNow();
    panel = wanted(); swap.hidden = !loading; swap.setAttribute('aria-pressed', String(panel)); swap.title = panel ? T.ch.hide : T.ch.show; swap.setAttribute('aria-label', T.ch.show);
    if (panel) {
      leaveSimple(); ck.classList.remove('plain'); stage.dataset.none = '';
      if (ck.dataset.screen !== scr || !board.shows('scene')) { ck.dataset.screen = scr; board.set(withIds(CHARGE[scr]), scr); }
      return;
    }
    ck.dataset.screen = scr; ck.classList.toggle('plain', !brief && layout.bar === false);
    if (brief) {
      ck.classList.add('simple');
      board.set([], scr);
      simple ??= simpleBoard(ck, env);
      return;
    }
    leaveSimple();
    const list = withIds(listOf(layout, scr));
    board.set(list, scr); stage.dataset.none = list.length ? '' : A.cw.nothing;
  }
  let demo; const editor = createEditor({ ...ctx, W: A.cw, T, env: { ...env, demo: true }, root, ck, stage, board, screenNow, beforeEdit: leaveSimple, picked() { if (loading) wish = false; }, demo: () => demo ??= { m: example(env), F: moving({ spd: 84 * (U.miles ? .62 : 1), pwr: 46, hdg: 48 }) }, show(data, whole) { layout = data; brief = whole; arrange(); if (model) render(); } });
  const turned = () => { if (!editor.editing()) arrange(); else editor.fit(); };
  for (const q of [low, narrow, upright]) q.addEventListener('change', turned);
  ck.querySelector('[data-act=layouts]').onclick = () => editor.menu();

  /* moving parts are eased towards their target */
  const want = { spd: 0, hdg: 0, pwr: 0 }, cur = { ...want }; let raf = 0, last = 0, first = true;
  function step(t) {
    const k = calm.matches || first ? 1 : 1 - Math.exp(-Math.min(100, t - last) / 260); last = t; first = false; let busy = false;
    for (const n in want) { const d = n === 'hdg' ? ((want.hdg - cur.hdg) % 360 + 540) % 360 - 180 : want[n] - cur[n]; if (Math.abs(d) > .05) { cur[n] += d * k; busy = true; } else cur[n] += d; }
    (simple ?? board).frame(moving(cur)); raf = busy && !gone ? requestAnimationFrame(step) : 0;
  }
  const move = () => { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(step); } };

  const setTrack = points => { S.track = { version: S.track.version + 1, points }; S.prof = elevationProfile(points); };
  function render() {
    if (gone || !S.base) return;
    S.now = performance.now(); S.mayDim = big() && lock === 'refused';
    let m = read(S, env);
    if (m.at && m.driving && S.base.trip?.live && (!S.track.points.length || metres(S.track.points.at(-1), m.at) > 4)) { setTrack([...S.track.points, [...m.at, m.ele]]); m = read(S, env); }
    follow(m); model = m; Object.assign(want, m.want); ck.classList.toggle('stale', m.stale);
    head.update(m); (simple ?? board).update(m); move(); awake(m.driving || big());
  }

  /* keep the screen on during a drive and in full screen; browsers drop this whenever the page is hidden, so it is asked for again */
  async function awake(on) {
    try { if (on && !lock && !document.hidden) { lock = 'asking'; const l = await navigator.wakeLock.request('screen'); if (gone) return l.release(); lock = l; l.onrelease = () => { lock = null; }; } else if (!on && lock?.release) { lock.release(); lock = null; } } catch { lock = 'refused'; }
  }

  /* data */
  async function trip() {
    try {
      const d = await get('cockpit'); if (gone) return;
      S.failed = false;
      if (!d.car) { close(); root.innerHTML = `<div class="empty">${A.noCar}</div>`; return; }
      S.base = d; seen('stored', d.age);
      const t = d.trip?.track ?? [], at = model?.at;
      // Keep the points added live if they are ahead of what the database returned.
      if (d.trip?.id !== tripId || t.length) { const tail = d.trip?.id === tripId && d.trip.live && at && t.length && metres(t.at(-1), at) > 4 ? [[...at, model.ele]] : []; tripId = d.trip?.id ?? null; setTrack([...t, ...tail]); }
    } catch { if (gone) return; S.failed = true; S.base ??= NOTHING; }
    render();
  }
  // The browser connects again by itself after an interruption, but not after a refusal, and it does not notice a
  // connection that died silently, for example when the car changes its network. The server is heard every 15 s.
  let source = null, again = null, heard = 0;
  const hang = () => { clearTimeout(again); source?.close(); source = null; };
  function connect() {
    hang(); if (gone) return; heard = Date.now(); const s = source = new EventSource('/api/v1/live?road=1');
    s.onmessage = received; s.onerror = () => { S.link = false; render(); if (s === source && s.readyState === EventSource.CLOSED) again = setTimeout(connect, 10000); };
  }
  const revive = () => { if (source && !document.hidden && Date.now() - heard > 40000) connect(); };
  const restored = e => { if (e.persisted) connect(); };
  addEventListener('pagehide', hang); addEventListener('pageshow', restored);
  // Live values need not wait for the database.
  function received(e) { heard = Date.now(); const m = JSON.parse(e.data); S.link = m.link; Object.assign(S.live, m.v); seen('live', m.age); if (S.link) S.base ??= NOTHING; render(); }
  connect();
  // Once a second: the power for the curve of the last two minutes, and texts such as "12 s ago".
  const second = () => { if (model) { const p = S.hist.points; p.push(model.driving && has(model.pwr) ? model.pwr : 0); if (p.length > 120) p.shift(); S.hist.version++; } render(); revive(); };
  async function more() { try { const m = await get('extras'); if (!gone) { S.more = m; render(); } } catch { /* the last values stay */ } }
  // The curve and the bill of the charge that is going on.
  async function chargeCurve() {
    if (!loading) return;
    try {
      if (!S.more?.charge || S.more.charge.end_date) await more();
      const c = S.more?.charge; if (gone || !c || c.end_date) return;
      const d = await get('charges/' + c.id); if (!gone && loading) { S.charge = d; render(); }
    } catch { /* the last values stay */ }
  }
  arrange(); editor.start(); trip(); more(); const poll = setInterval(() => { if (!document.hidden) { trip(); chargeCurve(); editor.sync(); } }, 15000), slow = setInterval(() => { if (!document.hidden) more(); }, 60e3), tick = setInterval(second, 1000);
  const shown = () => { if (!document.hidden) { if (lock === 'refused') lock = null; trip(); more(); chargeCurve(); editor.sync(); } }; document.addEventListener('visibilitychange', shown);
  // iPhones have no full screen for web pages: there the navigation bar is hidden instead.
  const full = ck.querySelector('[data-full]');
  const showFull = () => { const l = big() ? T.exitFull : T.fullscreen; full.setAttribute('aria-pressed', String(big())); full.setAttribute('aria-label', l); full.title = l; };
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else if (frame.classList.contains('immersive')) frame.classList.remove('immersive');
    else { try { await frame.requestFullscreen(); } catch { frame.classList.add('immersive'); } }
    if (lock === 'refused') lock = null;
    showFull(); render();
  };
  document.addEventListener('fullscreenchange', showFull); showFull();

  function close() {
    if (gone) return; gone = true; hang(); removeEventListener('pagehide', hang); removeEventListener('pageshow', restored); clearInterval(poll); clearInterval(slow); clearInterval(tick); cancelAnimationFrame(raf); editor.close(); simple?.close(); board.close();
    for (const q of [low, narrow, upright]) q.removeEventListener('change', turned);
    document.removeEventListener('visibilitychange', shown); document.removeEventListener('fullscreenchange', showFull); if (lock?.release) lock.release();
  }
  return { close };
}
