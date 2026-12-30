// From the messages to the figures on the pages.
process.env.TZ = 'Europe/Paris';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import createRecorder from '../recorder.js';
import createSentry from '../sentry.js';
import createPlaces, { addressText } from '../places.js';
import queries, { MOST } from '../queries.js';
import { trackFile } from '../track.js';
import invent, { HOME } from './invent.js';
const near = (a, b, by = .01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
const NOW = +new Date(2026, 3, 15, 21); // in spring, so that a change of the clock is inside
function setUp({ fill = true, capacity = 78, allowed = false, ask, wait, price = { v: null } } = {}) {
  const w = { record: createRecorder(':memory:', id => w.places.price(id)), sentry: createSentry(':memory:') }, options = () => ({ capacity, price: price.v });
  w.places = createPlaces(w.record, { allowed: () => allowed, usual: () => price.v, ask, wait }); w.q = queries(w.record, w.sentry, w.places, options, () => null, () => NOW);
  if (fill) { w.places.save(null, HOME); invent(w.record, w.sentry, NOW); }
  return w;
}
const w = setUp(), { q } = w;

test('statistics count free charges but flag missing costs across the entire period', () => {
  const { q, places } = setUp(), period = { period: 'all' };
  const ids = q.charges(period).items.slice(0, 7).map(c => c.id);
  for (const id of ids) places.setCost(id, null);
  const before = q.stats(period);
  assert.deepEqual(before.unpriced.map(c => c.id), ids.slice(0, 5));
  places.setCost(ids[0], 0);
  const after = q.stats(period);
  assert.equal(after.paid, before.paid + 1);
  assert.equal(after.cost, before.cost);
  assert.deepEqual(after.unpriced.map(c => c.id), ids.slice(1, 6));
  assert.equal(q.stats({ from: '2000-01-01', to: '2000-01-01' }).paid, 0);
});

test('day totals survive a page boundary and place filters keep the period totals', () => {
  const { q } = setUp(), period = { period: 'all', tz: 'Europe/Berlin' };
  const full = q.drives({ ...period, size: 50 }), first = q.drives({ ...period, size: 1 }).items[0];
  const stamp = d => new Date(d.start_date).toLocaleDateString('de-DE', { timeZone: period.tz });
  const same = full.items.filter(d => stamp(d) === stamp(first));
  assert.equal(first.dayCount, same.length); near(first.dayKm, same.reduce((n, d) => n + d.distance, 0));
  const all = q.parking(period), one = q.parking({ ...period, place: 1 });
  assert.ok(one.items.length && one.items.every(x => x.no === 1)); assert.deepEqual(one.sum, all.sum);
});

test('without a car every page says so', () => {
  const { q } = setUp({ fill: false }), all = { period: 'all' };
  for (const r of [q.status(), q.cockpit(), q.drives(all), q.charges(all), q.stats(all), q.parking(all), q.setup()]) assert.equal(r.car, null);
  assert.equal(q.carLook(), null); assert.equal(q.drive(1), null); assert.equal(q.charge(1), null);
});
test('drives: every one is listed once, and the totals fit', () => {
  const items = []; let page, before;
  do { page = q.drives({ period: 'all', before }); items.push(...page.items); before = items.at(-1).id; } while (page.more);
  assert.equal(items.length, 120); assert.equal(new Set(items.map(d => d.id)).size, 120);
  const km = sum(items, d => d.distance), kwh = sum(items, d => d.kwh), s = q.stats({ period: 'all' });
  near(km, 2880, 1); near(kwh, km * 1.1 * .15, 1); near(s.km, km); near(s.whkm, 165, 1); assert.equal(s.drives, 120); near(sum(s.bars, b => b), km); assert.equal(s.measured, false);
  assert.ok(items.every(d => d.duration_min === 30 && !d.partial));
  const d = q.drive(items[0].id); assert.ok(d.points.length > 150); assert.equal(d.to_place, 'Home'); assert.equal(d.from_place, null);
  near(d.from_lat, d.points[0].lat, .001); near(d.from_lon, d.points[0].lon, .001); near(d.to_lat, d.points.at(-1).lat, .001); near(d.to_lon, d.points.at(-1).lon, .001);
  const r = q.routes({ period: '7d' }); assert.equal(r.items.length, 14 - 2); assert.ok(r.items.every(x => x.track.length > 2));
});
test('lists: pages, the page of an entry, and what follows an entry', () => {
  const all = { period: 'all' }, ids = r => r.items.map(d => d.id), first = q.drives(all), whole = [];
  assert.deepEqual([first.items.length, first.page, first.pages, first.total, first.more], [20, 1, 6, 120, true]);
  for (let page = 1; page <= 18; page++) { const r = q.drives({ ...all, size: 7, page }); assert.equal(r.page, page); assert.equal(r.pages, 18); assert.equal(r.more, page < 18); assert.equal(r.sum.n, 120); whole.push(...ids(r)); }
  assert.equal(new Set(whole).size, 120); assert.equal(q.drives({ ...all, size: 50, page: 999 }).page, 3);
  const at = q.drives({ ...all, size: 7, at: whole[50] }); assert.equal(at.page, 8); assert.ok(ids(at).includes(whole[50])); assert.equal(q.drives({ ...all, at: 99999 }).page, 1);
  const next = q.drives({ ...all, size: 7, before: whole[6] }); assert.deepEqual(ids(next), whole.slice(7, 14)); assert.equal(next.sum, null);
  const c = q.charges({ ...all, size: 5, page: 2 }); assert.equal(c.page, 2); assert.equal(c.total, c.sum.n);
});
test('charges, their cost, and the battery', () => {
  const c = q.charges({ period: 'all' }); assert.ok(c.sum.n > 5); near(c.sum.efficiency, 90, .5); near(c.sum.price, .3 / .9, .005); assert.equal(c.sum.dc, 0);
  const one = q.charge(c.items[0].id); assert.equal(one.points.at(-1).level, 80); assert.ok(one.peak_kw >= 11); assert.equal(one.place, 'Home');
  near(one.km, (one.end_level - one.start_level) * 5, 6); near(c.sum.km, sum(q.charges({ period: 'all', size: 50 }).items, x => x.km)); near(q.stats({ period: 'all' }).chargeKm, c.sum.km); // 1 % is 5 km
  const b = q.stats({ period: 'all' }).battery; near(b.kwh, 75, .5); near(b.vsNew, -3.8, 1); near(b.fullKm, 500, 1); near(b.rate, .15, .002);
});
test('after one charge the capacity is not known yet, but the rate for the charging speed is', () => {
  const w = setUp({ fill: false, capacity: null }), r = w.record; let t = NOW - 9 * 36e5; const say = o => { for (const [k, v] of Object.entries(o)) r.feed(1, k, v, t); for (let i = 0; i < 4; i++) r.tick(t += 1000); };
  say({ state: 'online', odometer: 100, battery_level: 40, usable_battery_level: 40, rated_battery_range_km: 200, location: { lat: 48.85, lon: 2.3 } });
  say({ state: 'charging', charger_power: 11, charge_energy_added: 0, charger_phases: 3, charger_voltage: 230, charger_actual_current: 16 });
  for (let i = 1; i <= 30; i++) { t += 56e3; say({ charge_energy_added: i / 5, battery_level: 40 + Math.floor(i * 8 / 30), usable_battery_level: 40 + Math.floor(i * 8 / 30), rated_battery_range_km: 200 + i * 40 / 30 }); }
  say({ state: 'online', charger_power: 0 });
  const h = w.q.extras('UTC').health; assert.equal(h.kwh, null); near(h.rate, .15, .01);
});
test('parking: 2 km of range are lost each time, charging is not counted as loss', () => {
  const all = { period: 'all' }, items = []; let r;
  do { r = q.parking({ ...all, size: 50, before: items.at(-1)?.id }); items.push(...r.items); } while (r.more);
  const done = items.filter(x => x.to !== null && x.id !== 0);
  assert.equal(done.length, 119); assert.equal(new Set(items.map(x => x.id)).size, items.length); assert.ok(done.some(x => x.charges.length));
  for (const x of done) for (const c of x.charges) { const { start_date, end_date, kwh } = q.charge(c.id); assert.deepEqual([c.from, c.to, c.kwh], [Date.parse(start_date), Date.parse(end_date), kwh]); assert.ok(c.from >= x.from && c.to <= x.to); }
  for (const x of done) { near(x.km, 2, .15); near(x.kwh, .3, .03); near(x.sentry, 5, 1.1); }
});
test('parking comes in pages, with all places of the period', () => {
  const all = { period: 'all', size: 7 }, p = q.parking(all), ids = r => r.items.map(x => x.id); assert.deepEqual([p.items.length, p.page, p.total, p.more], [7, 1, 121, true]);
  const last = q.parking({ ...all, at: 0 }); assert.equal(last.page, last.pages); assert.equal(last.items.at(-1).id, 0); assert.equal(last.more, false);
  const two = q.parking({ ...all, page: 2 }), next = q.parking({ ...all, before: ids(p).at(-1) }); assert.deepEqual(ids(next), ids(two)); assert.deepEqual([next.sum, next.places], [null, undefined]); assert.deepEqual(next.items, two.items);
  assert.deepEqual(two.sum, p.sum); assert.deepEqual(two.places, p.places); assert.equal(p.sum.n, 121); assert.equal(p.placesTotal, p.places.length);
  assert.equal(sum(p.places, x => x.n), 121); near(sum(p.places, x => x.min), p.sum.min); near(sum(p.places, x => x.kwh), p.sum.kwh);
  for (const x of [...p.items, ...last.items]) { const s = p.places[x.no - 1]; assert.equal(s.no, x.no); near(s.at[0], x.lat, .002); }
  assert.equal(q.parking({ ...all, at: p.places[1].last }).items.find(x => x.id === p.places[1].last).no, 2);
});
test('days follow the time zone, also when the clocks change', () => {
  const d = q.stats({ period: '7d' }); assert.equal(d.bars.length, 7); assert.equal(d.to, '2026-04-15'); assert.equal(d.from, '2026-04-09');
  const m = q.stats({ from: '2026-03-28', to: '2026-03-31' }); assert.equal(m.drives, 8); assert.deepEqual(m.bars.map(b => b > 0), [true, true, true, true]);
  const day = q.stats({ from: '2026-03-29', to: '2026-03-29' }); assert.equal(day.bars.length, 24); assert.deepEqual(day.bars.flatMap((b, i) => b > 0 ? [i] : []), [7, 16]);
  for (const period of ['day', 'week', 'month', 'year', 'all']) assert.ok(q.stats({ period }).bars.length > 0, period);
});
test('days follow the zone of the person who asks', () => {
  // 7:00 and 16:00 in Paris are 13:00 or 14:00 and 22:00 or 23:00 in Shanghai: China has no summer time.
  const at = (day, tz) => q.stats({ from: day, to: day, tz }).bars.flatMap((b, i) => b > 0 ? [i] : []);
  assert.deepEqual([at('2026-03-28', 'Asia/Shanghai'), at('2026-03-29', 'Asia/Shanghai')], [[14, 23], [13, 22]]); assert.deepEqual(at('2026-03-29', 'Europe/Paris'), [7, 16]);
  assert.equal(q.stats({ period: 'day', tz: 'Asia/Shanghai' }).today, '2026-04-16'); assert.equal(q.stats({ period: 'day' }).today, '2026-04-15'); // 21:00 in Paris
  const all = tz => q.stats({ period: 'all', tz }); near(all('Pacific/Auckland').km, all('America/Los_Angeles').km);
  const { id } = q.drives({ period: 'all' }).items[0]; assert.notEqual(q.track(id).file, q.track(id, 'Asia/Tokyo').file); assert.equal(q.extras('Asia/Shanghai').week.first, '2026-04-10');
});
test('the curves of a drive, a charge and a stay', () => {
  const d = q.drive(q.drives({ period: 'all' }).items[0].id); assert.ok(d.to > d.from); near(d.best.use, 150, 1); assert.equal(d.best.estimated, false);
  assert.ok(d.use.length > 5 && d.use.every((x, i) => x.at > (d.use[i - 1]?.at ?? d.from) && x.at < d.to)); near(sum(d.use, x => x.use) / d.use.length, 14 * .5 / d.distance * 1000, 25); // 14 kW on average
  near(d.odometer[1] - d.odometer[0], d.distance); assert.ok(d.odometer[0] > 10000);
  assert.ok(d.points.every(p => p.elevation !== null && p.inside === 21 && p.outside === 8));
  const c = q.charge(q.charges({ period: 'all' }).items[0].id); assert.ok(c.points[0].level < 41 && c.points.at(-1).level === 80); assert.ok(c.points.every(p => p.inside === 21 && p.outside === 8));
  const all = { period: 'all', size: 50 }, stays = [...q.parking(all).items, ...q.parking({ ...all, at: 0 }).items], now = q.stay(stays[0].id); assert.equal(now.to, null); assert.equal(now.end, NOW); assert.equal(now.points.at(-1).inside, 19);
  for (const x of [stays.find(x => x.charges.length), stays.at(-1), stays[5]]) { const s = q.stay(x.id); assert.deepEqual([s.from, s.to], [x.from, x.to]); assert.ok(s.points.length > 1 && s.points.every((p, i) => p.at >= s.from && p.at <= s.end && p.at >= (s.points[i - 1]?.at ?? 0))); }
  assert.equal(stays.at(-1).id, 0); assert.equal(q.stay(99999), null); assert.equal(setUp({ fill: false }).q.stay(0), null);
});
test('statistics: stays by place, with sums that fit the total', () => {
  for (const choice of [{ period: 'all' }, { period: '7d' }]) { const s = q.stats(choice); assert.equal(s.stays.length, 2); near(sum(s.stays, x => x.min), s.parked.min); near(sum(s.stays, x => x.kwh), s.parked.kwh); assert.equal(sum(s.stays, x => x.n), s.parked.n); assert.ok(s.stays.some(x => x.place === 'Home') && s.stays.every(x => x.last.length === 5)); }
  const s = q.stats({ period: 'all' }); assert.equal(s.charges, q.charges({ period: 'all' }).sum.n); assert.ok(s.chargeMin > 0);
});
test('the first page and the Cockpit', () => {
  const s = q.status(); assert.equal(s.state, 'parked'); assert.equal(s.car.name, 'Demo'); assert.equal(s.place, 'Home'); assert.equal(s.inside, 19); assert.equal(s.version, '2026.44.1'); assert.ok(s.lastDrive); assert.equal(s.tyres[0], 2.9);
  const c = q.cockpit(); assert.equal(c.driving, false); assert.ok(c.trip.curve.points.length > 5); near(c.trip.use, 165, 3); assert.ok(c.trip.track.length > 100);
  const e = q.extras(); assert.equal(e.model, 'Model 3 74D'); assert.equal(e.week.bars.length, 7); assert.equal(e.parking.to, null); assert.equal(e.software.since, null); assert.ok(e.health.cycles > 1);
});
test('after a restart the last known temperatures and tyres are shown', () => {
  const w = setUp({ fill: false }), r = w.record; invent(r, null, NOW, 3); r.restart();
  for (const [k, v] of [['state', 'online'], ['odometer', 10096], ['battery_level', 50], ['rated_battery_range_km', 250]]) r.feed(1, k, v, NOW - 60e3);
  for (let i = 1; i < 6; i++) r.tick(NOW - 60e3 + i * 1000);
  const s = w.q.status(); assert.equal(s.level, 50); assert.deepEqual([s.inside, s.outside, s.tyres], [19, 8, [2.9, 2.9, 2.8, 2.8]]);
});
test('a new installation while the car sleeps shows what the broker has kept', () => {
  const w = setUp({ fill: false }), r = w.record;
  for (const [k, v] of [['state', 'asleep'], ['odometer', 500], ['battery_level', 60], ['rated_battery_range_km', 300], ['location', { lat: 48.85, lon: 2.3 }], ['inside_temp', 12]]) r.feed(1, k, v, NOW - 60e3);
  for (let i = 1; i < 6; i++) r.tick(NOW - 60e3 + i * 1000);
  const s = w.q.status(); assert.deepEqual([s.state, s.connection, s.level, s.rangeKm, s.lat, s.odometer, s.inside, s.updated, s.lastDrive], ['parked', 'asleep', 60, 300, 48.85, 500, 12, null, null]);
  const c = w.q.cockpit(); assert.deepEqual([c.now.level, c.age, c.trip, c.driving], [60, null, null, false]);
});
test('while driving and while charging', () => {
  const w = setUp({ fill: false }), r = w.record; let t = NOW - 5 * 60e3; const say = o => { for (const [k, v] of Object.entries(o)) r.feed(1, k, v, t); for (let i = 0; i < 4; i++) r.tick(t += 1000); };
  w.places.save(null, HOME); say({ state: 'online', odometer: 100, battery_level: 80, usable_battery_level: 80, rated_battery_range_km: 400, location: { lat: 48.85, lon: 2.3 } });
  say({ state: 'driving', speed: 50, power: 10 }); for (let i = 1; i <= 10; i++) say({ odometer: 100 + i / 10, speed: 50 + i });
  let s = w.q.status(); assert.equal(s.state, 'driving'); assert.equal(s.drive.speed, 60); near(s.drive.km, 1); assert.equal(w.q.cockpit().driving, true); assert.equal(w.q.parking({ period: 'day' }).items[0]?.to !== null, true);
  say({ state: 'charging', speed: null, power: 0, charger_power: 11, charge_energy_added: 0, charger_phases: 3, charger_voltage: 230, charger_actual_current: 16 }); const range = w.q.status().rangeKm; say({ charge_energy_added: 2, rated_battery_range_km: range + 12 });
  s = w.q.status(); assert.equal(s.state, 'charging'); assert.equal(s.charge.kw, 11); near(s.charge.kwh, 2); near(s.charge.km, 12); near(s.charge.cost, .6); assert.equal(w.q.drives({ period: 'day' }).items.length, 1);
});
test('without two charges the energy comes from the measured power, and losses are marked as estimated', () => {
  const w = setUp({ fill: false }); invent(w.record, w.sentry, NOW, 3); // no price, no charge
  const s = w.q.stats({ period: 'all' }); assert.equal(s.measured, true); assert.ok(s.used > 0); assert.equal(s.cost, null); assert.equal(s.parked.estimated, true); near(s.parked.kwh / s.parked.km, 78 / 500, .002);
});
test('a missed drive is listed without a duration', () => {
  const w = setUp({ fill: false }), r = w.record, say = (o, t) => { for (const [k, v] of Object.entries(o)) r.feed(1, k, v, t); for (let i = 1; i < 6; i++) r.tick(t + i * 1000); };
  say({ state: 'online', odometer: 100, battery_level: 80, rated_battery_range_km: 400 }, NOW - 9 * 36e5); r.restart(); say({ state: 'online', odometer: 140, battery_level: 70, rated_battery_range_km: 350 }, NOW - 36e5);
  const [d] = w.q.drives({ period: 'all' }).items; assert.deepEqual([d.partial, d.duration_min, d.distance], [true, null, 40]); assert.equal(w.q.stats({ period: 'all' }).min, 0); assert.equal(w.q.cockpit().trip, null);
});
test('places: a price entered later, own costs, and wrong entries', () => {
  const w = setUp({ fill: false }); invent(w.record, w.sentry, NOW); const { places, q } = w;
  assert.equal(q.charges({ period: 'all' }).sum.cost, null); places.save(null, HOME); assert.ok(q.charges({ period: 'all' }).sum.cost > 0);
  const { id } = q.charges({ period: 'all' }).items[0]; places.setCost(id, 12.5); assert.equal(q.charge(id).cost, 12.5); places.setCost(id, null); assert.equal(q.charge(id).cost, null);
  for (const b of [{}, { ...HOME, name: ' ' }, { ...HOME, lat: 91 }, { ...HOME, radius: 1 }, { ...HOME, price: -1 }, { ...HOME, price: '1' }]) assert.throws(() => places.save(null, b), /bad_place/);
  assert.throws(() => places.save(99, HOME), /missing_place/); assert.throws(() => places.setCost(9999, 1), /missing_place/); assert.throws(() => places.setCost(id, 'x'), /bad_place/);
});
test('the default price counts outside all places, and 0 means free', () => {
  const price = { v: null }, w = setUp({ fill: false, price }); invent(w.record, w.sentry, NOW); const { places, q } = w, all = () => q.charges({ period: 'all' });
  price.v = 0; places.usualChanged(); assert.ok(all().items.every(c => c.cost === 0 && c.standard)); assert.equal(all().sum.cost, 0); assert.equal(q.setup().price, true);
  price.v = null; places.usualChanged(); assert.equal(all().sum.cost, null); assert.equal(q.setup().price, false); // empty: none
  price.v = .5; places.usualChanged(); near(all().sum.price, .5 / .9, .005); const before = all().sum.cost;
  price.v = .9; places.usualChanged(); near(all().sum.cost, before); // costs already worked out stay
  const { id } = all().items[0]; places.setCost(id, 3); assert.equal(q.charge(id).standard, false);
  const [home] = places.save(null, { ...HOME, price: null }); near(q.charge(all().items[1].id).cost, before / all().sum.n, 3); // a place without a price takes nothing away
  places.save(home.id, HOME); assert.equal(q.charge(id).cost, 3); assert.ok(all().items.every(c => !c.standard)); near(q.charge(all().items[1].id).cost / all().items[1].kwh, .3 / .9, .01); // the place's own price wins
  price.v = null; places.usualChanged(); assert.ok(all().sum.cost > 3);
});
test('charges tell AC, DC and Superchargers apart; without a word from the car the name of the place decides', () => {
  const w = setUp({ fill: false }), add = (a, dc, supercharger, place) => w.record.run('INSERT INTO charges (car, a, b, kwh, dc, supercharger, place) VALUES (1, ?, ?, 20, ?, ?, ?)', NOW - a * 36e5, NOW - a * 36e5 + 18e5, dc, supercharger, place);
  w.record.run('INSERT OR IGNORE INTO cars (id) VALUES (1)');
  add(7, 1, 1, 'Somewhere'); add(6, 1, 0, 'Supercharger Hotel'); add(5, 1, null, 'Tesla Supercharger, Town'); add(4, 1, null, '特斯拉超级充电站'); add(3, 1, null, 'Town'); add(2, 0, null, 'Supercharger Hotel'); add(1, 0, 1, 'Town');
  assert.deepEqual(w.q.charges({ period: 'all' }).items.toReversed().map(x => [x.dc, x.supercharger]), [[true, true], [true, false], [true, true], [true, true], [true, false], [false, false], [false, false]]);
});
test('statistics: charges by place, with sums that fit the total', () => {
  const w = setUp({ fill: false }), r = w.record; let t = NOW - 40 * 36e5; const say = o => { for (const [k, v] of Object.entries(o)) r.feed(1, k, v, t); for (let i = 0; i < 4; i++) r.tick(t += 1000); };
  const charge = (lat, kwh, phases) => { say({ state: 'online', location: { lat, lon: 2.3 } }); say({ state: 'charging', charger_power: 11, charge_energy_added: 0, charger_phases: phases, charger_voltage: 230, charger_actual_current: 16 }); for (let i = 1; i <= 30; i++) { t += 56e3; say({ charge_energy_added: kwh * i / 30 }); } say({ state: 'online', charger_power: 0 }); t += 36e5; };
  say({ state: 'online', odometer: 100, battery_level: 50, usable_battery_level: 50, rated_battery_range_km: 250 }); w.places.save(null, HOME);
  charge(48.85, 6, 3); charge(48.8503, 4, 3); charge(49.5, 30, null); // twice at home, once far away and without a price
  const s = w.q.stats({ period: 'all' }), [far, home] = s.spots; assert.equal(s.spots.length, 2); near(s.spots.reduce((a, x) => a + x.kwh, 0), s.kwh); near(s.spots.reduce((a, x) => a + x.km, 0), s.chargeKm);
  assert.deepEqual([far.n, far.kwh, far.cost, far.paid, far.place], [1, 30, null, 0, null]); assert.equal(far.dc, 30);
  assert.deepEqual([home.n, home.kwh, home.paid, home.place, home.dc, home.last.length], [2, 10, 2, 'Home', 0, 2]); near(home.cost, s.cost); assert.ok(home.last[0].start_date > home.last[1].start_date);
  // The same places on the charging page, with the number of its place at every charge.
  const l = w.q.charges({ period: 'all' }); assert.equal(l.placesTotal, 2); assert.deepEqual(l.places.map(p => [p.no, p.place, p.n, p.kwh, p.paid]), [[1, null, 1, 30, 0], [2, 'Home', 2, 10, 2]]);
  assert.deepEqual(l.items.map(x => [x.no, x.lat]), [[1, 49.5], [2, 48.8503], [2, 48.85]]); assert.deepEqual(l.places[1].at, [48.8503, 2.3]); assert.deepEqual(l.places.map(p => p.last), [l.items[0].id, l.items[1].id]);
  assert.deepEqual(w.q.charges({ period: 'all', missing: true }).items.map(x => x.no), [1]);
  assert.deepEqual(w.q.charges({ period: 'all', place: 2 }).items.map(x => x.no), [2, 2]);
  assert.equal(l.completed.paid, 2);
  say({ state: 'charging', charger_power: 11, charge_energy_added: 0 });
  t += 60000; say({ charge_energy_added: 1 });
  const live = w.q.charges({ period: 'all' });
  assert.equal(live.sum.n, 4); assert.deepEqual(live.completed, l.completed);
  assert.equal(w.q.charge(l.items[0].id).lon, 2.3); const rest = w.q.charges({ period: 'all', before: l.items[0].id }); assert.equal(rest.places, undefined); assert.deepEqual(rest.items.map(x => x.no), [2, 2]);
  assert.deepEqual(w.q.stats({ from: '2020-01-01', to: '2020-01-02' }).spots, []);
});
test('a place without a price does not use the default price', () => {
  const w = setUp({ fill: false, price: { v: .5 } }); w.places.save(null, { ...HOME, price: null }); invent(w.record, w.sentry, NOW);
  assert.equal(w.q.charges({ period: 'all' }).sum.cost, null);
});
test('an address is asked for again after a broken connection, but not after a refusal', async () => {
  let n = 0; const good = { ok: true, json: async () => ({ address: { road: "Rue de l'Exemple", house_number: '1', city: 'Paris' } }) };
  const w = setUp({ fill: false, allowed: true, wait: 1, ask: async () => { if (++n < 4) throw new TypeError('fetch failed'); return good; } });
  w.places.name(48.9, 2.4, null); await new Promise(r => setTimeout(r, 60)); assert.equal(n, 4); assert.equal(w.places.name(48.9, 2.4, null), "Rue de l'Exemple 1, Paris");
  for (const [answer, times] of [[async () => ({ ok: false, status: 429 }), 1], [async () => { throw new TypeError('fetch failed'); }, 6]]) {
    let m = 0; const v = setUp({ fill: false, allowed: true, wait: 1, ask: () => { m++; return answer(); } });
    v.places.name(48.9, 2.4, null); await new Promise(r => setTimeout(r, 60)); v.places.name(48.9, 2.4, null); await new Promise(r => setTimeout(r, 20)); assert.equal(m, times);
  }
});
test('addresses are asked for only when allowed, once for each spot', async () => {
  const asked = [], ask = async u => { asked.push(u); return { ok: true, json: async () => ({ address: { road: "Rue de l'Exemple", house_number: '1', city: 'Paris' } }) }; };
  const no = setUp({ fill: false, ask }); assert.equal(no.places.name(48.9, 2.4, null), null); assert.equal(asked.length, 0);
  const yes = setUp({ fill: false, allowed: true, ask }); assert.equal(yes.places.name(48.9, 2.4, 'Fence'), 'Fence'); assert.equal(asked.length, 0);
  yes.places.name(48.9, 2.4, null); await new Promise(r => setTimeout(r, 20)); assert.equal(yes.places.name(48.90001, 2.40001, null), "Rue de l'Exemple 1, Paris"); assert.equal(asked.length, 1);
  assert.equal(addressText({}), null);
});
test('the track of a drive as KML and GPX', () => {
  const { id } = q.drives({ period: 'all' }).items[0], t = q.track(id), kml = trackFile('kml', { ...t, from: 'A & <B>\u0001' }), gpx = trackFile('gpx', t);
  assert.match(t.file, /^nikolane-\d{4}-\d\d-\d\d-\d{4}$/); assert.equal(gpx.match(/<trkpt /g).length, t.points.length); assert.match(gpx, /<time>\d{4}-.*Z<\/time>/);
  assert.match(kml, /<name>A &#38; &#60;B&#62;<\/name>/); const first = /<LineString>.*?<coordinates>([\d.-]+),([\d.-]+) /s.exec(kml); near(Number(first[1]), t.points[0].lon, 1e-5); near(Number(first[2]), t.points[0].lat, 1e-5);
  assert.equal(q.track(99999), null); assert.equal(setUp({ fill: false }).q.track(1), null);
});
test('very long periods: the totals count everything, routes and places are limited', () => {
  const { record, q } = setUp({ fill: false }), n = MOST.routes + 50, HOUR = 3600e3, from = NOW - (n + 1) * 6 * HOUR; record.run("INSERT INTO cars (id, name) VALUES (1, 'Demo')");
  record.db.exec('BEGIN');
  for (let i = 0; i < n; i++) { // every drive ends at one of 600 places, 1.1 km apart; the first 550 also have a charge
    const a = from + i * 6 * HOUR, lat = 40 + (i % 600) / 100;
    record.run('INSERT INTO drives (id, car, a, b, km, lat_b, lon_b, track) VALUES (?, 1, ?, ?, 10, ?, 2, ?)', i + 1, a, a + HOUR, lat, '[[48,2],[48.1,2.1]]');
    if (i < 550) record.run('INSERT INTO charges (car, a, b, kwh, lat, lon) VALUES (1, ?, ?, ?, ?, 2)', a + 2 * HOUR, a + 3 * HOUR, i + 1, lat);
  }
  record.db.exec('COMMIT');
  const all = { period: 'all' }, r = q.routes(all), s = q.stats(all);
  assert.deepEqual([r.items.length, r.total, r.items[0].id, r.items.at(-1).id], [MOST.routes, n, 51, n]); assert.ok(r.items.every(x => x.track.length === 2));
  assert.equal(s.drives, n); near(s.km, n * 10); near(sum(s.bars, b => b), n * 10); assert.equal(s.charges, 550); near(s.kwh, 550 * 551 / 2);
  assert.deepEqual([s.spots.length, s.spotsTotal, s.stays.length, s.staysTotal], [MOST.places, 550, MOST.places, 600]); assert.equal(s.spots[0].kwh, 550); assert.equal(s.parked.n, n);
  const p = q.parking(all); assert.deepEqual([p.items.length, p.total, p.places.length, p.placesTotal], [20, n, MOST.places, 600]);
  const week = q.routes({ period: '7d' }); assert.equal(week.total, week.items.length);
});

/* short stops: what the recorder writes as several drives is shown as one */
// A car that drives 1 km a minute and needs 1.1 km of range for it. `now` is the clock of the questions.
function tripper(start = +new Date(2026, 3, 14, 10)) {
  const o = { capacity: 75, price: null, pause: 5 }, w = { o, t: start, km: 1000, range: 400 };
  w.record = createRecorder(':memory:'); w.sentry = createSentry(':memory:'); w.places = createPlaces(w.record, { allowed: () => false, usual: () => null }); w.q = queries(w.record, w.sentry, w.places, () => o, () => null, () => w.t);
  const energy = () => ({ rated_battery_range_km: w.range, ideal_battery_range_km: w.range, battery_level: w.range / 5, usable_battery_level: w.range / 5 });
  w.tell = x => { for (const [k, v] of Object.entries(x)) w.record.feed(1, k, v, w.t); };
  w.wait = min => { for (const end = w.t + min * 60e3; w.t < end;) { w.t += 1000; w.record.tick(w.t); } };
  w.go = min => { w.tell({ state: 'driving' }); for (let i = 0; i < min * 12; i++) { w.wait(1 / 12); w.km += 1 / 12; w.range -= 1.1 / 12; w.tell({ odometer: w.km, speed: 60, power: 10, outside_temp: 10, location: { lat: 48 + w.km / 1000, lon: 2 }, ...energy() }); } };
  w.stand = (min, loss = 0, state = 'online') => { w.tell({ state, speed: null, power: 0 }); w.wait(min / 2); w.range -= loss; w.tell(energy()); w.wait(min / 2); };
  w.tell({ state: 'online', odometer: w.km, location: { lat: 49, lon: 2 }, ...energy() }); w.wait(20);
  return w;
}
const ALL = { period: 'all' };
test('a short stop does not end a drive; the parts add up, the stop is told apart', () => {
  const w = tripper(); w.go(10); w.stand(3, 1); w.go(20); w.stand(30);
  const { items: [d, more], sum: s } = w.q.drives(ALL); assert.equal(more, undefined); assert.equal(s.n, 1);
  near(d.distance, 30, .2); assert.equal(d.duration_min, 30); near((Date.parse(d.end_date) - Date.parse(d.start_date)) / 60e3, 33, .2); near(s.min, 30);
  assert.equal(d.stops.length, 1); near(d.stops[0].min, 3, .1); near(d.stops[0].lat, 49.01, .001); assert.ok(Date.parse(d.stops[0].start_date) > Date.parse(d.start_date) && Date.parse(d.stops[0].end_date) < Date.parse(d.end_date));
  const both = w.record.all('SELECT * FROM drives ORDER BY a'); assert.equal(both.length, 2); near(d.kwh, both.reduce((n, x) => n + x.kwh, 0), 1e-9); near(d.stops[0].kwh, 1 * 75 / 400, .1); // the record itself keeps both
  const one = w.q.drive(d.id), late = w.q.drive(both[1].id); assert.deepEqual(late, one); assert.equal(one.id, both[0].id); near(one.odometer[1] - one.odometer[0], 30, .2); assert.equal(one.points.at(-1).at, both[1].b);
  assert.equal(w.q.drives({ ...ALL, size: 1, at: both[1].id }).page, 1); assert.equal(w.q.drives({ ...ALL, before: both[1].id }).items.length, 0);
  assert.equal(w.q.track(both[1].id).points.length, w.record.one('SELECT count(*) AS n FROM points').n);
  const r = w.q.routes(ALL); assert.deepEqual([r.items.length, r.items[0].track.length], [1, both.reduce((n, x) => n + JSON.parse(x.track).length, 0)]);
  const x = w.q.stats(ALL); assert.equal(x.drives, 1); near(x.km, d.distance, 1e-9); near(x.bars.reduce((n, v) => n + v, 0), d.distance, 1e-9);
});
test('the last 24 hours also have the drive or the charge that is still going on', () => {
  const w = tripper(); w.go(10); const now = () => w.q.extras().day.filter(x => x[0] !== 'online').map(([k, a, b]) => [k, Math.round((b - a) / 60e3), b === w.t]);
  assert.deepEqual(now(), [['driving', 10, true]]);
  w.stand(30); w.tell({ state: 'charging', charger_power: 11, charge_energy_added: 0 }); w.wait(5); assert.deepEqual(now(), [['driving', 10, false], ['charging', 5, true]]);
});
test('a short stop is no stay, and the stay after the drive can be opened', () => {
  const w = tripper(); w.go(10); w.stand(3, 1); w.go(20); w.stand(30, 2);
  const l = w.q.parking(ALL).items, last = w.record.one('SELECT max(id) AS id FROM drives').id; assert.deepEqual(l.map(p => p.id), [last, 0]); near(l[0].km, 2, .1); near(l[0].min, 30, .2);
  const s = w.q.stay(last); assert.deepEqual([s.from, s.to], [l[0].from, l[0].to]); assert.equal(w.q.extras().parking.id, last);
});
test('the choice of the time also counts for the past, and 0 ends a drive at every stop', () => {
  const w = tripper(); w.go(5); w.stand(3); w.go(5); w.stand(4); w.go(5); w.stand(8); w.go(5); w.stand(20);
  const n = pause => { w.o.pause = pause; const r = w.q.drives(ALL); near(r.sum.km, 20, .4); return r.items.map(d => d.stops.length); };
  assert.deepEqual(n(5), [0, 2]); assert.deepEqual(n(10), [3]); assert.deepEqual(n(2), [0, 0, 0, 0]); assert.deepEqual(n(0), [0, 0, 0, 0]); assert.deepEqual(n(undefined), [0, 0, 0, 0]);
  assert.equal(w.q.parking(ALL).items.length, 5);
});
test('charging in between and incomplete drives always separate', () => {
  const w = tripper(); w.go(5); w.stand(1); w.tell({ charger_power: 50, charge_energy_added: 0 }); w.stand(2, -10, 'charging'); w.stand(1); w.go(5); w.stand(20);
  assert.equal(w.record.all('SELECT * FROM charges').length, 1); assert.deepEqual(w.q.drives(ALL).items.map(d => d.stops.length), [0, 0]);
  const v = tripper(); v.go(5); v.stand(3); v.go(5); v.stand(20); assert.equal(v.q.drives(ALL).items.length, 1);
  v.record.run('UPDATE drives SET partial = 1 WHERE id = (SELECT max(id) FROM drives)'); assert.deepEqual(v.q.drives(ALL).items.map(d => d.partial), [true, false]);
});
test('a drive with a stop around midnight belongs to the day on which it began', () => {
  const w = tripper(+new Date(2026, 3, 14, 23, 28)); w.go(10); w.stand(4); w.go(10); w.stand(20);
  const day = d => w.q.drives({ from: d, to: d }); near(day('2026-04-14').sum.km, 20, .2); assert.equal(day('2026-04-14').items[0].dayCount, 1); assert.equal(day('2026-04-15').sum.n, 0); assert.equal(w.q.routes({ from: '2026-04-14', to: '2026-04-14' }).items.length, 1);
});
test('parked at once, and after a short stop the same drive goes on', () => {
  const w = tripper(); w.go(10); w.stand(2);
  let s = w.q.status(); const { id } = s.lastDrive; assert.equal(s.state, 'parked'); near(s.lastDrive.distance, 10, .2); assert.equal(w.q.cockpit().driving, false);
  w.go(5); s = w.q.status(); assert.deepEqual([s.state, s.drive.id], ['driving', id]); near(s.drive.km, 15, .3);
  const { trip } = w.q.cockpit(); assert.deepEqual([trip.id, trip.live], [id, true]); near(trip.km, 15, .3); near(trip.min, 15, .2);
  assert.equal(w.q.drive(id).end_date, null); w.stand(10); s = w.q.status(); assert.equal(s.lastDrive.id, id); near(s.lastDrive.distance, 15, .3); near(w.q.cockpit().trip.min, 15, .2);
});
