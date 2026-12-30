// Everything the pages show, from what this app has recorded itself (recorder.js, sentry.js).
// Times are ms; days are days of the time zone `tz` that comes with a question (zone.js).
// The columns are explained at the tables in recorder.js. Short names mean the same everywhere in this file:
//   c  the car            r  its rate (kWh per km of range, see rate())     a, b  beginning and end of a time, b not included
//   d  a drive or trip    h  a charge                                       l     a list      p  the recorded lines of one entry
// The functions at the end of the file (`return {...}`) are the questions api.js can ask, one for each address.
import { covered } from './sentry.js';
import { energyUsed, measured } from './recorder.js';
import { metres } from './places.js';
import { simplify } from './track.js';
import { dayOf, gapDays, midnight, plusDays, wall } from './zone.js';

const MIN = 60e3, DAY = 864e5, pad = n => String(n).padStart(2, '0');
const sum = (l, f) => l.reduce((s, x) => s + (f(x) ?? 0), 0), most = (l, f) => { const v = l.map(f).filter(x => x !== null); return v.length ? Math.max(...v) : null; };
const iso = t => t === null ? null : new Date(t).toISOString();
const median = l => { const s = l.toSorted((a, b) => a - b), n = s.length >> 1; return !s.length ? null : s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
// At most about `n` evenly spaced entries, always with the last one.
const thin = (l, n) => { const step = Math.max(1, Math.ceil(l.length / n)); return l.filter((_, i) => i % step === 0 || i === l.length - 1); };
// Where the entries for which `test` holds begin, in a list that has them all at its end.
const startOf = (l, test) => { let lo = 0, hi = l.length; while (lo < hi) { const m = (lo + hi) >> 1; if (test(l[m])) hi = m; else lo = m + 1; } return lo; };
// The statistics count everything, but send at most this many routes (the newest) and places (the largest): all tracks of
// many years do not fit into the memory of the container, and a map with more of them cannot be read.
export const MOST = { routes: 1000, places: 500 };
const DRIVE = 'id, a, b, km, km_a, km_b, speed_max, outside, level_a, level_b, coalesce(rated_a, ideal_a) AS range_a, coalesce(rated_b, ideal_b) AS range_b, place_a, place_b, lat_a, lon_a, lat_b, lon_b, kwh, kwh_km, partial';
const CHARGE = 'id, a, b, kwh, used, peak, dc, supercharger, cost, lat, lon, place, level_a, level_b, coalesce(rated_a, ideal_a) AS range_a, coalesce(rated_b, ideal_b) AS range_b, partial, standard';
const SUPERCHARGER = /supercharger|特斯拉.*(超充|超级充)/i;

// `options` gives the usable capacity of the new battery, if it was entered, and `pause`, the minutes a stop may last
// without ending a trip (0: every stop ends it); `chosen` the car the source is connected to.
export default function queries(rec, sentry, places, options, chosen = () => null, clock = Date.now) {
  const { all, one } = rec;
  // The app shows one car: the one the source is connected to, otherwise the first one on record.
  const car = () => { const id = chosen(); return id === null ? one('SELECT * FROM cars ORDER BY id LIMIT 1') : one('SELECT * FROM cars WHERE id = ?', id); }, carId = () => car()?.id ?? null;
  const badge = c => c.badge || null, title = c => [c.model && 'Model ' + c.model, badge(c)].filter(Boolean).join(' ') || null;
  const carLook = () => { const c = car(); return c && { model: c.model, exterior_color: c.colour, wheel_type: c.wheels }; };

  // kWh per km of range: a fixed property of the car. Every longer charge gives a value; two are needed.
  // Until then it is estimated from the capacity entered and the range of a full battery, or from what was charged so far.
  function rate(c) {
    const l = all(`SELECT ${CHARGE} FROM charges WHERE car = ? AND b IS NOT NULL AND partial = 0 AND kwh > 0`, c.id).map(x => ({ kwh: x.kwh, km: x.range_b - x.range_a, end: x.level_b })).filter(x => x.km > 0);
    const good = l.filter(x => x.km >= 20 && x.end <= 95).map(x => x.kwh / x.km), fits = v => v > .08 && v < .4 ? v : null;
    if (good.length >= 2 && fits(median(good))) return { value: median(good), estimated: false };
    const full = median(all(`SELECT level_a AS level, coalesce(rated_a, ideal_a) AS km FROM drives WHERE car = ?1 AND level_a >= 50 UNION ALL SELECT level_a, coalesce(rated_a, ideal_a) FROM charges WHERE car = ?1 AND level_a >= 50
      UNION ALL SELECT level_b, coalesce(rated_b, ideal_b) FROM charges WHERE car = ?1 AND level_b >= 50`, c.id).filter(x => x.km > 0).map(x => x.km / x.level * 100)), { capacity } = options(), km = sum(l, x => x.km);
    return { value: fits(capacity && full ? capacity / full : km >= 20 ? sum(l, x => x.kwh) / km : null), estimated: true };
  }

  /* trips: drives with only a short stop between them, shown as one */
  // The recorder ends a drive whenever the car leaves D, R and N, also for picking somebody up. Its lines stay as they are;
  // they are put together here, so another choice of `pause` also counts for the past. A charge in between always
  // separates, and so does an incomplete drive, because nobody knows what happened during it.
  function joined(c, x, y) {
    const pause = (options().pause ?? 0) * MIN;
    return pause > 0 && !x.partial && !y.partial && x.b !== null && y.a - x.b <= pause && !one('SELECT 1 FROM charges WHERE car = ? AND a >= ? AND a < ? LIMIT 1', c.id, x.a, y.a);
  }
  // A trip looks like a drive with the number of its first part; `parts` are the drives it is made of.
  // While its last part goes on, the values only known at the end are empty, as for a single drive.
  function tripOf(parts) {
    if (parts.length === 1) return { ...parts[0], parts };
    const d = parts[0], e = parts.at(-1), open = e.b === null, warm = parts.filter(x => x.outside !== null && x.km > 0), warmKm = sum(warm, x => x.km), known = parts.filter(x => x.kwh !== null);
    return { ...d, b: e.b, km: open ? null : sum(parts, x => x.km), km_b: e.km_b, speed_max: most(parts, x => x.speed_max), outside: warmKm ? sum(warm, x => x.outside * x.km) / warmKm : null, level_b: e.level_b, range_b: e.range_b,
      place_b: e.place_b, lat_b: e.lat_b, lon_b: e.lon_b, kwh: known.length ? sum(known, x => x.kwh) : null, kwh_km: sum(known, x => x.kwh_km), parts };
  }
  // All trips that have a drive beginning from a to b, whole, also where they reach beyond these times; oldest first.
  function tripsAround(c, a, b) {
    const l = all(`SELECT ${DRIVE} FROM drives WHERE car = ? AND a >= ? AND a < ? ORDER BY a, id`, c.id, a, b); if (!l.length) return [];
    for (let x; (x = one(`SELECT ${DRIVE} FROM drives WHERE car = ?1 AND (a < ?2 OR a = ?2 AND id < ?3) ORDER BY a DESC, id DESC LIMIT 1`, c.id, l[0].a, l[0].id)) && joined(c, x, l[0]);) l.unshift(x);
    for (let x; (x = one(`SELECT ${DRIVE} FROM drives WHERE car = ?1 AND (a > ?2 OR a = ?2 AND id > ?3) ORDER BY a, id LIMIT 1`, c.id, l.at(-1).a, l.at(-1).id)) && joined(c, l.at(-1), x);) l.push(x);
    const found = []; for (const x of l) if (found.length && joined(c, found.at(-1).at(-1), x)) found.at(-1).push(x); else found.push([x]);
    return found.map(tripOf);
  }
  // The trip a drive belongs to, whichever of its parts is asked for: older links may name a later one.
  function tripWith(c, id) {
    const x = one('SELECT a FROM drives WHERE car = ? AND id = ?', c.id, id);
    return x ? tripsAround(c, x.a, x.a + 1).find(d => d.parts.some(p => p.id === id)) : null;
  }
  const newestTrip = c => { const x = one('SELECT id FROM drives WHERE car = ? ORDER BY a DESC, id DESC LIMIT 1', c.id); return x && tripWith(c, x.id); };

  /* drives */
  // Energy of a drive: from the range used once the car's rate is known, until then from the measured power.
  const lost = d => d.range_a !== null && d.range_b !== null ? d.range_a - d.range_b : null;
  const useOf = (d, r) => r.estimated ? { kwh: d.kwh, km: d.kwh === null ? 0 : d.kwh_km } : lost(d) >= .1 && d.km !== null ? { kwh: lost(d) * r.value, km: d.km } : { kwh: null, km: 0 };
  // Of a trip the sum of its parts, so what the car needs while it stands is not counted as driving.
  function use(d, r) {
    const l = (d.parts ?? [d]).map(x => useOf(x, r)), known = l.filter(x => x.kwh !== null);
    return { kwh: known.length ? sum(known, x => x.kwh) : null, km: sum(known, x => x.km) };
  }
  const minutes = x => x.partial || x.b === null ? null : Math.round((x.b - x.a) / MIN);
  // The time at the wheel, without the stops of a trip.
  const driven = d => d.partial || d.b === null ? null : Math.round(sum(d.parts, x => x.b - x.a) / MIN);
  // The short stops of a trip, with the energy lost in the meantime.
  const stopsOf = (d, r) => d.parts.slice(1).map((y, i) => {
    const x = d.parts[i], km = x.range_b !== null && y.range_a !== null ? Math.max(0, x.range_b - y.range_a) : null;
    return { start_date: iso(x.b), end_date: iso(y.a), min: Math.max(0, y.a - x.b) / MIN, lat: x.lat_b, lon: x.lon_b, place: places.name(x.lat_b, x.lon_b, x.place_b), kwh: km !== null && r.value ? km * r.value : null };
  });
  const driveOut = (d, r) => ({ id: d.id, start_date: iso(d.a), end_date: iso(d.b), distance: d.km, duration_min: driven(d), speed_max: d.speed_max, outside_temp_avg: d.outside,
    from_place: places.name(d.lat_a, d.lon_a, d.place_a), to_place: places.name(d.lat_b, d.lon_b, d.place_b), from_lat: d.lat_a, from_lon: d.lon_a, to_lat: d.lat_b, to_lon: d.lon_b, start_level: d.level_a, end_level: d.level_b, kwh: use(d, r).kwh, partial: !!d.partial, stops: stopsOf(d, r) });
  // A trip belongs to the time in which it began.
  const finished = (c, a, b) => tripsAround(c, a, b).filter(d => d.b !== null && d.a >= a);
  const points = id => all('SELECT * FROM points WHERE drive = ? ORDER BY at', id), pointsOf = d => d.parts.flatMap(x => points(x.id));
  function driveSum(l, r) {
    const u = l.map(d => use(d, r)), kwh = u.some(x => x.kwh !== null) ? sum(u, x => x.kwh) : null, km = sum(u, x => x.km), warm = l.filter(d => d.outside !== null && d.km), warmKm = sum(warm, d => d.km);
    return { n: l.length, km: sum(l, d => d.km), min: sum(l, driven), max_speed: most(l, d => d.speed_max), longest: most(l, d => d.km), outside: warmKm > 0 ? sum(warm, d => d.outside * d.km) / warmKm : null,
      used: kwh, whkm: km > 0 && kwh !== null ? kwh / km * 1000 : null, measured: r.estimated };
  }

  /* charges */
  const costOf = c => c.b === null ? places.estimate(c) : { cost: c.cost, standard: !!c.standard }; // during a charge an estimate
  // What kind of charger it was. Records from before the car was asked for it, and those it did not name, go by the name of the place.
  const charger = c => { const dc = !!c.dc; return { dc, supercharger: dc && (c.supercharger === null ? SUPERCHARGER.test(places.name(c.lat, c.lon, c.place) ?? '') : !!c.supercharger) }; };
  // The range a charge added. Null if one of its ends is not known.
  const gained = c => c.range_a === null || c.range_b === null ? null : Math.max(0, c.range_b - c.range_a);
  const chargeOut = c => ({ id: c.id, start_date: iso(c.a), end_date: iso(c.b), kwh: c.kwh, km: gained(c), ...costOf(c), start_level: c.level_a, end_level: c.level_b, duration_min: minutes(c), lat: c.lat, lon: c.lon, place: places.name(c.lat, c.lon, c.place), peak_kw: c.peak, ...charger(c), partial: !!c.partial });
  const lastOf = id => one('SELECT * FROM charge_points WHERE charge = ? ORDER BY at DESC LIMIT 1', id);
  // A charge that is still going on gets its values from the lines written so far.
  function filled(c) {
    if (!c || c.b !== null) return c;
    const p = all('SELECT * FROM charge_points WHERE charge = ? ORDER BY at', c.id), a = p[0], b = p.at(-1); if (!a) return c;
    return { ...c, kwh: a.kwh !== null && b.kwh !== null ? Math.max(0, b.kwh >= a.kwh ? b.kwh - a.kwh : b.kwh) : null, used: energyUsed(p), peak: most(p, x => x.kw), dc: +!p.some(x => x.phases > 0), level_a: a.level, level_b: b.level, range_a: a.rated ?? a.ideal, range_b: b.rated ?? b.ideal };
  }
  const chargesIn = (c, a, b) => all(`SELECT ${CHARGE} FROM charges WHERE car = ? AND a >= ? AND a < ? ORDER BY a, id`, c.id, a, b).map(filled);
  function chargeSum(l) {
    const paid = l.filter(x => x.cost !== null), counted = l.filter(x => x.used > 0 && x.kwh !== null), used = sum(counted, x => x.used), kwh = sum(paid, x => x.kwh), ranges = l.map(gained).filter(x => x !== null);
    return { n: l.length, kwh: sum(l, x => x.kwh), km: ranges.length || !l.length ? sum(ranges, x => x) : null, cost: paid.length ? sum(paid, x => x.cost) : null, min: sum(l, minutes), price: kwh > 0 ? sum(paid, x => x.cost) / kwh : null, peak: most(l, x => x.peak), dc: sum(l.filter(x => x.dc), x => x.kwh), efficiency: used > 0 ? sum(counted, x => x.kwh) / used * 100 : null };
  }

  /* places: what happened at the same spot, put together */
  // The places of these charges, the one with the most energy first, each with its sums and its newest charges.
  const byPlace = l => spotsOf(l.toReversed(), x => places.name(x.lat, x.lon, x.place)).map(({ spot, items }) => ({ spot, items, sums: { ...chargeSum(items.map(x => x.b === null ? { ...x, ...costOf(x) } : x)), paid: items.filter(x => costOf(x).cost !== null).length } })).sort((a, b) => b.sums.kwh - a.sums.kwh);
  function chargeSpots(l) {
    return byPlace(l).map(({ spot, items, sums }) => ({ ...spot, ...sums,
      last: items.slice(0, 5).map(chargeOut).map(({ id, start_date, kwh, cost, dc }) => ({ id, start_date, kwh, cost, dc })) }));
  }
  // Puts together what happened at the same place. The newest entry comes first and gives the position.
  // Places are looked for only in the strips of latitude (445 m) around the entry; comparing with all of them is slow for long records.
  // Entries with the same name may lie further apart than others: `named` metres.
  function spotsOf(l, name, named = 400) {
    const found = [], strips = new Map(), strip = at => at && Math.floor(at[0] / .004);
    for (const x of l) {
      const place = name(x), at = x.lat === null || x.lon === null ? null : [x.lat, x.lon];
      const k = strip(at), fits = ({ at: a, spot }) => at ? metres(...a, ...at) <= (spot.place !== null && spot.place === place ? named : 120) : spot.place === place;
      // The place found first counts, as if all had been compared in their order.
      let s = (at ? [k - 1, k, k + 1] : [k]).map(k => strips.get(k)?.find(fits)).filter(Boolean).sort((a, b) => a.no - b.no)[0];
      if (!s) { found.push(s = { no: found.length, at, spot: { place, lat: at?.[0] ?? null, lon: at?.[1] ?? null }, items: [] }); if (strips.has(k)) strips.get(k).push(s); else strips.set(k, [s]); }
      s.spot.place ??= place; s.items.push(x);
    }
    return found;
  }
  /* periods and parts of lists */
  // The days a choice of period stands for. `from` and `to` are days and both included; `a` and `b` are the same as times,
  // where b is the midnight after the last day. `days` is the length of the current month, for the bars of the statistics.
  function dates(c, { period, from, to, tz }) {
    const { y, m, weekday, day: today } = wall(clock(), tz);
    const start = { day: () => today, '7d': () => plusDays(today, -6), week: () => plusDays(today, -((weekday + 6) % 7)), month: () => `${y}-${pad(m)}-01`, year: () => `${y}-01-01`,
      all: () => { const t = one('SELECT min(a) AS a FROM (SELECT min(a) AS a FROM drives WHERE car = ?1 UNION ALL SELECT min(a) FROM charges WHERE car = ?1)', c.id).a; return t === null ? today : dayOf(t, tz); } };
    const first = from ?? start[period](), last = to ?? today;
    return { from: first, to: last, today, days: new Date(Date.UTC(y, m, 0)).getUTCDate(), a: midnight(first, tz), b: midnight(plusDays(last, 1), tz) };
  }
  // One part of a list: a page by its number, the page that contains the entry `at`, or what follows the entry `before`.
  function part(l, { before, at, page = 1, size = 20 }) {
    const pages = Math.max(1, Math.ceil(l.length / size)), place = id => l.findIndex(x => x.id === id || x.parts?.some(p => p.id === id)), where = { pages, total: l.length };
    if (before) { const i = place(before), rest = i < 0 ? [] : l.slice(i + 1); return { list: rest.slice(0, size), where: { ...where, more: rest.length > size } }; }
    const n = Math.min(pages, at !== undefined ? Math.floor(Math.max(0, place(at)) / size) + 1 : page);
    return { list: l.slice((n - 1) * size, n * size), where: { ...where, page: n, more: n < pages } };
  }

  /* the pages: lists with their sums, and single entries */
  function drives({ before, at, page, size, ...choice }) {
    const c = car(); if (!c) return { car: null };
    const { from, to, today, a, b } = dates(c, choice), r = rate(c), l = finished(c, a, b), { list, where } = part(l.toReversed(), { before, at, page, size });
    // A day can straddle two pages. Only aggregate the dates represented on this page.
    const daily = new Map(), day = d => dayOf(d.a, choice.tz);
    for (const d of list) daily.set(day(d), { dayCount: 0, dayKm: 0 });
    if (list.length) {
      const first = midnight(day(list.at(-1)), choice.tz), end = midnight(plusDays(day(list[0]), 1), choice.tz);
      for (let i = startOf(l, d => d.a >= first); i < l.length && l[i].a < end; i++) {
        const t = daily.get(day(l[i])); t.dayCount++; t.dayKm += l[i].km ?? 0;
      }
    }
    return { from, to, today, sum: before ? null : driveSum(l, r), items: list.map(d => ({ ...driveOut(d, r), ...daily.get(day(d)) })), ...where };
  }
  function drive(id) {
    const c = car(), d = c && tripWith(c, id); if (!d) return null;
    const p = pointsOf(d), r = rate(c), km = most(p, x => x.km) - (p.find(x => x.km !== null)?.km ?? 0);
    // `best`: consumption at which a kilometre costs exactly one kilometre of range, so 100 % efficiency.
    // The odometer at both ends; during a drive what is known so far.
    const odometer = [d.km_a ?? p.find(x => x.km !== null)?.km ?? null, d.km_b ?? p.findLast(x => x.km !== null)?.km ?? null];
    return { ...driveOut(d, r), odometer, from: p[0]?.at ?? null, to: p.at(-1)?.at ?? null, best: r.value && { use: r.value * 1000, estimated: r.estimated }, use: km > 0 ? useCurve(p, km).points.map(([, use, at]) => ({ at, use })) : [],
      points: thin(p, 400).map(x => ({ at: x.at, lat: x.lat, lon: x.lon, speed: x.speed, elevation: x.elevation, inside: x.inside, outside: x.outside })) };
  }
  // Every recorded position of a drive, for a file.
  function track(id, tz) {
    const c = car(), d = c && tripWith(c, id), p = d ? pointsOf(d).filter(x => x.lat !== null && x.lon !== null) : []; if (p.length < 2) return null;
    const { from_place: from, to_place: to } = driveOut(d, rate(c)), { day, h, min } = wall(d.a, tz), clock = pad(h) + pad(min);
    return { name: [day, from && to ? `${from} → ${to}` : from ?? to].filter(Boolean).join(' '), file: `nikolane-${day}-${clock}`, from, to, points: p };
  }
  // The finished drives of a period with their routes, oldest first. Of too many only the newest; `total` tells how many there are.
  function routes(choice) {
    const c = car(); if (!c) return { items: [] };
    const { from, to, a, b } = dates(c, choice), r = rate(c), every = finished(c, a, b), l = every.slice(-MOST.routes), saved = new Map(all('SELECT id, track FROM drives WHERE car = ? AND a >= ? AND a <= ?', c.id, l[0]?.a ?? b, l.at(-1)?.b ?? b).map(x => [x.id, x.track]));
    let own = l.map(d => d.parts.flatMap(x => JSON.parse(saved.get(x.id) ?? '[]')));
    // Very long periods get coarser lines, so that a phone can still draw them.
    for (let m = 20; m <= 640 && own.reduce((n, t) => n + t.length, 0) > 20000; m *= 2) own = own.map(t => simplify(t, m));
    return { from, to, total: every.length, items: l.map((d, i) => ({ ...driveOut(d, r), track: own[i] })) };
  }
  // Like the stays, with the number of their place on the map. The map gets the places of the whole period, the one with the most energy first.
  function charges({ before, at, page, size, place, missing, ...choice }) {
    const c = car(); if (!c) return { car: null };
    const { from, to, today, a, b } = dates(c, choice), l = chargesIn(c, a, b), done = l.filter(x => x.b !== null);
    const spots = byPlace(l.filter(x => x.lat !== null && x.lon !== null)), shown = spots.slice(0, MOST.places), no = new Map(shown.flatMap((s, i) => s.items.map(x => [x.id, i + 1])));
    const filtered = (missing ? done.filter(x => x.cost === null) : l).filter(x => !place || no.get(x.id) === place);
    const { list, where } = part(filtered.reverse(), { before, at, page, size });
    const items = list.map(x => ({ ...chargeOut(x), no: no.get(x.id) ?? null }));
    if (before) return { from, to, today, sum: null, items, ...where };
    return { from, to, today, sum: chargeSum(l), completed: { ...chargeSum(done), paid: done.filter(x => x.cost !== null).length }, items, ...where, placesTotal: spots.length, places: shown.map(({ spot, items: x, sums }, i) => ({ no: i + 1, at: [spot.lat, spot.lon], place: spot.place, last: x[0].id, ...sums })) };
  }
  function charge(id) {
    const c = car(), x = c && filled(one(`SELECT ${CHARGE} FROM charges WHERE car = ? AND id = ?`, c.id, id)); if (!x) return null;
    const p = all('SELECT at, kw, level, inside, outside FROM charge_points WHERE charge = ? ORDER BY at', id);
    return { ...chargeOut(x), from: p[0]?.at ?? null, to: p.at(-1)?.at ?? null, points: thin(p, 300) };
  }

  /* the newest values */
  const newest = c => one(`SELECT * FROM (SELECT * FROM (SELECT at, level, usable, coalesce(rated, ideal) AS range, km, outside, lat, lon FROM readings WHERE car = ?1 AND level IS NOT NULL ORDER BY at DESC LIMIT 1)
    UNION ALL SELECT * FROM (SELECT at, level, NULL, coalesce(rated, ideal), km, outside, lat, lon FROM points WHERE drive = (SELECT id FROM drives WHERE car = ?1 ORDER BY a DESC, id DESC LIMIT 1) ORDER BY at DESC LIMIT 1)
    UNION ALL SELECT * FROM (SELECT p.at, p.level, p.usable, coalesce(p.rated, p.ideal), c.km, p.outside, c.lat, c.lon FROM charge_points p JOIN charges c ON c.id = p.charge WHERE p.charge = (SELECT id FROM charges WHERE car = ?1 ORDER BY a DESC, id DESC LIMIT 1) ORDER BY p.at DESC LIMIT 1)) ORDER BY at DESC LIMIT 1`, c.id);
  // Nothing written down yet, as after a new installation while the car sleeps: the values the source has sent since the start. Their time is not known.
  function current(c) {
    const n = newest(c); if (n) return n;
    const v = rec.values(c.id), or = k => v[k] ?? null;
    return or('battery_level') === null ? null : { at: null, level: v.battery_level, usable: or('usable_battery_level'), range: or('rated_battery_range_km') ?? or('ideal_battery_range_km'), km: or('odometer'), outside: or('outside_temp'), lat: v.location?.lat ?? null, lon: v.location?.lon ?? null };
  }
  // Temperatures and tyres: the live value, or the last one written down. A source does not send all of them every time.
  const kept = (c, live, k) => rec.values(c.id)[live] ?? one(`SELECT ${k} AS v FROM readings WHERE car = ? AND ${k} IS NOT NULL ORDER BY at DESC LIMIT 1`, c.id)?.v ?? null;
  const cabin = c => ({ inside: kept(c, 'inside_temp', 'inside'), ...Object.fromEntries(['fl', 'fr', 'rl', 'rr'].map(k => [k, kept(c, 'tpms_pressure_' + k, k)])) });
  const lastCharge = c => filled(one(`SELECT ${CHARGE} FROM charges WHERE car = ? ORDER BY a DESC, id DESC LIMIT 1`, c.id));
  const endOf = id => one('SELECT * FROM points WHERE drive = ? ORDER BY at DESC LIMIT 1', id);
  // Two lines per version may exist; when the first one was installed is not known.
  function software(c) { const l = all('SELECT * FROM versions WHERE car = ? ORDER BY at DESC LIMIT 2', c.id); return l[0] ? { version: l[0].version, since: l[1] ? l[0].at : null } : null; }

  function status() {
    const c = car(); if (!c) return { car: null };
    const now = clock(), n = current(c), k = cabin(c), st = one('SELECT state FROM states WHERE car = ? ORDER BY a DESC, id DESC LIMIT 1', c.id)?.state ?? null, d = newestTrip(c), h = lastCharge(c);
    const out = { car: { name: c.name, model: c.model, badge: badge(c) }, state: 'parked', connection: st === 'driving' || st === 'charging' ? 'online' : st, updated: iso(n?.at ?? null), level: n?.level ?? null, rangeKm: n?.range ?? null, lat: n?.lat ?? null, lon: n?.lon ?? null,
      inside: k.inside, outside: n?.outside ?? kept(c, 'outside_temp', 'outside'), odometer: n?.km ?? null, version: software(c)?.version ?? null, tyres: [k.fl, k.fr, k.rl, k.rr], place: null, since: null, charge: null, drive: null, lastDrive: null };
    if (d && d.b === null) {
      const leg = d.parts.at(-1), p = endOf(leg.id), first = one('SELECT km FROM points WHERE drive = ? AND km IS NOT NULL ORDER BY at LIMIT 1', leg.id), before = sum(d.parts.slice(0, -1), x => x.km);
      if (p && now - p.at < 10 * MIN) return { ...out, state: 'driving', since: iso(d.a), drive: { id: d.id, speed: p.speed, kw: p.power, km: p.km !== null && first ? before + p.km - first.km : null } };
    }
    if (h && h.b === null) {
      const p = lastOf(h.id);
      if (p && now - p.at < 15 * MIN) return { ...out, state: 'charging', place: places.name(h.lat, h.lon, h.place), since: iso(h.a), charge: { id: h.id, kw: p.kw, kwh: h.kwh, km: gained(h), cost: places.estimate(h).cost } };
    }
    const done = d && d.b !== null ? driveOut(d, rate(c)) : null;
    return { ...out, lastDrive: done, since: done?.end_date ?? null, place: n ? places.name(n.lat, n.lon, (h && (!done || h.a > d.b) ? h.place : d?.place_b)) : done?.to_place ?? null };
  }

  // Consumption along the way, one value per stretch of road: its middle in km, Wh/km, and its middle in time.
  function useCurve(p, km) {
    const step = [.5, 1, 2, 5, 10, 20].find(w => km / w <= 60) ?? 50, m = measured(p), b = new Map();
    for (const x of m) { const i = Math.floor((x.at - m[0].at) / step), s = b.get(i) ?? { kwh: 0, km: 0, from: x.from }; s.to = x.to; s.kwh += x.kwh; s.km += x.km; b.set(i, s); }
    return { step, kwh: sum(m, x => x.kwh), points: [...b].sort((x, y) => x[0] - y[0]).filter(([, x]) => x.km >= step * .4).map(([i, x]) => [Number(((i + .5) * step).toFixed(2)), Math.round(x.kwh / x.km * 1000), Math.round((x.from + x.to) / 2)]) };
  }
  // The stored part of the Cockpit: the last known values, and the current trip (or the last one). Live values are added by live.js.
  function cockpit() {
    const c = car(); if (!c) return { car: null };
    const time = clock(), n = current(c), r = rate(c), newest = one('SELECT id FROM drives WHERE car = ? AND partial = 0 ORDER BY a DESC, id DESC LIMIT 1', c.id), d = newest && tripWith(c, newest.id), age = n?.at ? time - n.at : null, parts = d ? d.parts.map(x => points(x.id)).filter(l => l.length) : [], p = parts.flat(), end = p.at(-1), driving = !!end && d.b === null && time - end.at < 10 * MIN;
    let trip = null;
    if (end) {
      const first = (k, l = p) => l.find(x => x[k] !== null)?.[k] ?? null, last = (k, l = p) => l.findLast(x => x[k] !== null)?.[k] ?? null, kmOf = l => first('km', l) === null ? null : last('km', l) - first('km', l);
      // Added up part by part, so that the stops of a trip count neither as time nor as energy.
      const each = parts.map(l => { const km = kmOf(l); return { km, kwh: km > 0 ? sum(measured(l), x => x.kwh) : null, kwh_km: km, range_a: first('rated', l) ?? first('ideal', l), range_b: last('rated', l) ?? last('ideal', l) }; });
      const km = first('km') === null ? null : sum(each, x => x.km), curve = km > 0 ? useCurve(p, km) : null, { kwh } = use({ parts: each }, r), ms = sum(parts, l => (driving && l === parts.at(-1) ? time : l.at(-1).at) - l[0].at);
      const old = finished(c, 0, Infinity).map(y => use(y, r)), withThis = driving && kwh !== null && km > 0, allKm = sum(old, y => y.km) + (withThis ? km : 0), allKwh = sum(old, y => y.kwh) + (withThis ? kwh : 0);
      trip = { id: d.id, live: driving, min: ms / MIN, km, maxSpeed: most(p, y => y.speed), levelA: first('level'), levelB: last('level'), kwh, use: kwh !== null && km >= 1 ? kwh / km * 1000 : null, useAll: allKm >= 1 ? allKwh / allKm * 1000 : null,
        curve: curve && { step: curve.step, points: curve.points.map(x => x.slice(0, 2)) }, track: thin(p.filter(y => y.lat !== null), 300).map(y => [Number(y.lat.toFixed(5)), Number(y.lon.toFixed(5)), y.elevation]) };
    }
    const now = n && { lat: n.lat, lon: n.lon, speed: driving ? end.speed : null, power: driving ? end.power : null, elevation: end?.elevation ?? null, odometer: n.km, level: n.level, range_km: n.range, outside: n.outside ?? kept(c, 'outside_temp', 'outside'), climate: rec.values(c.id).is_climate_on ?? null, ...cabin(c) };
    return { car: { name: c.name, model: c.model, rangeType: 'rated' }, driving, age, now, trip };
  }

  /* statistics */
  function stats(choice) {
    const c = car(); if (!c) return { car: null };
    const { period, tz } = choice, { from, to, today, days, a, b } = dates(c, choice), n = gapDays(from, to) + 1, [y1, m1] = from.split('-').map(Number), [y2, m2] = to.split('-').map(Number), months = (y2 - y1) * 12 + m2 - m1 + 1;
    // Fixed periods always show their full week, month or year; other ranges get bars that suit their length.
    const unit = ['week', 'month', 'year'].includes(period) ? 'fixed' : n === 1 ? 'hour' : n <= 31 ? 'day' : n <= 183 ? 'week' : months <= 25 ? 'month' : 'year';
    const [size, bar] = {
      week: [7, d => (d.weekday + 6) % 7], month: [Math.ceil(days / 7), d => Math.ceil(d.d / 7) - 1], year: [12, d => d.m - 1],
      hour: [24, d => d.h], day: [n, d => gapDays(from, d.day)], weeks: [Math.ceil(n / 7), d => Math.floor(gapDays(from, d.day) / 7)], months: [months, d => (d.y - y1) * 12 + d.m - m1], years: [y2 - y1 + 1, d => d.y - y1],
    }[unit === 'fixed' ? period : { hour: 'hour', day: 'day', week: 'weeks', month: 'months', year: 'years' }[unit]];
    const l = finished(c, a, b), r = rate(c), t = driveSum(l, r), charged = chargesIn(c, a, b), g = chargeSum(charged), stays = parkings(c, a, b), watch = watched(c, a, b, stays), parked = sumUp(stays, a, b, c, watch), bars = Array(size).fill(0), spots = chargeSpots(charged), places = staySpots(stays, a, b, c, watch);
    for (const d of l) bars[bar(wall(d.a, tz))] += d.km ?? 0;
    return { from, to, today, unit, km: t.km, drives: t.n, min: t.min, used: t.used, whkm: t.whkm, measured: t.measured, kwh: g.kwh, chargeKm: g.km, cost: g.cost, charges: g.n, chargeMin: g.min,
      // Count all sessions, including free ones. The map only includes the most frequent places.
      paid: charged.filter(x => x.cost !== null).length,
      unpriced: charged.filter(x => x.cost === null).slice(-5).reverse().map(x => ({ id: x.id, start_date: iso(x.a), kwh: x.kwh, cost: null, dc: !!x.dc })),
      spots: spots.slice(0, MOST.places), spotsTotal: spots.length, bars, days, battery: battery(c, r), parked, stays: places.slice(0, MOST.places), staysTotal: places.length };
  }
  function battery(c, r) {
    const l = one(`SELECT * FROM (SELECT * FROM (SELECT at, usable, coalesce(rated, ideal) AS km FROM readings WHERE car = ?1 AND usable > 0 AND coalesce(rated, ideal) IS NOT NULL ORDER BY at DESC LIMIT 1)
      UNION ALL SELECT * FROM (SELECT p.at, p.usable, coalesce(p.rated, p.ideal) FROM charge_points p JOIN charges h ON h.id = p.charge WHERE p.charge = (SELECT id FROM charges WHERE car = ?1 ORDER BY a DESC, id DESC LIMIT 1) AND p.usable > 0 ORDER BY p.at DESC LIMIT 1)) ORDER BY at DESC LIMIT 1`, c.id);
    if (!l?.km) return { fullKm: null, vsNew: null, kwh: null, rate: r.value };
    const fullKm = l.km / l.usable * 100, kwh = r.estimated ? null : fullKm * r.value, { capacity } = options();
    return { fullKm, vsNew: kwh && capacity ? (kwh / capacity - 1) * 100 : null, kwh, rate: r.value };
  }

  /* parking: the time between two drives, from the end of one to the start of the next */
  // Everything that reaches into the time from a to b, newest first.
  function parkings(c, a, b) {
    const now = clock(); if (a >= now) return [];
    const end = Math.min(b, now), l = tripsAround(c, 0, Infinity), first = one('SELECT at, lat, lon, level, coalesce(rated, ideal) AS range FROM readings WHERE car = ? AND level IS NOT NULL ORDER BY at LIMIT 1', c.id), found = [];
    // Before the first drive it is only known since when this app has been listening. A drive that has just begun has its values in its first line.
    const start = d => { if (!d || d.b !== null || d.parts.length > 1) return d; const p = one('SELECT level, coalesce(rated, ideal) AS range, lat, lon FROM points WHERE drive = ? ORDER BY at LIMIT 1', d.id); return { ...d, level_a: p?.level ?? null, range_a: p?.range ?? null, lat_a: p?.lat ?? null, lon_a: p?.lon ?? null }; };
    const add = (id, from, next, x) => { const n = start(next); if (from < end && (!n || n.a > a) && (n?.a ?? now) - from >= MIN) found.push({ id, a: from, b: n?.a ?? null, ...x, range_b: n?.range_a ?? null, level_b: n?.level_a ?? null }); };
    if (first && (!l[0] || first.at < l[0].a)) add(0, first.at, l[0], { range_a: first.range, level_a: first.level, lat: first.lat, lon: first.lon, fence: l[0]?.place_a ?? null });
    l.forEach((d, i) => { if (d.b !== null) add(d.parts.at(-1).id, d.b, l[i + 1], { range_a: d.range_b, level_a: d.level_b, lat: d.lat_b, lon: d.lon_b, fence: d.place_b }); });
    if (!found.length) return [];
    const from = found[0].a, plugged = chargesIn(c, from, now + 1), naps = all("SELECT a, b FROM states WHERE car = ? AND state = 'asleep' AND (b IS NULL OR b > ?) ORDER BY a", c.id, from).map(x => [x.a, x.b ?? now]), watch = sentry.between(c.id, from, now), loads = plugged.map(x => [x.a, x.b ?? now]), r = rate(c), latest = newest(c);
    return found.reverse().map(p => {
      const s = p.a, e = p.b ?? now, here = plugged.slice(startOf(plugged, x => x.a >= s), startOf(plugged, x => x.a >= e)), open = p.b === null, last = open && latest?.at >= s ? latest : null;
      // What was lost outside of charging: from the start to the first charge, between charges, and after the last one.
      const loss = (k, to) => { let t = 0, at = p[k + '_a']; for (const x of here) { if (at === null || x[k + '_a'] === null) return null; t += at - x[k + '_a']; if (x.b === null) return t; at = x[k + '_b']; } return at === null || to === null ? null : t + at - to; };
      const km = loss('range', open ? last?.range ?? null : p.range_b), level = loss('level', open ? last?.level ?? null : p.level_b), lost = v => v === null ? null : Math.max(0, v); // a warmer battery can show a little more
      return { id: p.id, from: s, to: p.b, min: (e - s) / MIN, lat: p.lat, lon: p.lon, place: places.name(p.lat, p.lon, p.fence), levelA: p.level_a, levelB: open ? last?.level ?? null : p.level_b, km: lost(km), level: lost(level), kwh: km !== null && r.value ? lost(km) * r.value : null, estimated: r.estimated,
        charges: here.map(x => ({ id: x.id, kwh: x.kwh, from: x.a, to: x.b, ...charger(x) })), chargeMin: covered(loads, s, e) / MIN, asleep: covered(naps, s, e) / MIN, sentry: covered(watch.on, s, e) / MIN, known: covered(watch.known, s, e) / MIN, watch: watch.on.slice(startOf(watch.on, x => x[1] > s), startOf(watch.on, x => x[0] >= e)).slice(0, 50).map(x => [Math.max(x[0], s), Math.min(x[1], e)]) };
    });
  }
  // Totals count only the part inside the range. For a stay that reaches beyond it, losses are shared out by time.
  const watched = (c, a, b, items) => items.length ? sentry.between(c.id, a, b) : null;
  function sumUp(items, a, b, c, watch = watched(c, a, b, items), recorded = sentry.first(c.id)) {
    const now = clock(), t = { n: items.length, min: 0, km: null, kwh: null, level: null, estimated: false, asleep: 0, sentry: 0, known: 0, lossMin: 0 };
    for (const p of items) {
      const s = Math.max(p.from, a), e = Math.min(p.to ?? now, b), min = Math.max(0, e - s) / MIN, part = p.min > 0 ? min / p.min : 0;
      p.inside = { min, part, sentry: covered(watch.on, s, e) / MIN, known: covered(watch.known, s, e) / MIN };
      if (p.level !== null) t.level = (t.level ?? 0) + p.level * part;
      t.estimated ||= p.kwh !== null && p.estimated;
      t.min += min; t.asleep += p.asleep * part; t.sentry += p.inside.sentry; t.known += p.inside.known;
      if (p.km !== null) { t.km = (t.km ?? 0) + p.km * part; if (p.kwh !== null) t.kwh = (t.kwh ?? 0) + p.kwh * part; t.lossMin += Math.max(0, p.min - p.chargeMin) * part; }
    }
    return { ...t, recorded };
  }
  // The places of these stays, the one with the longest time first, each with its sums and its newest stays.
  function staySpots(l, a, b, c, watch) {
    const recorded = sentry.first(c.id); // asked once: it reads the whole table
    return spotsOf(l, x => x.place).map(({ spot, items }) => ({ ...spot, ...sumUp(items, a, b, c, watch, recorded), last: items.slice(0, 5).map(x => ({ id: x.id, from: x.from, to: x.to, min: x.min })) })).sort((x, y) => y.min - x.min);
  }
  // The temperatures of one stay; `id` is the drive before it, 0 the time before the first drive.
  function stay(id) {
    const c = car(), d = c && id ? one('SELECT id, a, b FROM drives WHERE car = ? AND id = ? AND b IS NOT NULL', c.id, id) : null; if (!c || id && !d) return null;
    const from = d ? d.b : one('SELECT min(at) AS at FROM readings WHERE car = ? AND level IS NOT NULL', c.id).at; if (from === null) return null;
    const next = d ? one('SELECT id, a FROM drives WHERE car = ?1 AND (a > ?2 OR a = ?2 AND id > ?3) ORDER BY a, id LIMIT 1', c.id, d.a, d.id) : one('SELECT id, a FROM drives WHERE car = ? ORDER BY a, id LIMIT 1', c.id), to = next?.a ?? clock();
    // The drives on both sides know the temperatures at the ends.
    const p = all(`SELECT * FROM (SELECT at, inside, outside FROM readings WHERE car = ?1 AND at BETWEEN ?2 AND ?3
      UNION ALL SELECT p.at, p.inside, p.outside FROM charges h JOIN charge_points p ON p.charge = h.id WHERE h.car = ?1 AND h.a BETWEEN ?2 AND ?3 AND p.at <= ?3
      UNION ALL SELECT * FROM (SELECT at, inside, outside FROM points WHERE drive = ?4 AND at BETWEEN ?2 AND ?3 ORDER BY at DESC LIMIT 1)
      UNION ALL SELECT * FROM (SELECT ?3 AS at, inside, outside FROM points WHERE drive = ?5 AND at BETWEEN ?3 AND ?3 + 60000 ORDER BY points.at LIMIT 1)) WHERE inside IS NOT NULL OR outside IS NOT NULL ORDER BY at`, c.id, from, to, d?.id ?? 0, next?.id ?? 0);
    return { id, from, to: next?.a ?? null, end: to, points: thin(p, 400) };
  }
  // The stays come in parts like the drives, with the number of their place on the map. The map needs all places, so
  // they are worked out here for the whole period, the one with the longest time first; at most MOST.places are sent.
  function parking({ before, at, page, size, place, ...choice }) {
    const c = car(); if (!c) return { car: null };
    const { from, to, today, a, b } = dates(c, choice), every = parkings(c, a, b), short = v => v === null ? null : Math.round(v * 100) / 100;
    const spots = spotsOf(every.filter(p => p.lat !== null && p.lon !== null), p => p.place, 120).sort((x, y) => sum(y.items, p => p.min) - sum(x.items, p => p.min)), shown = spots.slice(0, MOST.places), no = new Map(shown.flatMap((s, i) => s.items.map(p => [p, i + 1])));
    const { list, where } = part(place ? every.filter(p => no.get(p) === place) : every, { before, at, page, size });
    const items = list.map(p => ({ ...p, no: no.get(p) ?? null, ...Object.fromEntries(['min', 'km', 'kwh', 'chargeMin', 'asleep', 'sentry', 'known'].map(k => [k, short(p[k])])) }));
    if (before) return { from, to, today, sum: null, items, ...where };
    const watch = watched(c, a, b, every), recorded = sentry.first(c.id);
    return { from, to, today, sum: sumUp(every, a, b, c, watch, recorded), items, ...where, placesTotal: spots.length, places: shown.map(({ spot, items: l }, i) => ({ no: i + 1, at: [spot.lat, spot.lon], place: spot.place, last: l[0].id, ...sumUp(l, a, b, c, watch, recorded) })) };
  }

  // What the Cockpit's other widgets show; changes slowly, so it is asked for once a minute.
  function extras(tz) {
    const c = car(); if (!c) return {};
    const now = clock(), w = dates(c, { period: '7d', tz }), r = rate(c), week = finished(c, w.a, w.b), zero = midnight(w.to, tz), ago = now - DAY, d = newestTrip(c), h = lastCharge(c), health = battery(c, r), soft = software(c), watch = sentry.between(c.id, zero, now), km = Array(7).fill(0);
    for (const x of week) km[gapDays(w.from, dayOf(x.a, tz))] += x.km ?? 0;
    const total = sum(all('SELECT kwh FROM charges WHERE car = ?', c.id), x => x.kwh), cut = (kind, l) => l.map(x => [kind ?? x.state, Math.max(x.a, ago), x.b ?? now]);
    return {
      now, model: title(c), today: driveSum(week.filter(x => x.a >= zero), r), week: { ...driveSum(week, r), bars: km, first: w.from }, health: { ...health, cycles: health.kwh && total ? total / health.kwh : null }, charge: h && chargeOut(h),
      parking: parkings(c, (d ? Math.min(d.a, now) : now) - MIN, now)[0] ?? null,
      day: [...cut(null, all('SELECT state, a, b FROM states WHERE car = ? AND (b IS NULL OR b > ?) ORDER BY a', c.id, ago).map(x => ({ ...x, state: x.state === 'driving' || x.state === 'charging' ? 'online' : x.state }))),
        ...['drives', 'charges'].flatMap(t => cut(t === 'drives' ? 'driving' : 'charging', all(`SELECT a, b FROM ${t} WHERE car = ? AND partial = 0 AND (b IS NULL OR b > ?) ORDER BY a`, c.id, ago)))],
      software: soft, sentry: { since: sentry.since(c.id), today: covered(watch.on, zero, now) / MIN, known: covered(watch.known, zero, now) / MIN },
    };
  }

  // For the setup page: is there a car, and are the two values entered that some figures need?
  function setup() { const c = car(); return { car: c && (c.name || title(c) || 'Tesla'), capacity: !!options().capacity, price: (options().price ?? null) !== null || !!one('SELECT 1 FROM places WHERE price IS NOT NULL') }; }

  return { setup, carLook, status, cockpit, extras, parking, stay, carId, drives, drive, track, charges, charge, stats, routes };
}
