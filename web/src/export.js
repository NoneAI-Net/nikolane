// The Excel files of the pages with a period: an overview with the figures of the page, then everything on record in the
// period. Language, units, currency and time zone are those of the pages; numbers stay numbers, times stay times.
import U from './units.js';
import { serial, serialDay } from './xlsx.js';

const has = v => v !== null && v !== undefined && Number.isFinite(v);
const share = v => has(v) ? v / 100 : null, hours = min => has(min) ? min / 60 : null;
// A percentage is a part of 1, as Excel counts it. Lengths of time are plain minutes or hours: some programs, such as the
// preview of macOS, show Excel's own format for them without the full days.
const col = (title, type = 'text', width) => ({ title, type, width });
const place = T => col(T, 'text', 32), temp = () => U.tempD ? 'n1' : 'int';

// Everything after the first part `l` of a list. `get` asks the server. The end of the part before says where to go on,
// so nothing is left out or comes twice when a drive or charge is added meanwhile.
export async function whole(get, tab, query) {
  const size = 50, l = await get(`${tab}?${query}&size=${size}`), items = [...l.items ?? []];
  for (let more = l.more; more;) {
    const n = await get(`${tab}?from=${l.from}&to=${l.to}&size=${size}&before=${items.at(-1).id}`);
    items.push(...n.items); more = n.more && n.items.length > 0;
  }
  return { ...l, items };
}

const unit = (name, u) => `${name} (${u})`;
export function driveSheet(items, { T, tz }) {
  const X = T.xl, t = s => s ? serial(s, tz) : null;
  return { name: T.drives, filter: true,
    columns: [col(X.start, 'time'), col(X.end, 'time'), place(X.fromPlace), place(X.toPlace), col(unit(T.distance, U.distU), 'n1'), col(unit(T.duration, T.min), 'int'), col(unit(T.used, 'kWh'), 'n2'), col(unit(T.avgUse, U.useU), 'int'),
      col(unit(T.avgSpeed, U.speedU), 'int'), col(unit(T.ck.maxSpeed, U.speedU), 'int'), col(X.startLevel, 'pct'), col(X.endLevel, 'pct'), col(unit(T.outside, U.tempU), temp()),
      col(X.fromLat, 'geo'), col(X.fromLon, 'geo'), col(X.toLat, 'geo'), col(X.toLon, 'geo'), col(unit(T.rec.stops, T.min), 'int'), col(X.note, 'text', 20)],
    rows: items.map(d => [t(d.start_date), t(d.end_date), d.from_place ?? T.unknown, d.to_place ?? T.unknown, U.dist(d.distance), d.duration_min, d.kwh, has(d.kwh) && d.distance > 0 ? U.use(d.kwh / d.distance * 1000) : null,
      d.duration_min > 0 && has(d.distance) ? U.speed(d.distance / d.duration_min * 60) : null, U.speed(d.speed_max), share(d.start_level), share(d.end_level), U.temp(d.outside_temp_avg), d.from_lat, d.from_lon, d.to_lat, d.to_lon, d.stops?.length ? d.stops.reduce((s, x) => s + x.min, 0) : null, d.partial ? T.pl.partial : null]) };
}
export function chargeSheet(items, { T, tz, currency }) {
  const X = T.xl, t = s => s ? serial(s, tz) : null;
  return { name: T.charges, filter: true,
    columns: [col(X.start, 'time'), col(X.end, 'time'), place(X.place), col(X.type), col(unit(T.kpi.added, 'kWh'), 'n2'), col(unit(T.kpi.gained, U.distU), 'n1'), col(unit(T.cost, currency), 'n2'), col(unit(T.price, currency + '/kWh'), 'price'), col(unit(T.duration, T.min), 'int'),
      col(X.startLevel, 'pct'), col(X.endLevel, 'pct'), col(unit(T.peak, 'kW'), 'n1'), col(X.lat, 'geo'), col(X.lon, 'geo'), col(X.note, 'text', 26)],
    rows: items.map(c => [t(c.start_date), t(c.end_date), c.place ?? T.unknown, c.dc ? T.dc : T.ac, c.kwh, U.dist(c.km), c.cost, has(c.cost) && c.kwh > 0 ? c.cost / c.kwh : null, c.duration_min,
      share(c.start_level), share(c.end_level), c.peak_kw, c.lat, c.lon, !c.end_date ? X.running : c.partial ? T.pl.partial : has(c.cost) ? null : T.report.missing]) };
}
export function staySheet(items, { T, tz }) {
  const X = T.xl, t = s => has(s) ? serial(s, tz) : null;
  return { name: T.parking, filter: true,
    columns: [col(X.start, 'time'), col(X.end, 'time'), place(X.place), col(unit(T.duration, T.h), 'n2'), col(X.startLevel, 'pct'), col(X.endLevel, 'pct'), col(unit(T.kpi.loss, 'kWh'), 'n2'), col(unit(T.pk.rangeLoss, U.distU), 'n1'), col(X.levelLoss, 'pct1'),
      col(unit(T.kpi.asleep, T.h), 'n2'), col(unit(T.kpi.sentry, T.h), 'n2'), col(unit(X.sentryKnown, T.h), 'n2'), col(T.kpi.charges, 'int'), col(unit(T.kpi.added, 'kWh'), 'n2'), col(X.lat, 'geo'), col(X.lon, 'geo'), col(X.note, 'text', 20)],
    rows: items.map(p => { const known = p.charges.filter(x => has(x.kwh)); return [t(p.from), t(p.to), p.place ?? T.unknown, hours(p.min), share(p.levelA), share(p.levelB), p.kwh, U.dist(p.km), share(p.level),
      hours(p.asleep), p.known < 1 ? null : hours(p.sentry), hours(p.known), p.charges.length, known.length ? known.reduce((s, x) => s + x.kwh, 0) : null, p.lat, p.lon, has(p.to) ? null : X.parkedNow]; }) };
}
const chargePlaces = (l, { T, currency }) => ({ name: T.xl.chargePlaces, filter: true,
  columns: [place(T.xl.place), col(T.kpi.charges, 'int'), col(unit(T.kpi.added, 'kWh'), 'n2'), col(unit(T.kpi.gained, U.distU), 'n1'), col(unit(T.chargeCost, currency), 'n2'), col(T.xl.paid, 'int'), col(unit(T.kpi.avgPrice, currency + '/kWh'), 'price'), col(unit(T.kpi.chargeTime, T.h), 'n2'), col(unit(T.peak, 'kW'), 'n1'), col(T.kpi.dcShare, 'pct'), col(T.xl.lat, 'geo'), col(T.xl.lon, 'geo')],
  rows: l.map(s => [s.place ?? T.unknown, s.n, s.kwh, U.dist(s.km), s.cost, s.paid, s.price, hours(s.min), s.peak, s.kwh > 0 ? s.dc / s.kwh : null, s.lat, s.lon]) });
const stayPlaces = (l, { T }) => ({ name: T.xl.stayPlaces, filter: true,
  columns: [place(T.xl.place), col(T.kpi.stays, 'int'), col(unit(T.kpi.parkTime, T.h), 'n2'), col(unit(T.kpi.loss, 'kWh'), 'n2'), col(unit(T.pk.rangeLoss, U.distU), 'n1'), col(T.xl.levelLoss, 'pct1'), col(unit(T.kpi.sentry, T.h), 'n2'), col(T.xl.lat, 'geo'), col(T.xl.lon, 'geo')],
  rows: l.map(s => [s.place ?? T.unknown, s.n, hours(s.min), s.kwh, U.dist(s.km), share(s.level), s.known < 1 ? null : hours(s.sentry), s.lat, s.lon]) });

// The figures of the page, one per line: name, value with its type, unit; then what has to be known about them.
function overview(x, figures, notes, { T, tz, now }) {
  const X = T.xl;
  return { name: X.overview, columns: [col(X.figure, 'text', 34), col(X.value, 'text', 24), col(X.unit, 'text', 14)],
    rows: [[X.from, [serialDay(x.from), 'day']], [X.to, [serialDay(x.to), 'day']], [X.zone, tz], [X.made, [serial(now, tz), 'time']], [],
      ...figures.map(([name, v, type, u]) => [name, [v, type], u]), ...notes.length ? [[], ...notes.map(n => [n])] : []] };
}
const lossFigures = (s, T) => [[T.kpi.loss, s.kwh, 'n2', 'kWh'], [T.pk.rangeLoss, U.dist(s.km), 'n1', U.distU], [T.xl.levelLoss, share(s.level), 'pct1']];
const parkFigures = (s, T) => [[T.kpi.stays, s.n, 'int'], [T.kpi.parkTime, hours(s.min), 'n2', T.h], ...lossFigures(s, T), [T.kpi.asleep, hours(s.asleep), 'n2', T.h], [T.kpi.sentry, s.known > 0 ? hours(s.sentry) : null, 'n2', T.h], [T.xl.sentryKnown, hours(s.known), 'n2', T.h]];
const parkNotes = (s, T) => [s.n ? T.pk.shared : null, s.kwh !== null && s.estimated ? T.pk.estimate : null];
const LISTS = {
  drives: (l, c) => { const { T } = c, s = l.sum; return [overview(l, [[T.kpi.count, s.n, 'int'], [T.kpi.km, U.dist(s.km), 'n1', U.distU], [T.kpi.driveTime, hours(s.min), 'n2', T.h], [T.kpi.used, s.used, 'n2', 'kWh'], [T.avgUse, U.use(s.whkm), 'int', U.useU],
    [T.avgSpeed, s.min > 0 ? U.speed(s.km / s.min * 60) : null, 'int', U.speedU], [T.ck.maxSpeed, U.speed(s.max_speed), 'int', U.speedU], [T.kpi.longest, U.dist(s.longest), 'n1', U.distU]], [s.measured && has(s.used) ? T.measured : null].filter(Boolean), c), driveSheet(l.items, c)]; },
  parking: (l, c) => [overview(l, parkFigures(l.sum, c.T), parkNotes(l.sum, c.T).filter(Boolean), c), staySheet(l.items, c)],
  // Like the page: a charge that is still going on is in the list, but not in the figures.
  charges: (l, c) => { const { T, currency } = c, s = l.completed ?? l.sum; return [overview(l, [[T.kpi.charges, s.n, 'int'], [T.kpi.added, s.kwh, 'n2', 'kWh'], [T.kpi.gained, U.dist(s.km), 'n1', U.distU], [T.report.known, s.cost, 'n2', currency], [T.xl.paid, s.paid, 'int'], [T.kpi.avgPrice, s.price, 'price', currency + '/kWh'], [T.kpi.chargeTime, hours(s.min), 'n2', T.h],
    [T.peak, s.peak, 'n1', 'kW'], [T.kpi.dcShare, s.kwh > 0 ? s.dc / s.kwh : null, 'pct'], [T.kpi.eff, share(s.efficiency), 'pct']], [], c), chargeSheet(l.items, c)]; },
};
// c: { T, tz, currency, now }. l: a whole list.
export const listBook = (tab, l, c) => LISTS[tab](l, c);
// s: the statistics; labels: the names of the bars; drives: all drives of the period.
export function statBook(s, labels, drives, c) {
  const { T, currency } = c, { battery: b, parked: p } = s, f = n => n.toLocaleString(T.locale);
  const cut = (what, shown, total) => total > shown ? T.capped[what](f(shown), f(total)) : null;
  return [overview(s, [[T.kpi.km, U.dist(s.km), 'n1', U.distU], [T.kpi.count, s.drives, 'int'], [T.kpi.driveTime, hours(s.min), 'n2', T.h], [T.kpi.used, s.used, 'n2', 'kWh'], [T.avgUse, U.use(s.whkm), 'int', U.useU],
    [T.kpi.charges, s.charges, 'int'], [T.kpi.added, s.kwh, 'n2', 'kWh'], [T.kpi.gained, U.dist(s.chargeKm), 'n1', U.distU], [T.report.known, s.cost, 'n2', currency], [T.xl.paid, s.paid, 'int'], [T.kpi.chargeTime, hours(s.chargeMin), 'n2', T.h],
    ...parkFigures(p, T), [T.fullRange, U.dist(b.fullKm), 'int', U.distU], [`${T.health} (${T.vsNew})`, share(b.vsNew), 'pct1']],
  [s.measured && has(s.used) ? T.measured : null, ...parkNotes(p, T), cut('spots', s.spots.length, s.spotsTotal), cut('stays', s.stays.length, s.staysTotal)].filter(Boolean), c),
  { name: T.mileage, columns: [col(T.xl.span, 'text', 30), col(unit(T.mileage, U.distU), 'n1')], rows: s.bars.map((km, i) => [labels[i], U.dist(km)]) },
  driveSheet(drives, c), chargePlaces(s.spots, c), stayPlaces(s.stays, c)];
}
export const fileName = (tab, x) => `nikolane-${tab}-${x.from}${x.from === x.to ? '' : '_' + x.to}.xlsx`;
