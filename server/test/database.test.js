// The administrators' database page: looking around, backup and restore, export and import.
process.env.TZ = 'Europe/Paris';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Writable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import createAuth from '../auth.js';
import createRecorder from '../recorder.js';
import createSentry from '../sentry.js';
import createPlaces from '../places.js';
import createDatabase from '../database.js';
import invent, { HOME } from './invent.js';

const NOW = +new Date(2026, 3, 15, 21), dirs = []; after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
async function setUp(days = 12) {
  const dir = mkdtempSync(join(tmpdir(), 'nikolane-')); dirs.push(dir); const history = join(dir, 'history.db'), auth = join(dir, 'auth.db'), accounts = await createAuth(auth);
  await accounts.addUser({ name: 'boss', password: 'boss-only', role: 'admin' });
  const sentry = createSentry(history), record = createRecorder(history, id => places.price(id)), places = createPlaces(record, { allowed: () => false }); record.db.exec('PRAGMA synchronous = OFF');
  if (days) { places.save(null, HOME); invent(record, sentry, NOW, days); }
  const base = createDatabase({ history, auth, record, places, accounts, version: 'test' });
  async function ask(method, path, body) {
    const got = []; let head; const res = new Writable({ write(c, e, ok) { got.push(c); ok(); } }); res.writeHead = (s, h) => { head = h; };
    const r = await base.handle({ method }, res, new URL('/api/db/' + path, 'http://x'), { name: 'boss' }, { readBody: async () => body ?? {}, readRaw: async () => body, headers: {} });
    if (r) return r[1]; await new Promise((ok, no) => { res.on('finish', ok); res.on('close', () => res.writableFinished || no(new Error('broken'))); }); return { head, data: Buffer.concat(got) };
  }
  const job = async (...a) => { let j = await ask(...a); while (j.running) { await new Promise(ok => setTimeout(ok, 30)); j = await ask('GET', 'job'); } return j; };
  async function send(data) { const { id, part } = await ask('POST', 'upload', { size: data.length }); for (let at = 0; at < data.length; at += part) await ask('POST', `part?id=${id}&at=${at}`, data.subarray(at, at + part)); return job('POST', 'inspect', { id }); }
  const count = t => record.one(`SELECT count(*) AS n FROM ${t}`).n;
  return { ask, job, send, count, record, places, accounts, base, dir };
}
const a = await setUp();
const no = (p, code) => assert.rejects(p, e => e.message === code || assert.fail(`${e.message} is not ${code}`));

test('files, tables and their sizes are shown', async () => {
  const r = await a.ask('GET', ''), h = r.files.find(f => f.id === 'history'), t = h.tables.find(t => t.name === 'drives');
  assert.equal(t.rows, a.count('drives')); assert.ok(t.bytes > 0 && h.bytes > 0 && r.free > 0); assert.ok(t.columns.some(c => c.name === 'km' && c.type === 'REAL')); assert.ok(r.files[1].tables.some(t => t.name === 'users'));
});
test('lines are shown page by page, without secrets', async () => {
  const p1 = await a.ask('GET', 'rows?table=points&size=10&sort=at&desc=1'), at = p1.columns.findIndex(c => c.name === 'at'); assert.equal(p1.rows.length, 10); assert.ok(p1.rows[0][at] > p1.rows[9][at]); assert.equal(p1.total, a.count('points'));
  assert.equal((await a.ask('GET', 'rows?table=points&size=10&page=999999')).page, p1.pages);
  const u = await a.ask('GET', 'rows?file=auth&table=users'); assert.equal(u.rows[0][u.columns.findIndex(c => c.name === 'hash')], null); assert.equal(u.columns.find(c => c.name === 'hash').secret, true);
  await no(a.ask('GET', 'rows?table=nothing'), 'missing_table'); await no(a.ask('GET', 'rows?table=drives;'), 'missing_table');
});
test('queries can only read, never see secrets, and are stopped when they take too long', async () => {
  const q = sql => a.ask('POST', 'query', { sql });
  assert.deepEqual((await q('SELECT count(*) AS n, 1 AS n FROM drives')).rows, [[a.count('drives'), 1]]); assert.equal((await q('SELECT * FROM points')).more, true);
  assert.deepEqual((await q("SELECT hash, substr(hash, 1, 3), name FROM accounts.users WHERE hash IS NULL")).rows, [[null, null, 'boss']]);
  assert.equal((await q('WITH d AS (SELECT km FROM drives) SELECT sum(km) FROM d')).rows.length, 1);
  for (const s of ['DELETE FROM drives', 'UPDATE places SET price = 0', 'DROP TABLE drives', "ATTACH '/etc/passwd' AS x", 'PRAGMA journal_mode = DELETE', 'SELECT * FROM sqlite_dbpage', "SELECT load_extension('x')", 'nonsense', 'CREATE TEMP TABLE x (y)', "VACUUM INTO '/tmp/x'"]) await no(q(s), 'bad_sql');
  const t = Date.now(); await no(q('WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM x) SELECT count(*) FROM x'), 'too_slow'); assert.ok(Date.now() - t < 15000); assert.ok(a.count('drives') > 0);
});
test('a backup restores the car data, or the accounts, or both', async () => {
  const before = ['drives', 'points', 'charges', 'charge_points', 'states', 'readings', 'sentry', 'places'].map(t => [t, a.count(t)]), j = await a.job('POST', 'backups'); assert.equal(j.error, null); const { name } = j.result;
  assert.deepEqual((await a.ask('GET', 'backups')).map(b => b.name), [name]); const { data, head } = await a.ask('GET', 'backups/' + name); assert.equal(head['Content-Length'], data.length);
  a.record.run('DELETE FROM drives WHERE id > 3'); a.record.run('DELETE FROM places'); await a.accounts.addUser({ name: 'late', password: 'late-only', role: 'user' });
  await no(a.ask('POST', 'restore', { name, car: true }), 'bad_request'); await no(a.ask('POST', 'restore', { name: '../../auth.db', car: true, sure: true }), 'missing_backup');
  let r = await a.job('POST', 'restore', { name, car: true, sure: true, backup: false }); assert.equal(r.error, null); for (const [t, n] of before) assert.equal(a.count(t), n, t); assert.equal(a.places.list().length, 1); assert.equal(a.accounts.users().length, 2);
  const b = await setUp(0), up = await b.send(data); assert.deepEqual([up.error, up.result.about.auth.users, up.result.about.history.drives], [null, 1, before[0][1]]); // the file from the browser, in an empty app
  r = await b.job('POST', 'restore', { car: true, accounts: true, sure: true }); assert.deepEqual([r.error, r.result.accounts], [null, true]); assert.equal(b.count('points'), before[1][1]); assert.equal(b.accounts.users()[0].name, 'boss');
  assert.equal((await b.ask('GET', 'backups')).length, 1); // made before restoring
  assert.equal((await a.ask('DELETE', 'backups/' + name)).length, 0); await no(a.ask('DELETE', 'backups/' + name), 'missing_backup');
});
test('broken and foreign files are refused and change nothing', async () => {
  const n = a.count('drives'), bad = async d => { const j = await a.send(d); assert.equal(j.error, 'bad_file'); await no(a.ask('POST', 'import', {}), 'bad_upload'); };
  await bad(Buffer.from('hello')); await bad(gzipSync(Buffer.alloc(5000))); await bad(gzipSync(Buffer.from('{"other":1}\n'))); await bad(Buffer.from([0x1f, 0x8b, 1, 2, 3]));
  await a.job('POST', 'backups'); const [{ name }] = await a.ask('GET', 'backups'), whole = (await a.ask('GET', 'backups/' + name)).data; await bad(whole.subarray(0, whole.length >> 1));
  const evil = join(a.dir, 'evil.db'), tar = gunzipSync(whole), size = parseInt(tar.toString('latin1', 124, 135), 8); writeFileSync(evil, tar.subarray(512, 512 + size));
  const e = new DatabaseSync(evil); e.exec("CREATE TRIGGER t AFTER INSERT ON drives BEGIN DELETE FROM places; END"); e.close(); const x = readFileSync(evil), h = Buffer.from(tar.subarray(0, 512)); h.write(x.length.toString(8).padStart(11, '0'), 124); await bad(gzipSync(Buffer.concat([h, x, Buffer.alloc((512 - x.length % 512) % 512 + 1024)])));
  assert.equal(a.count('drives'), n); await no(a.ask('POST', 'part?id=5&at=0', Buffer.from('x')), 'bad_upload');
});
test('exports open elsewhere, and an import adds only what is missing', async () => {
  const csv = (await a.ask('GET', 'export?table=drives&format=csv')).data.toString().trimEnd().split('\r\n'); assert.equal(csv.length, a.count('drives') + 1); assert.match(csv[0], /^\ufeffid,car,a,b,km/);
  a.record.run("UPDATE cars SET name = '=1+1'"); assert.match((await a.ask('GET', 'export?table=cars&format=csv')).data.toString(), /'=1\+1/);
  assert.equal(JSON.parse((await a.ask('GET', 'export?table=places')).data)[0].name, 'Home'); await no(a.ask('GET', 'export?table=users'), 'missing_table');
  const { data } = await a.ask('GET', 'export'); assert.doesNotMatch(gunzipSync(data).toString(), /boss/);
  assert.equal((await a.send(data)).error, null); let r = await a.job('POST', 'import', { backup: false }); assert.deepEqual([r.error, r.result.drives, r.result.charges, r.result.places], [null, 0, 0, 0]); // all known already
  const n = a.count('drives'), points = a.count('points'), last = a.record.one('SELECT * FROM drives ORDER BY id DESC LIMIT 1'); a.record.run('DELETE FROM drives WHERE id = ?', last.id); assert.ok(a.count('points') < points);
  await a.send(gunzipSync(data)); r = await a.job('POST', 'import', { backup: false }); assert.deepEqual([r.error, r.result.drives], [null, 1]); assert.deepEqual([a.count('drives'), a.count('points')], [n, points]); // also without the packing, as Safari saves it
  const b = await setUp(0); await b.send(data); r = await b.job('POST', 'import', { backup: false }); assert.equal(r.error, null); for (const t of ['drives', 'points', 'charges', 'charge_points', 'readings', 'sentry', 'places']) assert.equal(b.count(t), a.count(t), t); assert.equal(b.count('states'), a.count('states WHERE b IS NOT NULL'));
  const c = await setUp(0); c.record.run('INSERT INTO cars (id) VALUES (7)'); await c.send(data); assert.equal((await c.job('POST', 'import', { backup: false })).error, 'other_car'); assert.equal(c.count('drives'), 0);
});
test('the recording interval: 10 and 30 seconds at first, only offered values, kept', async () => {
  const b = await setUp(0); let r = await b.ask('GET', 'pace'); assert.deepEqual([r.drive, r.charge], [10, 30]); assert.ok(r.choices.drive.includes(5)); assert.equal(r.pause, 5); assert.deepEqual(r.choices.pause, [0, 2, 5, 10, 15]);
  r = await b.ask('POST', 'pace', { drive: 5 }); assert.deepEqual([r.drive, r.charge], [5, 30]); r = await b.ask('POST', 'pace', { charge: 60 }); assert.deepEqual(b.accounts.pace(), { drive: 5, charge: 60, pause: 5 });
  r = await b.ask('POST', 'pace', { pause: 0 }); assert.deepEqual([r.drive, r.charge, r.pause], [5, 60, 0]);
  for (const x of [{ drive: 0 }, { drive: 3 }, { drive: '5' }, { charge: null }, { drive: 120 }, { pause: 3 }, { pause: '5' }, { pause: null }]) await no(b.ask('POST', 'pace', x), 'bad_request');
  assert.deepEqual(b.accounts.pace(), { drive: 5, charge: 60, pause: 0 }); b.accounts.setMemo('pace', { drive: 'x' }); assert.deepEqual(b.accounts.pace(), { drive: 10, charge: 30, pause: 5 });
});
test('files made under the name before, Nikolers, are still known', async () => {
  const b = await setUp(1); await b.job('POST', 'backups'); const [{ name }] = await b.ask('GET', 'backups'); assert.match(name, /^nikolane-/);
  const old = 'nikolers-20260101-080000.tar.gz'; writeFileSync(join(b.dir, 'backups', old), readFileSync(join(b.dir, 'backups', name))); assert.deepEqual((await b.ask('GET', 'backups')).map(x => x.name), [name, old]);
  assert.equal((await b.job('POST', 'restore', { name: old, car: true, sure: true, backup: false })).error, null);
  const { data } = await b.ask('GET', 'export'), text = gunzipSync(data).toString(); assert.match(text, /^{"nikolane":1/); assert.equal((await b.send(gzipSync(text.replace('"nikolane":1', '"nikolers":1')))).error, null);
});
