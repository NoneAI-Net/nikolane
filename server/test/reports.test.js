// The thread for lists and statistics gives the same answers as the queries themselves, and holds nothing up.
process.env.TZ = 'Europe/Paris';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import createRecorder from '../recorder.js';
import createSentry from '../sentry.js';
import createPlaces from '../places.js';
import queries from '../queries.js';
import createReports, { NAMES } from '../reports.js';
import invent, { HOME } from './invent.js';

const dir = mkdtempSync(join(tmpdir(), 'reports-')), history = join(dir, 'history.db'), o = { capacity: 78, price: .3, pause: 5 }, options = () => o, wanted = [];
const sentry = createSentry(history), record = createRecorder(history, id => places.price(id)), places = createPlaces(record, { allowed: () => false, usual: () => o.price }), q = queries(record, sentry, places, options);
record.db.exec('PRAGMA synchronous = OFF'); places.save(null, HOME); invent(record, sentry, Date.now() - 36e5);
const make = more => createReports({ history, options, chosen: () => null, seek: s => wanted.push(s), ...more }), reports = make();
after(async () => { await reports.close(); sentry.close(); record.close(); rmSync(dir, { recursive: true }); });
const ask = async (n, c) => JSON.parse(await reports.ask[n](c)), plain = v => JSON.parse(JSON.stringify(v));

// What depends on the moment of the question may differ in the last digits.
const same = (a, b, at = '') => {
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) <= Math.max(2000, Math.abs(a) * 1e-6), `${at}: ${a} ${b}`);
  if (a && b && typeof a === 'object') { assert.deepEqual(Object.keys(a), Object.keys(b), at); for (const k of Object.keys(a)) same(a[k], b[k], `${at}.${k}`); return; }
  assert.equal(a, b, at);
};
test('the same answers as without the thread', async () => {
  for (const n of NAMES) for (const c of [{ period: 'all' }, { period: 'month', tz: 'Asia/Shanghai' }]) { const x = plain(q[n](c)), y = await ask(n, c); if (['drives', 'charges', 'routes'].includes(n)) assert.deepEqual(y, x); else same(x, y, n); }
  assert.ok((await ask('drives', { period: 'all' })).items.length > 5);
});
test('changes are seen at once: places, settings and new entries', async () => {
  const first = async () => (await ask('charges', { period: 'all' })).items[0]; const { place } = await first(); assert.ok(place);
  const [p] = places.list(); places.save(p.id, { ...p, name: 'Elsewhere' }); assert.ok(JSON.stringify(await ask('stats', { period: 'all' })).includes('Elsewhere'));
  const { sum } = await ask('drives', { period: 'all' }); record.run('DELETE FROM drives WHERE id = (SELECT max(id) FROM drives)'); assert.equal((await ask('drives', { period: 'all' })).sum.n, sum.n - 1);
  o.capacity = 60; same((await ask('stats', { period: 'all' })).battery, plain(q.stats({ period: 'all' }).battery)); o.capacity = 78;
});
test('spots without an address are handed to the server', async () => {
  places.remove(places.list()[0].id); wanted.length = 0; await ask('parking', { period: 'all' }); assert.ok(wanted.length); assert.ok(wanted.every(s => /^-?\d+\.\d{4},-?\d+\.\d{4}$/.test(s)));
});
test('the server goes on while a question is worked out', async () => {
  let beats = 0; const t = setInterval(() => beats++, 1), l = Array.from({ length: 12 }, () => reports.ask.stats({ period: 'all' })); await Promise.all(l); clearInterval(t); assert.ok(beats > 3, String(beats));
});
test('a failed question does no harm, and too many at once are refused', async () => {
  await assert.rejects(reports.ask.stats({ period: 'all', tz: 'Mars/Base' })); assert.ok((await ask('stats', { period: 'all' })).km > 0);
  const l = await Promise.allSettled(Array.from({ length: 60 }, () => reports.ask.charges({ period: 'day' }))); assert.deepEqual([l.filter(x => x.status === 'fulfilled').length, l.at(-1).reason.message], [50, 'busy']);
});
test('after the thread was lost the next question starts a new one', async () => {
  const log = console.error; console.error = () => {}; const r = make({ history: join(dir, 'missing.db') });
  try { await assert.rejects(r.ask.stats({ period: 'all' })); createRecorder(join(dir, 'missing.db')).close(); createSentry(join(dir, 'missing.db')).close(); const p = createRecorder(join(dir, 'missing.db')); createPlaces(p, { allowed: () => false }); p.close(); assert.equal(JSON.parse(await r.ask.stats({ period: 'all' })).car, null); } finally { console.error = log; await r.close(); }
});
