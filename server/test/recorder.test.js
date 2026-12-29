// Recording: what drives, charges and gaps become when an invented car sends its values (recorder.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import createRecorder, { energyAdded, energyUsed } from '../recorder.js';
const SEC = 1e3, MIN = 60 * SEC, T0 = Date.UTC(2026, 0, 5, 8);
const near = (a, b, by = .01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

// A car that sends only what changes, as a source may do.
function setUp(pace) {
  const r = createRecorder(':memory:', undefined, pace), v = {}, w = { r, t: T0, km: 1000, range: 400 };
  w.send = o => { for (const [k, x] of Object.entries(o)) if (JSON.stringify(v[k]) !== JSON.stringify(x)) { v[k] = x; r.feed(1, k, x, w.t); } };
  w.wait = (ms, listening = true) => { for (const end = w.t + ms; w.t < end;) { w.t += 500; if (listening) r.tick(w.t); } };
  w.battery = () => ({ rated_battery_range_km: w.range, ideal_battery_range_km: w.range, battery_level: Math.round(w.range / 5) });
  w.again = () => { r.restart(); for (const [k, x] of Object.entries(v)) r.feed(1, k, x, w.t); }; // all values are sent again
  w.drive = (min, send = true) => { for (let i = 0; i < min * 60; i++) { w.km += 1 / 60; w.range -= 1.1 / 60; if (send) w.send({ odometer: w.km, speed: 60, power: 9, location: { lat: 48 + w.km / 1000, lon: 2 }, ...(i % 15 === 0 && w.battery()) }); w.wait(SEC, send); } };
  w.stop = (state = 'online') => { w.send({ state, speed: null, power: 0, odometer: w.km, ...w.battery() }); w.wait(3 * SEC); };
  w.send({ state: 'online', odometer: w.km, location: { lat: 49, lon: 2 }, ...w.battery() }); w.wait(5 * SEC);
  w.drives = () => r.all('SELECT * FROM drives ORDER BY a'); w.charges = () => r.all('SELECT * FROM charges ORDER BY a');
  return w;
}

test('a drive with its distance, times, range and places', () => {
  const w = setUp(), a = w.t; w.send({ state: 'driving' }); w.drive(30); w.stop();
  const [d, more] = w.drives(); assert.equal(more, undefined);
  near(d.km, 30, .05); near((d.b - d.a) / MIN, 30, .05); near(d.a, a, 1500); near(d.rated_a - d.rated_b, 33, .5);
  assert.deepEqual([d.speed_max, d.partial, d.source], [60, 0, 'own']);
  const { n } = w.r.one('SELECT count(*) AS n FROM points'); assert.ok(n > 800 && n < 1900, `${n} points`);
});
test('values arriving in any order, and a stop of a few seconds, make two exact drives', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.drive(5); w.send({ speed: null, power: 0 }); w.send({ state: 'online' }); w.send({ odometer: w.km, ...w.battery() }); w.wait(9 * SEC);
  w.send({ odometer: w.km, speed: 5 }); w.send({ state: 'driving' }); w.drive(3); w.stop();
  const d = w.drives(); assert.equal(d.length, 2); near(d[0].km, 5, .05); near(d[1].km, 3, .05); assert.ok(d[1].a > d[0].b);
});
test('only moving the lever is no drive', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.wait(20 * SEC); w.stop(); assert.equal(w.drives().length, 0);
});
test('a tunnel does not split a drive', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.drive(5); w.send({ state: 'offline' }); w.km += 4; w.wait(5 * MIN); w.send({ state: 'driving' }); w.drive(5); w.stop();
  const d = w.drives(); assert.equal(d.length, 1); near(d[0].km, 14, .05);
});
test('out of reach for long: the drive ends, and what is missing becomes a partial one', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.drive(5); w.send({ state: 'offline' }); w.wait(40 * MIN); w.km += 10; w.range -= 11; w.stop('online');
  const d = w.drives(); assert.deepEqual(d.map(x => x.partial), [0, 1]); near(d[0].km, 5, .05); near(d[1].km, 10, .05); near((d[0].b - d[0].a) / MIN, 5, .1);
});
test('the same when it comes back driving', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.drive(5); w.send({ state: 'offline' }); w.wait(40 * MIN); w.km += 10; w.range -= 11; w.send({ state: 'driving' }); w.drive(5); w.stop();
  const d = w.drives(); assert.deepEqual(d.map(x => x.partial), [0, 1, 0]); near(d.reduce((s, x) => s + x.km, 0), 20, .1);
});
test('the app restarts during a drive', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.drive(5); w.drive(1, false); w.again(); w.drive(4); w.stop();
  const d = w.drives(); assert.equal(d.length, 1); near(d[0].km, 10, .05);
});
test('a drive and a charge missed completely are added as partial', () => {
  const w = setUp(); w.wait(MIN); w.km += 25; w.range = 380; w.t += 5 * 60 * MIN; w.send({ odometer: w.km, ...w.battery() }); w.again(); w.wait(5 * SEC);
  let d = w.drives(); assert.equal(d.length, 1); assert.equal(d[0].partial, 1); near(d[0].km, 25);
  w.wait(MIN); w.range = 450; w.t += 5 * 60 * MIN; w.r.restart(); w.send(w.battery()); w.again(); w.wait(5 * SEC);
  const h = w.charges(); assert.equal(h.length, 1); assert.deepEqual([h[0].partial, h[0].level_a, h[0].level_b, h[0].kwh], [1, 76, 90, null]); assert.equal(w.drives().length, 1);
});
test('the source falls silent during a drive', () => {
  const w = setUp(); w.send({ state: 'driving' }); w.drive(5); w.wait(60 * MIN);
  const [d] = w.drives(); near((d.b - d.a) / MIN, 6, .3); near(d.km, 5, .05);
});
test('a charge: energy added and used, and level', () => {
  const w = setUp(); w.range = 300; w.send({ ...w.battery(), charge_energy_added: 63.36 }); w.wait(5 * SEC);
  w.send({ state: 'charging', charger_phases: 2, charger_power: 11, charger_voltage: 230, charger_actual_current: 16 });
  for (let i = 1; i <= 120; i++) { w.wait(30 * SEC); w.range += .5; w.send({ charge_energy_added: 63.36 + i / 12, ...w.battery() }); }
  w.stop(); const [h] = w.charges();
  near(h.kwh, 10, .1); near(h.used, 11.04, .1); near((h.b - h.a) / MIN, 60, .1); assert.deepEqual([h.level_a, h.level_b, h.dc, h.peak, h.partial], [60, 72, 0, 11, 0]);
});
test('a charge keeps that it was at a Supercharger, also when the cable is out at its end', () => {
  const w = setUp(), charge = (first, end) => { w.send({ state: 'charging', charger_phases: null, charger_power: 100, ...first }); for (let i = 1; i <= 5; i++) { w.wait(30 * SEC); w.range += 5; w.send(w.battery()); } w.send(end); w.stop(); w.wait(MIN); };
  charge({ supercharger: true }, { supercharger: false }); charge({ supercharger: false }, {}); charge({ supercharger: null }, {});
  assert.deepEqual(w.charges().map(x => [x.dc, x.supercharger]), [[1, 1], [1, 0], [1, null]]);
});
test('a file from before Superchargers were recorded gets the column', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nikolane-')), path = join(dir, 'history.db'); let r = createRecorder(path);
  r.run('INSERT INTO charges (car, a, b, dc) VALUES (1, 1, 2, 1)'); r.db.exec('ALTER TABLE charges DROP COLUMN supercharger'); r.close();
  r = createRecorder(path); assert.deepEqual({ ...r.one('SELECT dc, supercharger FROM charges') }, { dc: 1, supercharger: null }); r.close(); rmSync(dir, { recursive: true });
});
test('counters and phases', () => {
  assert.equal(energyAdded([{ kwh: 63 }, { kwh: .5 }, { kwh: 2 }]), 2);
  assert.equal(energyAdded([{ kwh: null }]), null);
  near(energyUsed([{ at: 0, kw: 100, phases: null }, { at: 36e5, kw: 100, phases: null }]), 100);
});
test('states, versions and the car itself are kept, and parked readings stay few', () => {
  const w = setUp(); w.send({ display_name: 'Demo', model: '3', version: '2026.1' }); for (let i = 0; i < 60; i++) { w.wait(MIN); w.send({ inside_temp: 20 + i / 10 }); } w.send({ state: 'asleep' }); w.wait(MIN); w.send({ state: 'online' }); w.wait(MIN);
  assert.deepEqual(w.r.all('SELECT state FROM states ORDER BY a').map(x => x.state), ['online', 'asleep', 'online']);
  assert.deepEqual({ ...w.r.one('SELECT name, model FROM cars') }, { name: 'Demo', model: '3' }); assert.equal(w.r.one('SELECT version FROM versions').version, '2026.1');
  const { n } = w.r.one('SELECT count(*) AS n FROM readings'); assert.ok(n >= 10 && n < 20, `${n} readings`);
});
// The same drive and charge, written every second and in wider steps.
function paced(drive, charge) {
  const w = setUp(() => ({ drive, charge })); w.send({ state: 'driving' });
  for (let i = 0; i < 20 * 60; i++) { w.km += 1 / 60; w.range -= .02; w.send({ odometer: w.km, speed: 60 + i % 7, power: i % 20 < 4 ? 60 : -5 + i % 9, ...(i % 15 === 0 && w.battery()) }); w.wait(SEC); }
  w.send({ speed: 131 }); w.wait(SEC); w.stop(); w.wait(5 * MIN);
  w.send({ state: 'charging', charge_energy_added: 0, charger_power: 0, charger_phases: null }); w.wait(3 * SEC);
  let kwh = 0; for (let i = 0; i < 10 * 60; i++) { const kw = i === 95 ? 171 : 150 - Math.floor(i / 10); kwh += kw / 3600; w.send({ charger_power: kw, charge_energy_added: Math.round(kwh * 100) / 100 }); w.wait(SEC); }
  w.send({ charger_power: 0 }); w.wait(300); w.stop();
  return { d: w.drives()[0], c: w.charges()[0], n: w.r.one('SELECT count(*) AS n FROM points').n, m: w.r.one('SELECT count(*) AS n FROM charge_points').n, w };
}
test('wider steps write far fewer lines, and the totals stay right', () => {
  const a = paced(1, 1);
  for (const [drive, charge] of [[5, 10], [10, 30], [30, 60], [60, 60]]) {
    const b = paced(drive, charge); assert.ok(b.n < a.n / drive * 2 + 5 && b.n >= 1200 / (drive + 2), `${b.n} of ${a.n} points`); assert.ok(b.m < a.m / charge * 3 + 8, `${b.m} of ${a.m}`);
    near(b.d.km, a.d.km, .001); near(b.d.b, a.d.b, 0); near(b.d.kwh, a.d.kwh, a.d.kwh * .03); assert.equal(b.d.speed_max, 131);
    near(b.c.kwh, a.c.kwh, .05); near(b.c.used, a.c.used, a.c.used * .03); assert.equal(b.c.peak, 171);
    const gap = b.w.r.one('SELECT max(g) AS g FROM (SELECT at - lag(at) OVER (ORDER BY at) AS g FROM points)').g; assert.ok(gap <= Math.max(15, drive + 2) * SEC, `${gap} ms`);
  }
});
test('before a tunnel nothing is lost with wider steps, and the step can change during a drive', () => {
  let drive = 30; const w = setUp(() => ({ drive, charge: 1 })); w.send({ state: 'driving' }); w.drive(1); w.wait(5 * SEC); w.send({ odometer: w.km += .2 }); w.wait(4 * SEC); w.send({ state: 'offline' });
  near(w.r.one('SELECT max(km) AS km FROM points').km, w.km, .001); w.wait(MIN); w.send({ state: 'driving' });
  const n = () => w.r.one('SELECT count(*) AS n FROM points').n; let was = n(); w.drive(1); assert.ok(n() - was <= 4); drive = 1; was = n(); w.drive(1); assert.ok(n() - was >= 30); w.stop(); assert.equal(w.drives().length, 1);
});
