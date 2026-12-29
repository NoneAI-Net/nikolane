// The rules every source of data keeps, and the Owner API against an invented Tesla. Nothing here leaves the computer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http2 from 'node:http2';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import createSource, { KINDS, createVault } from '../source/index.js';
import { FIELDS, STATES, clean } from '../source/fields.js';
import owner, { PACE, SAVING, createApi } from '../source/owner.js';
import { line } from '../source/stream.js';
import { values } from '../source/tesla.js';
import request from '../source/http.js';
import createLive from '../live.js';
import createRecorder from '../recorder.js';
import queries from '../queries.js';
import createSentry from '../sentry.js';
import createPlaces from '../places.js';

const SEC = 1e3, MIN = 60 * SEC, near = (a, b, by = .01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), rest = () => new Promise(setImmediate), TOKEN = 'invented-refresh-token-0001';
const box = () => { const d = mkdtempSync(join(tmpdir(), 'nikolane-')); return { dir: d, vault: createVault(d), end: () => rmSync(d, { recursive: true }) }; };

// An invented Tesla: it hands out tokens, knows cars and counts what it was asked.
function tesla() {
  const w = { t: 1.8e12, state: 'online', asked: [], refresh: TOKEN, access: null, n: 0, fail: null, cars: [['INVENTEDVIN000001', '901', 'Nikola']] };
  w.data = { vin: 'INVENTEDVIN000001', tokens: ['secret'], drive_state: { shift_state: null, speed: null, power: 0, latitude: 48.85, longitude: 2.3, heading: 90 },
    charge_state: { battery_level: 70, usable_battery_level: 69, battery_range: 200, ideal_battery_range: 210, est_battery_range: 180, charging_state: 'Disconnected', charge_energy_added: 0, charger_power: 0, charger_voltage: 1, charger_actual_current: 0, charger_phases: null, charge_limit_soc: 80, scheduled_charging_start_time: null },
    climate_state: { inside_temp: 20.5, outside_temp: 7, is_climate_on: false, is_preconditioning: false, climate_keeper_mode: 'off' },
    vehicle_state: { vehicle_name: 'Nikola', car_version: '2026.44.3 abcdef', odometer: 1000, locked: true, sentry_mode: false, is_user_present: false, df: 0, dr: 0, pf: 0, pr: 0, ft: 0, rt: 0, fd_window: 0, rd_window: 0, fp_window: 0, rp_window: 0, tpms_pressure_fl: 2.9, software_update: { status: '', version: ' ' } },
    vehicle_config: { car_type: 'modely', trim_badging: '74d', exterior_color: 'DeepBlue', wheel_type: 'Gemini19' } };
  const ok = response => ({ status: 200, headers: {}, json: { response } }), bad = (status, headers = {}) => ({ status, headers, json: { error: 'x' } });
  w.ask = async (url, o = {}) => {
    const u = new URL(url), path = u.pathname; w.asked.push(`${o.method ?? 'GET'} ${path}`); if (w.fail) return typeof w.fail === 'number' ? bad(w.fail, w.headers) : Promise.reject(Object.assign(new Error('gone'), { code: 'no_answer' }));
    if (path === '/oauth2/v3/token') { if (o.body.refresh_token !== w.refresh) return bad(401); w.refresh = `invented-refresh-token-${++w.n}x`; w.access = 'access' + w.n; return { status: 200, headers: {}, json: { access_token: w.access, refresh_token: w.refresh, expires_in: 28800 } }; }
    if (o.headers.authorization !== 'Bearer ' + w.access) return bad(401);
    if (path === '/api/1/products') return ok([{ energy_site_id: 5 }, ...w.cars.map(([vin, id_s, display_name]) => ({ vin, id_s, vehicle_id: 77, display_name, state: w.state }))]);
    if (path.endsWith('/vehicle_data')) return w.state === 'online' ? ok(structuredClone(w.data)) : bad(408);
    return ok({ state: w.state });
  };
  return w;
}
async function car(w, config = { stream: false }, pull) {
  const got = [], codes = []; let kept = { refresh: w.refresh }; const r = await owner.check({ token: w.refresh }, { ask: w.ask, agent: 'test' }); kept = r.secrets;
  const s = owner.create({ config: { ...r.config, ...config }, secrets: kept, car: r.cars[0].key, keep: v => { kept = v; }, say: v => got.push(v), status: c => codes.push(c), ask: w.ask, agent: 'test', now: () => w.t, pull });
  return { s, got, codes, kept: () => kept, state: () => got.at(-1)?.state, step: async () => { w.asked.length = 0; const n = await s.step(); if (n) w.t += n; return n; } };
}

test('every source describes itself in the same way', () => {
  for (const [id, k] of Object.entries(KINDS)) { assert.equal(k.id, id); for (const f of ['ready', 'official']) assert.equal(typeof k[f], 'boolean'); assert.ok(k.lacks.every(f => FIELDS.includes(f))); if (k.ready) for (const f of ['check', 'create']) assert.equal(typeof k[f], 'function'); }
});
test('only known names and sensible values get into the app', () => {
  assert.equal(clean('power', 12.5), 12.5); assert.equal(clean('power', '12'), null); assert.equal(clean('locked', 'yes'), null); assert.equal(clean('vin', 'SECRET'), undefined); assert.equal(clean('state', 'flying'), undefined);
  assert.deepEqual(clean('location', { lat: 1, lon: 2, more: 3 }), { lat: 1, lon: 2 }); assert.equal(clean('location', { lat: 100, lon: 2 }), undefined); assert.equal(clean('active_route', { km: 3 }), null); assert.equal(clean('display_name', 'x'.repeat(500)).length, 200);
});
test("Tesla's answer in our units, with known names only", () => {
  const w = tesla(); Object.assign(w.data.drive_state, { shift_state: 'D', speed: 50, active_route_destination: 'Office', active_route_miles_to_arrival: 10, active_route_minutes_to_arrival: 5 }); w.data.charge_state.scheduled_charging_start_time = 1.8e9; const { installing, ...v } = values(w.data, 0);
  near(v.odometer, 1609.344); near(v.rated_battery_range_km, 321.87); assert.deepEqual([v.speed, v.version, v.model, v.trim_badging, v.update_version, v.update_available, v.doors_open], [80, '2026.44.3', 'Y', '74D', null, false, false]);
  near(v.active_route.km, 16.09); assert.equal(v.active_route.eta, 5 * MIN); assert.equal(v.scheduled_charging_start_time, new Date(1.8e12).toISOString());
  for (const [k, x] of Object.entries(v)) { assert.ok(FIELDS.includes(k), k); assert.deepEqual(clean(k, x), x, k); }
  assert.deepEqual(Object.keys(values({})), []); assert.equal(JSON.stringify(v).includes('INVENTED'), false);
  assert.deepEqual(values({ drive_state: { latitude: 1, longitude: 2, native_type: 'wgs', native_latitude: 3, native_longitude: 4 } }).location, { lat: 3, lon: 4 });
});
test('one line of the stream', () => {
  const v = line('1800000000000,50,1000.5,86,270,48.85,2.3,21,D'); near(v.odometer, 1610.15); assert.deepEqual([v.speed, v.elevation, v.heading, v.power, v.shift_state, v.location.lat], [80, 86, 270, 21, 'D', 48.85]);
  assert.deepEqual([line('1800000000000,,1000.5,86,270,48.85,2.3,0,').shift_state, line('1800000000000,,1000.5,86,270,48.85,2.3,0,').speed], ['P', null]);
  for (const x of ['', 'a,b', '1800000000000,50,1000.5,86,270,48.85,2.3,21,66', '1800000000000,50,1000.5,86,270,480,2.3,21,D']) assert.equal(line(x), null, x);
});
test('a parked car may fall asleep and is never woken', async () => {
  const w = tesla(), c = await car(w), start = w.t; let quiet = null;
  for (let i = 0; i < 60 && quiet === null; i++) { await c.step(); if (!w.asked.some(p => p.endsWith('vehicle_data'))) quiet = w.t - start; }
  assert.ok(quiet >= PACE.idle && quiet < PACE.idle + 2 * MIN, `quiet after ${quiet / MIN} min`);
  const from = w.t; let calls = 0; while (w.t - from < 18 * MIN) { await c.step(); calls += w.asked.filter(p => p.endsWith('vehicle_data')).length; } assert.equal(calls, 0);
  w.state = 'asleep'; assert.equal(await c.step(), PACE.asleep); assert.equal(c.state(), 'asleep'); assert.deepEqual(w.asked, ['GET /api/1/vehicles/901']);
  w.state = 'online'; await c.step(); assert.equal(c.state(), 'online'); assert.ok(w.asked.some(p => p.endsWith('vehicle_data')));
});
test('Sentry Mode, people in the car and charging keep the questions going', async () => {
  for (const change of [d => { d.vehicle_state.sentry_mode = true; }, d => { d.vehicle_state.is_user_present = true; }, d => { d.charge_state.charging_state = 'Charging'; }]) {
    const w = tesla(), c = await car(w); change(w.data); for (const end = w.t + 30 * MIN; w.t < end;) { await c.step(); assert.ok(w.asked.some(p => p.endsWith('vehicle_data'))); }
  }
});
test('driving, charging and parking are told apart', async () => {
  const w = tesla(), c = await car(w); await c.step(); assert.equal(c.state(), 'online');
  w.data.drive_state.shift_state = 'D'; assert.equal(await c.step(), PACE.driving); assert.equal(c.state(), 'driving'); w.data.drive_state.shift_state = 'P'; await c.step(); assert.equal(c.state(), 'online');
  w.data.charge_state.charging_state = 'Charging'; assert.equal(await c.step(), PACE.charging); assert.equal(c.state(), 'charging'); w.data.charge_state.charging_state = 'Complete'; await c.step(); assert.equal(c.state(), 'online');
  w.data.vehicle_state.software_update = { status: 'installing', version: '1' }; await c.step(); assert.equal(c.state(), 'updating'); for (const v of c.got) assert.ok(STATES.includes(v.state) && !('installing' in v));
  w.state = 'offline'; await c.step(); await c.step(); assert.equal(c.state(), 'offline');
});
test('asking less often: alternating current and sleep, but not fast charging; driving follows the recording interval', async () => {
  const set = { saving: true, drive: 1 }, w = tesla(), c = await car(w, undefined, () => set), C = w.data.charge_state; Object.assign(C, { charging_state: 'Charging', charger_power: 11, charger_phases: 3 });
  assert.equal(await c.step(), SAVING.slow); set.saving = false; assert.equal(await c.step(), PACE.charging); set.saving = true; Object.assign(C, { charger_power: 150, charger_phases: null }); assert.equal(await c.step(), PACE.charging); C.charging_state = 'Complete'; assert.equal(await c.step(), PACE.parked);
  w.data.drive_state.shift_state = 'D'; for (const [s, ms] of [[1, 5e3], [2, 5e3], [5, 5e3], [10, 1e4], [60, 6e4]]) { set.drive = s; for (const saving of [true, false]) { set.saving = saving; assert.equal(await c.step(), ms, `${s} s`); } }
  w.data.drive_state.shift_state = 'P'; w.state = 'asleep'; set.saving = true; let n; while ((n = await c.step()) === 5e3); assert.equal(n, SAVING.asleep); set.saving = false; assert.equal(await c.step(), PACE.asleep);
});
test('a drive asked for only once a minute is recorded with its distance and energy', async () => {
  const w = tesla(), pace = { drive: 60, charge: 1 }, rec = createRecorder(':memory:', () => {}, () => pace), c = await car(w, undefined, () => ({ saving: true, drive: 60 })), D = w.data; let told = 0;
  const run = async (ms, each = () => {}) => { for (const end = w.t + ms; w.t < end;) { const at = w.t += 700; await c.step(); each(w.t - at); for (; told < c.got.length; told++) for (const [k, v] of Object.entries(c.got[told])) { const x = clean(k, v); if (x !== undefined) rec.feed(1, k, x, at); } for (let t = at + 500; t <= w.t; t += 500) rec.tick(t); } }; // an answer takes a while
  await run(MIN); Object.assign(D.drive_state, { shift_state: 'D', speed: 50, power: 20 }); await run(20 * MIN, ms => { D.vehicle_state.odometer += 50 * ms / 36e5; }); Object.assign(D.drive_state, { shift_state: 'P', speed: null, power: 0 }); await run(2 * MIN);
  const l = rec.all('SELECT * FROM drives'); assert.equal(l.length, 1); near(l[0].km, 50 / 3 * 1.609344, 1.6); near(l[0].kwh, 20 / 3, .8); near(l[0].kwh_km, l[0].km, 1.6); rec.close();
});
test('an answer without a known state is checked against the list of cars', async () => {
  const w = tesla(), ask = w.ask, said = [], real = [console.log, console.error]; w.ask = async (u, o) => /vehicles\/901$/.test(u) ? { status: 200, headers: {}, json: { response: { id_s: '901' } } } : ask(u, o);
  console.log = console.error = (...a) => said.push(a.join(' '));
  try { const c = await car(w); await c.step(); assert.equal(c.state(), 'online'); w.state = 'asleep'; for (let i = 0; i < 3; i++) await c.step(); assert.equal(c.state(), 'asleep'); } finally { [console.log, console.error] = real; }
  assert.equal(said.length, 1); assert.match(said[0], /^car data: first answer received; without a value: .*elevation/); assert.ok(!/battery_level|48\.85|SECRET/.test(said[0]));
});
test('every value of the app comes from the answer about the car, except the elevation, which only the stream has', () => {
  const v = values({ drive_state: { shift_state: 'D', heading: 1, latitude: 1, longitude: 2 }, charge_state: {}, climate_state: {}, vehicle_state: { vehicle_name: 'a', car_version: '1 b', odometer: 1 }, vehicle_config: { car_type: 'modely', trim_badging: 'x', exterior_color: 'x', wheel_type: 'x' } });
  assert.deepEqual(FIELDS.filter(k => k !== 'state' && !(k in v)), ['elevation']); assert.ok('elevation' in line('1800000000000,50,1000.5,86,270,48.85,2.3,21,D'));
});
test('tokens: renewed in time, kept before use, and a refused one stops the questions', async () => {
  const w = tesla(), c = await car(w); await c.step(); const first = c.kept().refresh; w.t += 7.9 * 60 * MIN; await c.step(); assert.notEqual(c.kept().refresh, first); assert.equal(c.kept().refresh, w.refresh);
  w.access = 'changed'; await c.step(); assert.equal(c.codes.at(-1), 'ok'); // renewed after a 401
  w.refresh = 'another'; w.access = 'other'; assert.equal(await c.step(), null); assert.equal(c.codes.at(-1), 'login');
  let turns = 0; const api = createApi({ region: 'world', secrets: { refresh: 'r' }, keep() {}, agent: 'x', now: () => 0, ask: async u => u.includes('token') ? (turns++, { status: 200, headers: {}, json: { access_token: 'a', expires_in: 28800 } }) : { status: 200, headers: {}, json: { response: [] } } });
  await Promise.all([api.cars(), api.cars(), api.cars()]); assert.equal(turns, 1); // once for all who wait
});
test('trouble: waits longer each time, says what is wrong, and goes on by itself', async () => {
  const w = tesla(), c = await car(w); await c.step(); w.fail = 'gone'; const waits = []; for (let i = 0; i < 8; i++) waits.push(await c.step()); assert.ok(waits.every((x, i) => i === 0 || x >= waits[i - 1])); assert.equal(waits.at(-1), 10 * MIN); assert.equal(c.codes.at(-1), 'unreachable');
  w.fail = 429; w.headers = { 'retry-after': '900' }; assert.equal(await c.step(), 15 * MIN); assert.equal(c.codes.at(-1), 'limit'); w.fail = 403; assert.equal(await c.step(), 60 * MIN); assert.equal(c.codes.at(-1), 'refused'); w.fail = null; await c.step(); assert.equal(c.codes.at(-1), 'ok');
});
test('the stream notices a start at once, and its newer values are not overwritten', async () => {
  const w = tesla(), sockets = []; class Socket { constructor() { sockets.push(this); this.sent = []; } send(s) { this.sent.push(JSON.parse(s)); } close() {} }
  const got = [], r = await owner.check({ token: w.refresh }, { ask: w.ask, agent: 'x' }), s = owner.create({ config: r.config, secrets: r.secrets, car: r.cars[0].key, keep() {}, say: v => got.push(v), status() {}, ask: w.ask, agent: 'x', now: () => w.t, Socket });
  await s.step(); const k = sockets[0]; k.onopen(); assert.equal(k.sent[0].msg_type, 'data:subscribe_oauth'); assert.equal(k.sent[0].tag, '77');
  k.onmessage({ data: new TextEncoder().encode(JSON.stringify({ msg_type: 'data:update', tag: '77', value: '1800000000000,50,1000.5,86,270,48.86,2.31,21,D' })).buffer }); assert.deepEqual([got.at(-1).state, got.at(-1).speed, got.at(-1).elevation], ['driving', 80, 86]);
  assert.equal(await s.step(), PACE.streamed); assert.equal(got.at(-1).state, 'driving'); assert.equal('speed' in got.at(-1), false); assert.equal(got.at(-1).battery_level, 70); s.stop();
});
test('stopped while Tesla is still answering: nothing is opened afterwards', async () => {
  const w = tesla(); let opened = 0, go; class Socket { constructor() { opened++; } close() {} } const r = await owner.check({ token: w.refresh }, { ask: w.ask, agent: 'x' });
  const slow = async (u, o) => { if (u.includes('vehicle_data')) await new Promise(ok => { go = ok; }); return w.ask(u, o); };
  const s = owner.create({ config: r.config, secrets: r.secrets, car: r.cars[0].key, keep() {}, say() {}, status() {}, ask: slow, agent: 'x', now: () => w.t, Socket });
  s.start(); while (!go) await rest(); s.stop(); go(); for (let i = 0; i < 20; i++) await rest(); assert.equal(opened, 0);
});
test('questions over HTTP/2; an error never tells the token', async () => {
  const server = http2.createServer((q, r) => { let t = ''; q.on('data', d => { t += d; }); q.on('end', () => { if (q.url === '/slow') return; r.writeHead(q.url === '/bad' ? 403 : 200, { 'content-type': 'application/json' }); r.end(q.url === '/text' ? 'hello' : JSON.stringify({ got: t && JSON.parse(t), auth: q.headers.authorization })); }); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const at = `http://127.0.0.1:${server.address().port}`;
  assert.deepEqual((await request(at + '/x', { method: 'POST', body: { a: 'ü' }, headers: { authorization: 'Bearer T' } })).json, { got: { a: 'ü' }, auth: 'Bearer T' }); assert.equal((await request(at + '/bad')).status, 403); assert.equal((await request(at + '/text')).json, null);
  await assert.rejects(request(at + '/slow', { timeout: 100, headers: { authorization: 'Bearer SECRET' } }), e => e.code === 'no_answer' && !String(e.stack).includes('SECRET')); await new Promise(ok => server.close(ok)); await assert.rejects(request(at + '/x'), { code: 'no_answer' });
});

test("an address without a port is sent without one: Tesla's servers answer host:443 with 404", async () => {
  const seen = [], server = http2.createServer((q, r) => { seen.push(q.headers[':authority']); r.writeHead(200); r.end('{}'); }); await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const real = http2.connect; http2.connect = () => real(`http://127.0.0.1:${server.address().port}`); try { await request('https://owner-api.teslamotors.com/api/1/products'); } finally { http2.connect = real; } assert.deepEqual(seen, ['owner-api.teslamotors.com']); await new Promise(ok => server.close(ok));
});
test('an unknown answer to the list of cars is not taken for an account without cars', async () => {
  const w = tesla(), said = [], real = console.error; console.error = (...a) => said.push(a.join(' '));
  try { await assert.rejects(owner.check({ token: TOKEN }, { agent: 'x', ask: async (u, o) => u.endsWith('/products') ? { status: 404, headers: {}, json: null } : w.ask(u, o) }), { message: 'unreachable' }); } finally { console.error = real; } assert.deepEqual(said, ['car data: Tesla answered 404 to the list of cars']);
});

const manager = (b, w, more = {}) => { const live = createLive(); return { live, m: createSource({ vault: b.vault, live, carId: () => null, version: '0', tools: { ask: w.ask, now: () => w.t, Socket: class { close() {} } }, ...more }) }; };
test('connecting needs consent and a token that works; what is stored cannot be read', async () => {
  const b = box(), w = tesla(), { m, live } = manager(b, w), good = { kind: 'owner', region: 'world', token: TOKEN, agree: true }, no = (o, code) => assert.rejects(m.connect({ ...good, ...o }), { message: code });
  m.start(); assert.deepEqual([m.about().state, m.about().kind], ['off', null]);
  await no({ agree: 'yes' }, 'no_consent'); await no({ kind: 'fleet' }, 'source_not_ready'); await no({ kind: 'toString' }, 'bad_request'); await no({ region: 'moon' }, 'bad_request'); await no({ token: 'short' }, 'source_login'); await no({ token: 'wrong'.repeat(10) }, 'source_login');
  w.fail = 'gone'; await no({}, 'source_unreachable'); w.fail = 403; await no({}, 'source_refused'); w.fail = null; const cars = w.cars; w.cars = []; await no({}, 'source_no_car'); w.cars = cars; good.token = w.refresh; assert.equal(m.about().kind, null);
  const a = await m.connect(good); assert.equal(a.kind, 'owner'); assert.deepEqual(a.cars.map(c => c.name), ['Nikola']); for (let i = 0; i < 20 && m.state() !== 'ok'; i++) await rest(); assert.equal(m.state(), 'ok'); assert.equal(m.carId(), 1);
  const text = JSON.stringify(m.about()); for (const x of [w.refresh, w.access, 'INVENTEDVIN']) assert.ok(!text.includes(x));
  for (const f of readdirSync(b.dir)) { assert.equal(statSync(join(b.dir, f)).mode & 0o77, 0, f); const s = readFileSync(join(b.dir, f)); for (const x of [w.refresh, w.access, 'INVENTEDVIN', 'refresh']) assert.ok(!s.includes(x), f); }
  m.close(); const again = manager(b, w); again.m.start(); for (let i = 0; i < 20 && again.m.state() !== 'ok'; i++) await rest(); assert.equal(again.m.state(), 'ok'); // known after a restart
  again.m.drop(); assert.deepEqual([again.m.state(), b.vault.load()], ['off', null]); live.close(); again.live.close(); b.end();
});
test('a damaged or foreign file is not used', () => {
  const b = box(); b.vault.save({ kind: 'owner' }); assert.deepEqual(b.vault.load(), { kind: 'owner' }); const f = join(b.dir, 'source.sealed'), d = readFileSync(f); d[d.length - 1] ^= 1; writeFileSync(f, d); const say = console.error; console.error = () => {}; try { assert.equal(b.vault.load(), null); } finally { console.error = say; } b.end();
});
test('a car keeps its number, and the first one continues the record', async () => {
  const b = box(), w = tesla(), { m, live } = manager(b, w, { carId: () => 3 }), go = () => m.connect({ kind: 'owner', token: w.refresh, agree: true }); w.cars = [['INVENTEDVIN000001', '901', 'One'], ['INVENTEDVIN000002', '902', 'Two']];
  let a = await go(); assert.equal(m.carId(), 3); m.choose(a.cars[1].key); assert.equal(m.carId(), 4); assert.throws(() => m.choose('x'), { message: 'bad_request' });
  a = await go(); assert.equal(m.carId(), 4); w.cars = [['INVENTEDVIN000009', '909', 'New']]; await go(); assert.equal(m.carId(), 5); w.cars = [['INVENTEDVIN000001', '901', 'One']]; await go(); assert.equal(m.carId(), 3); m.close(); live.close(); b.end();
});
test('a source from outside is used as it is; one that was stopped has no say any more', async () => {
  const b = box(), got = []; let say, status; const only = { id: 'x', create: o => { ({ say, status } = o); return { start() { status('ok'); }, stop() {} }; } }, live = createLive({ onValue: (...x) => got.push(x) }), m = createSource({ vault: b.vault, live, carId: () => null, version: '0', only });
  m.start(); say({ power: 5, vin: 'X', state: 'online' }); assert.deepEqual(got, [[1, 'power', 5], [1, 'state', 'online']]); await assert.rejects(m.connect({ agree: true }), { message: 'source_fixed' }); m.close(); say({ power: 6 }); status('login'); assert.equal(got.length, 2); assert.equal(m.state(), 'ok'); live.close(); b.end();
});
test('a Supercharger is known by its brand; another fast charger without a brand stays open', () => {
  const at = c => values({ charge_state: c }).supercharger;
  assert.deepEqual([at({ fast_charger_present: true, fast_charger_brand: 'Tesla', fast_charger_type: 'Combo' }), at({ fast_charger_present: true, fast_charger_brand: '<invalid>', fast_charger_type: 'Tesla' }), at({ fast_charger_present: true, fast_charger_brand: '', fast_charger_type: 'Combo' }), at({ fast_charger_present: false, fast_charger_brand: '<invalid>', fast_charger_type: '<invalid>' }), at({})], [true, true, null, false, null]);
});
test('from the Owner API to the pages: a drive and a charge are recorded', async () => {
  const w = tesla(), rec = createRecorder(':memory:'), sentry = createSentry(':memory:'), places = createPlaces(rec, { allowed: () => false }), q = queries(rec, sentry, places, () => ({ capacity: 75, price: .3 }), () => 1, () => w.t), c = await car(w), D = w.data; let told = 0;
  const run = async (ms, each = () => {}) => { for (const end = w.t + ms; w.t < end;) { each(); const at = w.t; await c.step(); for (; told < c.got.length; told++) for (const [k, v] of Object.entries(c.got[told])) { const x = clean(k, v); if (x !== undefined) rec.feed(1, k, x, at); } for (let t = at + 500; t <= w.t; t += 500) rec.tick(t); } };
  await run(MIN); Object.assign(D.drive_state, { shift_state: 'D', speed: 50, power: 20 }); await run(10 * MIN, () => { D.vehicle_state.odometer += 50 / 720; D.drive_state.longitude += .001; D.charge_state.battery_range -= .08; }); Object.assign(D.drive_state, { shift_state: 'P', speed: null, power: 0 }); await run(MIN);
  Object.assign(D.charge_state, { charging_state: 'Charging', charger_power: 11, charger_phases: 3, charger_voltage: 230, charger_actual_current: 16 }); await run(20 * MIN, () => { D.charge_state.charge_energy_added += 11 / 360; }); Object.assign(D.charge_state, { charging_state: 'Complete', charger_power: 0, charger_actual_current: 0 }); await run(2 * MIN);
  const d = q.drives({ period: 'all' }), h = q.charges({ period: 'all' }); assert.deepEqual([d.items.length, h.items.length], [1, 1]); near(d.items[0].distance, 50 / 6 * 1.609344, .2); near(d.items[0].duration_min, 10, 1); assert.equal(d.items[0].partial, false); near(h.items[0].kwh, 11 / 3, .1); assert.equal(h.items[0].dc, false);
  const s = q.status(); assert.deepEqual([s.state, s.connection, s.car.name, s.version], ['parked', 'online', 'Nikola', '2026.44.3']); rec.close(); sentry.close();
});
