// Started by run.sh inside the Docker network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';

const env = process.env, HOME = 'localhost:8080', OUTSIDE = 'car.example.com', HTTPS = { 'x-forwarded-proto': 'https', 'x-forwarded-for': '7.7.7.7' };
const near = (a, b, by = .01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
function ask(method, path, { body, cookie, host = HOME, headers = {}, until } = {}) {
  return new Promise((done, fail) => {
    const h = { host, ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(JSON.stringify(body)), origin: `http${host === OUTSIDE ? 's' : ''}://${host}` }), ...headers };
    const r = http.request({ host: 'webapp', port: 8080, method, path, headers: h, timeout: 15000 }, res => {
      let s = ''; const end = () => { let d = s; try { d = JSON.parse(s); } catch {} done({ status: res.statusCode, data: d, headers: res.headers }); };
      res.on('data', c => { s += c; if (until?.test(s)) { end(); r.destroy(); } }); res.on('end', end);
    });
    r.on('error', fail); r.on('timeout', () => r.destroy(new Error('no answer: ' + path))); r.end(body && JSON.stringify(body));
  });
}
async function work(name, o) {
  const { data: { challenge, bits } } = await ask('POST', '/api/v1/challenge', { ...o, body: { name } });
  for (let n = 0; ; n++) if (createHash('sha256').update(`${challenge}:${n}`).digest().readUInt32BE(0) >>> (32 - bits) === 0) return { challenge, nonce: String(n) };
}
const login = async (name, password, o) => ask('POST', '/api/v1/login', { ...o, body: { name, password, ...await work(name, o) } });
const cookieOf = r => r.headers['set-cookie'][0].split(';')[0];
let admin;
// What the car says, see source.mjs.
const say = o => fetch('http://webapp:9000', { method: 'POST', body: JSON.stringify(o) }).then(r => assert.ok(r.ok));
const get = async p => { const r = await ask('GET', '/api/v1/' + p, { cookie: admin }); assert.equal(r.status, 200, p); return r.data; };

test('everything is closed before an account exists', async () => {
  assert.deepEqual((await ask('GET', '/api/v1/setup')).data, { needed: true, open: false });
  for (const p of ['me', 'status', 'cockpit', 'extras', 'drives', 'drives/1', 'charges', 'parking', 'stats', 'routes', 'live', 'options', 'users', 'cockpits', 'look', 'checks', 'source', 'places', 'db', 'db/rows?table=drives', 'db/backups', 'db/export']) assert.equal((await ask('GET', '/api/v1/' + p)).status, 401, p);
});
test('the setup code creates the first administrator', async () => {
  const b = async code => ({ name: 'demo', password: 'demo-only', code, ...await work('demo') });
  assert.equal((await ask('POST', '/api/v1/setup', { body: await b('AAAA-AAAA-AAAA') })).status, 401);
  const r = await ask('POST', '/api/v1/setup', { body: await b(env.CODE) }); assert.equal(r.status, 200);
  admin = cookieOf(r); assert.match(r.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/);
  assert.equal((await ask('POST', '/api/v1/setup', { body: await b(env.CODE) })).status, 409);
});
test('a Cockpit saved or chosen on one device is in use on the others', async () => {
  const post = (p, body) => ask('POST', '/api/v1/' + p, { cookie: admin, body }), w = { t: 'speed', s: 'classic', x: 0, y: 0, w: 6, h: 6 };
  assert.equal((await get('cockpits')).chosen, null);
  const { id } = (await post('cockpits', { name: 'Car', data: { l: [w] } })).data; let r = await get('cockpits'); assert.deepEqual([r.chosen, r.list.length], [id, 1]);
  assert.equal((await post('usecockpit', { id: 0 })).status, 200); assert.equal((await get('cockpits')).chosen, 0);
  assert.equal((await post('usecockpit', { id: -1 })).status, 200); assert.equal((await get('cockpits')).chosen, -1);
  assert.equal((await post('usecockpit', { id: id + 5 })).status, 404); await post('usecockpit', { id });
  assert.equal((await ask('DELETE', '/api/v1/cockpits/' + id, { cookie: admin, body: {} })).status, 200); r = await get('cockpits'); assert.deepEqual([r.chosen, r.list.length], [0, 0]);
});
test('foreign names, foreign pages and http from outside are refused', async () => {
  assert.equal((await ask('GET', '/', { host: 'evil.example' })).status, 421);
  assert.equal((await ask('POST', '/api/v1/logout', { cookie: admin, body: {}, headers: { origin: 'https://evil.example' } })).status, 403);
  const r = await ask('GET', '/', { host: OUTSIDE }); assert.equal(r.status, 308); assert.equal(r.headers.location, 'https://car.example.com/');
  assert.equal((await ask('POST', '/api/v1/challenge', { host: OUTSIDE, body: { name: 'demo' } })).status, 403);
});
test('the page is sent with its protection', async () => {
  const { status, headers: h, data } = await ask('GET', '/'); assert.equal(status, 200); assert.match(data, /Nikolane/);
  assert.match(h['content-security-policy'], /default-src 'self'.*frame-ancestors 'none'/); assert.doesNotMatch(h['content-security-policy'], /script-src|unsafe-eval/);
  assert.equal(h['x-content-type-options'], 'nosniff'); assert.equal(h['strict-transport-security'], undefined);
});
test('from outside: secure cookie, and forged addresses do not avoid the block', async () => {
  const good = await login('demo', 'demo-only', { host: OUTSIDE, headers: HTTPS }); assert.match(good.headers['set-cookie'][0], /^__Host-.*Secure/); assert.ok(good.headers['strict-transport-security']);
  const at = i => ({ host: OUTSIDE, headers: { ...HTTPS, 'x-forwarded-for': `1.2.3.${i}, 9.9.9.9`, 'cf-connecting-ip': `5.5.5.${i}` } });
  for (let i = 0; i < 10; i++) assert.equal((await login(`nobody${i}`, 'zz', at(i))).status, 401);
  assert.equal((await ask('POST', '/api/v1/challenge', { ...at(11), body: { name: 'demo' } })).status, 429);
  assert.equal((await ask('POST', '/api/v1/challenge', { host: OUTSIDE, headers: HTTPS, body: { name: 'demo' } })).status, 200);
});
test('users see the data but may not administer', async () => {
  assert.equal((await ask('POST', '/api/v1/users', { cookie: admin, body: { name: 'guest', password: 'gg', role: 'user' } })).status, 200);
  const cookie = cookieOf(await login('guest', 'gg'));
  assert.equal((await ask('GET', '/api/v1/status', { cookie })).status, 200);
  for (const [m, p, body] of [['GET', 'users'], ['GET', 'checks'], ['GET', 'db'], ['GET', 'db/export'], ['GET', 'db/rows?table=users&file=auth'], ['POST', 'db/query', { sql: 'SELECT 1' }], ['POST', 'db/backups', {}], ['GET', 'source'], ['POST', 'source', {}], ['POST', 'signin', {}], ['POST', 'signedin', {}], ['POST', 'usecar', {}], ['POST', 'setupdone', {}], ['POST', 'options', { esri: true }], ['GET', 'places'], ['POST', 'places', {}], ['POST', 'cost/1', { cost: 1 }], ['POST', 'users/1', { name: 'demo', role: 'user' }], ['DELETE', 'users/1', {}]]) assert.equal((await ask(m, '/api/v1/' + p, { cookie, body })).status, 403, p);
});
test('the connections are found', async () => {
  assert.equal((await ask('POST', '/api/v1/options', { cookie: admin, body: { capacity: 78 } })).data.capacity, 78);
  const c = await get('checks'); assert.deepEqual([c.source, c.car, c.capacity, c.price], ['ok', 'Demo', true, true]); const a = await get('source'); assert.deepEqual([a.fixed, a.state, a.kinds.map(k => k.id)], [true, 'ok', ['owner', 'fleet']]);
  const r = await ask('POST', '/api/v1/source', { cookie: admin, body: { kind: 'owner', token: 'x'.repeat(40), agree: true } }); assert.deepEqual([r.status, r.data.error], [409, 'source_fixed']);
  assert.equal((await ask('POST', '/api/v1/signin', { cookie: admin, body: { kind: 'owner', agree: true } })).data.error, 'source_fixed'); assert.equal((await ask('GET', '/api/v1/helper/unknown?system=mac')).status, 404);
  await say({ status: 'login' }); assert.equal((await get('status')).source, 'login'); await say({ status: 'ok' }); assert.equal((await get('status')).source, 'ok');
});
test('drives: every one is listed once, and the totals fit', async () => {
  const items = []; let page, before;
  do { page = await get('drives?period=all' + (before ? `&before=${before}` : '')); items.push(...page.items); before = items.at(-1).id; } while (page.more);
  assert.equal(new Set(items.map(d => d.id)).size, 120); assert.equal(items.length, 120);
  const km = items.reduce((s, d) => s + d.distance, 0), kwh = items.reduce((s, d) => s + d.kwh, 0);
  near(km, 2880, 1); near(kwh, km * 1.1 * .15, 1);
  const s = await get('stats?period=all');
  near(s.km, km); near(s.whkm, 165, 1); assert.equal(s.drives, 120); near(s.bars.reduce((a, b) => a + b, 0), km);
  near(s.battery.kwh, 75, 1.5); near(s.battery.vsNew, -3.8, 2);
  const d = await get('drives/' + items[0].id); assert.ok(d.points.length > 150); assert.equal(d.to_place, 'Home'); assert.equal(d.from_place, null);
  const r = await get('routes?period=7d'); assert.ok(r.items.length >= 10 && r.items.every(x => x.track.length > 2));
});
test('charges and their cost', async () => {
  const c = await get('charges?period=all'); assert.ok(c.sum.n > 5); near(c.sum.price, .3 / .9, .005); near(c.sum.efficiency, 90, .5); assert.equal(c.sum.dc, 0);
  const one = await get('charges/' + c.items[0].id); assert.equal(one.points.at(-1).level, 80); assert.ok(one.peak_kw >= 11);
});
test('parking: 2 km of range are lost each time, charging is not counted as loss', async () => {
  const items = []; let p;
  do { p = await get('parking?period=all&size=50' + (items.length ? '&before=' + items.at(-1).id : '')); items.push(...p.items); } while (p.more);
  const done = items.filter(x => x.to !== null && x.id !== 0);
  assert.equal(done.length, 119); assert.ok(done.some(x => x.charges.length));
  for (const x of done) { near(x.km, 2, .15); near(x.kwh, .3, .03); }
});
test('lists come in pages, and everyone chooses their size', async () => {
  const r = await get('drives?period=all&size=5&page=3'); assert.deepEqual([r.items.length, r.page, r.pages, r.total], [5, 3, 24, 120]);
  for (const q of ['size=4', 'size=51', 'size=x', 'page=0', 'page=-1', 'before=x']) for (const l of ['drives', 'charges', 'parking']) assert.equal((await ask('GET', `/api/v1/${l}?period=all&${q}`, { cookie: admin })).status, 404, `${l} ${q}`);
  assert.equal((await get('prefs')).pageSize, 20); assert.equal((await ask('POST', '/api/v1/prefs', { cookie: admin, body: { pageSize: 35 } })).data.pageSize, 35);
  assert.equal((await ask('POST', '/api/v1/prefs', { cookie: admin, body: { pageSize: 51 } })).status, 400); assert.equal((await get('prefs')).pageSize, 35);
  assert.equal((await ask('POST', '/api/v1/prefs', { cookie: admin, body: { tz: 'Asia/Shanghai' } })).data.tz, 'Asia/Shanghai'); assert.equal((await ask('POST', '/api/v1/prefs', { cookie: admin, body: { tz: 'Mars/Base' } })).status, 400); assert.deepEqual((await ask('POST', '/api/v1/prefs', { cookie: admin, body: { tz: null } })).data, { pageSize: 35, tz: null });
});
test('addresses without a version still work, unknown versions do not', async () => {
  assert.equal((await ask('GET', '/api/status', { cookie: admin })).status, 200); assert.equal((await ask('GET', '/api/stats?period=all', { cookie: admin })).data.drives, (await get('stats?period=all')).drives);
  for (const p of ['/api/v2/status', '/sandbox/api/v2/status']) assert.equal((await ask('GET', p, { cookie: admin })).status, 404, p);
});
test('days that make no sense are refused', async () => {
  for (const q of ['period=x', 'from=2026-02-30&to=2026-03-01', 'from=2026-03-02&to=2026-03-01', "from=2026-01-01'&to=2026-01-02"]) assert.equal((await ask('GET', '/api/v1/drives?' + q, { cookie: admin })).status, 404, q);
  assert.equal((await ask('GET', "/api/v1/drives/1'", { cookie: admin })).status, 404);
});
test('places and costs can be changed', async () => {
  const [home] = await get('places'); assert.equal(home.name, 'Home');
  const post = (p, body) => ask('POST', '/api/v1/' + p, { cookie: admin, body });
  assert.equal((await post('places/' + home.id, { ...home, name: 'Garage' })).data[0].name, 'Garage'); assert.equal((await get('status')).place, 'Garage');
  assert.equal((await post('places/' + home.id, { ...home, radius: 0 })).status, 400);
  const { data } = await post('places', { ...home, name: 'Work', lat: 48.9, lon: 2.4 }); assert.equal(data.length, 2);
  assert.equal((await ask('DELETE', '/api/v1/places/' + data.find(p => p.name === 'Work').id, { cookie: admin, body: {} })).data.length, 1);
  const { id } = (await get('charges?period=all')).items[0]; assert.equal((await post('cost/' + id, { cost: 7.5 })).status, 200); assert.equal((await get('charges/' + id)).cost, 7.5);
});
test('the default price counts for charges outside all places', async () => {
  const post = (p, body) => ask('POST', '/api/v1/' + p, { cookie: admin, body }), first = async () => (await get('charges?period=all')).items[1];
  const [home] = await get('places'), { id } = await first(); await ask('DELETE', '/api/v1/places/' + home.id, { cookie: admin, body: {} }); await post('cost/' + id, { cost: null }); assert.equal((await first()).cost, null);
  assert.equal((await post('options', { price: -1 })).status, 400); assert.equal((await post('options', { price: 0 })).data.price, 0); let c = await first(); assert.deepEqual([c.cost, c.standard], [0, true]);
  await post('options', { price: null }); assert.equal((await first()).cost, null); await post('options', { price: .5 }); c = await first(); near(c.cost / c.kwh, .5 / .9, .01);
  await post('places', home); c = await first(); near(c.cost / c.kwh, .3 / .9, .01); assert.equal(c.standard, false); await post('options', { price: null });
});
test('a backup and an export work inside the closed container', async () => {
  const post = (p, body) => ask('POST', '/api/v1/db/' + p, { cookie: admin, body }), job = async (...a) => { let { data: j, status } = await post(...a); assert.equal(status, 200, JSON.stringify(j)); while (j.running) { await new Promise(ok => setTimeout(ok, 100)); j = await get('db/job'); } return j; };
  const n = (await get('drives?period=all')).total, points = async () => (await post('query', { sql: 'SELECT count(*) FROM points' })).data.rows[0][0], p = await points(); let j = await job('backups', {}); assert.equal(j.error, null); const { name } = j.result;
  const get2 = path => fetch('http://webapp:8080/api/v1/db/' + path, { headers: { cookie: admin } }); assert.equal((await get2('backups/' + name)).status, 421); // fetch names another host
  const bytes = path => new Promise((ok, no) => http.get({ host: 'webapp', port: 8080, path: '/api/v1/db/' + path, headers: { host: HOME, cookie: admin } }, r => { const l = []; r.on('data', c => l.push(c)); r.on('end', () => ok(Buffer.concat(l))); r.on('error', no); }));
  const send = async d => { const u = (await post('upload', { size: d.length })).data; for (let at = 0; at < d.length; at += u.part) { const c = d.subarray(at, at + u.part); await new Promise((ok, no) => { const r = http.request({ host: 'webapp', port: 8080, method: 'POST', path: `/api/v1/db/part?id=${u.id}&at=${at}`, headers: { host: HOME, cookie: admin, origin: 'http://' + HOME, 'content-type': 'application/octet-stream', 'content-length': c.length } }, x => { x.resume(); x.on('end', () => x.statusCode === 200 ? ok() : no(new Error('part ' + x.statusCode))); }); r.on('error', no); r.end(c); }); } return job('inspect', { id: u.id }); };
  const all = await bytes('export'); assert.ok((await post('query', { sql: 'SELECT 1' })).status === 200); j = await job('restore', { name, car: true, sure: true, backup: false }); assert.equal(j.error, null); assert.equal(await points(), p);
  j = await send(await bytes('backups/' + name)); assert.equal(j.error, null); assert.equal(j.result.about.history.drives >= n, true); j = await job('restore', { car: true, sure: true, backup: false }); assert.equal(j.error, null); assert.equal((await get('drives?period=all')).total, n); assert.equal(await points(), p);
  j = await send(all); assert.equal(j.error, null); j = await job('import', { backup: false }); assert.deepEqual([j.error, j.result.drives], [null, 0]); assert.equal(await points(), p);
});
test('live values arrive, and only known ones', async () => {
  setTimeout(() => say({ power: 42, speed: 'fast', vin: 'TESTVIN' }), 700);
  const { data } = await ask('GET', '/api/v1/live', { cookie: admin, until: /"power":42/ }); assert.match(data, /"power":42/); assert.doesNotMatch(data, /TESTVIN|fast/);
});
test('a drive is recorded', async () => {
  assert.equal((await ask('POST', '/api/v1/db/pace', { cookie: admin, body: { drive: 1 } })).status, 200); // at first only every ten seconds
  const wait = ms => new Promise(r => setTimeout(r, ms)), before = await get('status'), at = (km, east) => ({ odometer: before.odometer + km, location: { lat: before.lat, lon: before.lon + east } });
  await say({ state: 'online', battery_level: before.level, rated_battery_range_km: before.rangeKm, shift_state: 'P', ...at(0, 0) }); await wait(2500);
  await say({ state: 'driving', shift_state: 'D', speed: 50, power: 20 }); await wait(1500);
  for (let i = 1; i <= 4; i++) { await say({ speed: 50 + i, ...at(i / 2, i / 150) }); await wait(1800); } // written after a second, looked at twice a second
  const s = await get('status'); assert.equal(s.state, 'driving'); assert.equal(s.drive.speed, 54); near(s.drive.km, 2);
  await say({ state: 'online', shift_state: 'P', speed: null, power: 0 }); await wait(2500);
  const after = await get('status'); assert.equal(after.state, 'parked'); near(after.lastDrive.distance, 2); assert.equal((await get('drives?period=all')).sum.n, 121);
  const d = await get('drives/' + after.lastDrive.id); assert.ok(d.points.length >= 4); assert.equal(d.speed_max, 54); assert.equal(d.partial, false);
});
test('the documentation is open, the sandbox is apart and closed to strangers', async () => {
  for (const host of [HOME, OUTSIDE]) for (const p of ['/docs', '/help', '/help/', '/api/v1/openapi.json']) assert.equal((await ask('GET', p, { host, headers: HTTPS })).status, 200);
  assert.deepEqual((await ask('GET', '/sandbox/api/v1/status', { host: OUTSIDE, headers: HTTPS })).data, { error: 'no_sandbox' });
  assert.equal((await ask('GET', '/sandbox/api/v1/status', { cookie: admin })).status, 401); // the real login is not one of the sandbox
  const c = (await ask('POST', '/sandbox/api/v1/challenge', { body: { name: 'sandbox' } })).data; let n = 0; while (createHash('sha256').update(`${c.challenge}:${n}`).digest().readUInt32BE(0) >>> (32 - c.bits)) n++;
  const cookie = cookieOf(await ask('POST', '/sandbox/api/v1/login', { body: { name: 'sandbox', password: 'sandbox', challenge: c.challenge, nonce: String(n) } })), before = await get('places');
  assert.equal((await ask('GET', '/sandbox/api/v1/status', { cookie })).data.car.name, 'Demo'); assert.equal((await ask('GET', '/api/v1/status', { cookie })).status, 401);
  assert.equal((await ask('POST', '/sandbox/api/v1/places', { cookie, body: { name: 'Elsewhere', lat: 1, lon: 1, radius: 50 } })).data.length, 3); assert.deepEqual(await get('places'), before);
});
test('signing out ends the session', async () => {
  const cookie = cookieOf(await login('demo', 'demo-only'));
  assert.equal((await ask('POST', '/api/v1/logout', { cookie, body: {} })).status, 200); assert.equal((await ask('GET', '/api/v1/me', { cookie })).status, 401);
});
