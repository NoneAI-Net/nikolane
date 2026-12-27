import { test } from 'node:test';
import { merged } from '../web/src/layouts.js';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
process.env.POW_BITS = '4'; // quick puzzles
const { default: createAuth, checkLayout } = await import('../auth.js');

const work = (a, name, ip) => {
  const { challenge, bits } = a.challenge(name, ip);
  for (let n = 0; ; n++) if (createHash('sha256').update(`${challenge}:${n}`).digest().readUInt32BE(0) >>> (32 - bits) === 0) return { challenge, nonce: String(n) };
};
const login = (a, name, password, ip = '1.1.1.1') => a.login({ name, password, ...work(a, name, ip) }, ip);
const is = (code, status) => e => e.message === code && (status === undefined || e.status === status);
async function fresh() {
  const a = await createAuth(':memory:'), ip = '9.9.9.9';
  const { token } = await a.setup({ name: 'boss', password: 'xy', code: a.setupCode(), ...work(a, 'boss', ip) }, ip);
  return { a, boss: a.session(token) };
}

test('the first account needs the setup code, and the code works once', async () => {
  const a = await createAuth(':memory:'), code = a.setupCode(), ip = '1.1.1.1', b = c => ({ name: 'boss', password: 'xy', code: c, ...work(a, 'boss', ip) });
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(a.setupState(null).needed, true);
  for (const wrong of ['', 'AAAA-AAAA-AAAA', null, {}]) await assert.rejects(a.setup(b(wrong), ip), is('bad_code', 401));
  await assert.rejects(a.setup({ name: 'boss', password: 'xy', code }, ip), is('challenge'));
  const both = await Promise.allSettled([a.setup(b(code), ip), a.setup(b(code.toLowerCase().replaceAll('-', ' ')), ip)]);
  assert.deepEqual(both.map(r => r.status).sort(), ['fulfilled', 'rejected']);
  assert.equal(a.setupCode(), null);
  assert.equal(a.users().length, 1);
  await assert.rejects(a.setup(b(code), ip), is('setup_done', 409));
});

test('ten failures block an address, and only that one', async () => {
  const { a } = await fresh();
  for (let i = 0; i < 10; i++) await assert.rejects(login(a, 'boss', 'no'), is('bad_login', 401));
  assert.throws(() => a.challenge('boss', '1.1.1.1'), is('blocked', 429));
  assert.equal((await login(a, 'boss', 'xy', '2.2.2.2')).user.name, 'boss');
});

test('signing in with an own account does not allow more guesses for another one', async () => {
  const { a } = await fresh();
  await a.addUser({ name: 'guest', password: 'gg', role: 'user' });
  for (let i = 0; i < 9; i++) await assert.rejects(login(a, 'boss', 'no'), is('bad_login'));
  await login(a, 'guest', 'gg');
  await assert.rejects(login(a, 'boss', 'no'), is('bad_login'));
  assert.throws(() => a.challenge('guest', '1.1.1.1'), is('blocked', 429));
});

test('own mistakes are forgiven after signing in', async () => {
  const { a } = await fresh();
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 9; i++) await assert.rejects(login(a, 'boss', 'no'), is('bad_login'));
    await login(a, 'boss', 'xy');
  }
});

test('a puzzle works once, for one name', async () => {
  const { a } = await fresh(), w = work(a, 'boss', '1.1.1.1');
  await a.login({ name: 'boss', password: 'xy', ...w }, '1.1.1.1');
  await assert.rejects(a.login({ name: 'boss', password: 'xy', ...w }, '1.1.1.1'), is('challenge'));
  await assert.rejects(a.login({ name: 'boss', password: 'xy', ...work(a, 'other', '1.1.1.1') }, '1.1.1.1'), is('challenge'));
});

test('passwords: administrators choose freely, users need a strong one', async () => {
  const { a, boss } = await fresh();
  await a.addUser({ name: 'guest', password: 'gg', role: 'user' });
  await assert.rejects(a.addUser({ name: 'x1', password: 'g', role: 'user' }), is('short'));
  const guest = a.session((await login(a, 'guest', 'gg')).token), other = (await login(a, 'guest', 'gg')).token;
  for (const next of ['abc', 'abcdefghijkl', 'Aa1Aa1Aa1Aa1', 'Guest-12345']) await assert.rejects(a.changePassword(guest, { current: 'gg', next }, '3.3.3.3'), is('weak'));
  await assert.rejects(a.changePassword(guest, { current: 'no', next: 'Lamp-Tree-42x' }, '3.3.3.3'), is('wrong_password'));
  await a.changePassword(guest, { current: 'gg', next: 'Lamp-Tree-42x' }, '3.3.3.3');
  assert.equal(a.session(other), null, 'other devices are signed out');
  await a.changePassword(boss, { current: 'xy', next: 'zz' }, '3.3.3.3');
});

test('a shared account keeps its password, an administrator is never bound', async () => {
  const a = await createAuth(':memory:', { fixed: ['guest', 'boss'] });
  await a.addUser({ name: 'boss', password: 'xy', role: 'admin' }); await a.addUser({ name: 'guest', password: 'guest', role: 'user' });
  const guest = a.session((await login(a, 'guest', 'guest')).token), boss = a.session((await login(a, 'boss', 'xy')).token);
  assert.equal(guest.fixed, true); await assert.rejects(a.changePassword(guest, { current: 'guest', next: 'Another-One-9' }, '1.1.1.1'), is('fixed', 403)); await login(a, 'guest', 'guest');
  assert.equal(boss.fixed, undefined); await a.changePassword(boss, { current: 'xy', next: 'zz' }, '1.1.1.1'); await login(a, 'boss', 'zz');
});
test('the sign-in page is filled in only for a shared account of an ordinary user', async () => {
  const shows = async (name, options) => { const a = await createAuth(':memory:', { shown: { name, password: 'pw' }, ...options }); await a.addUser({ name: 'boss', password: 'pw', role: 'admin' }); await a.addUser({ name: 'guest', password: 'pw', role: 'user' }); return a.setupState(null).login; };
  assert.deepEqual(await shows('guest', { fixed: ['guest'] }), { name: 'guest', password: 'pw' });
  assert.deepEqual([await shows('guest', {}), await shows('boss', { fixed: ['boss'] }), await shows('nobody', { fixed: ['nobody'] }), await shows('guest', { fixed: ['guest'], shown: null })], [undefined, undefined, undefined, undefined]);
});
test('one administrator always remains', async () => {
  const { a, boss } = await fresh();
  assert.throws(() => a.removeUser(boss.id, boss), is('self', 409));
  await assert.rejects(a.editUser(boss.id, { name: 'boss', role: 'user' }, boss), is('last_admin', 409));
});

test('layouts belong to their owner and are rebuilt field by field', async () => {
  const { a, boss } = await fresh();
  await a.addUser({ name: 'guest', password: 'gg', role: 'user' });
  const guest = a.session((await login(a, 'guest', 'gg')).token), w = { t: 'speed', s: 'classic', x: 0, y: 0, w: 4, h: 4 };
  const id = a.saveCockpit(boss, null, { name: ' My  one ', data: { l: [{ ...w, evil: '<b>' }] } });
  assert.deepEqual(a.cockpits(boss), [{ id, name: 'My one', data: { bar: true, l: [w], p: null, s: null } }]);
  assert.deepEqual(a.cockpits(guest), []);
  assert.throws(() => a.saveCockpit(guest, id, { name: 'x', data: {} }), is('missing_layout', 404));
  assert.throws(() => a.removeCockpit(guest, id), is('missing_layout', 404));
  assert.equal(a.chosenCockpit(boss), null); a.chooseCockpit(boss, id); assert.equal(a.chosenCockpit(boss), id); assert.equal(a.chosenCockpit(guest), null);
  assert.throws(() => a.chooseCockpit(guest, id), is('missing_layout', 404)); assert.throws(() => a.chooseCockpit(boss, '1'), is('bad_request'));
  for (const bad of [{ t: '<b>' }, { x: -1 }, { w: 25 }, { x: 1.5 }]) assert.throws(() => checkLayout({ name: 'x', data: { l: [{ ...w, ...bad }] } }), is('bad_request'));
});

test('a layout changed on two devices keeps both changes', () => {
  const d = { bar: true, l: [1], p: [2], s: null }, orig = { name: 'A', data: d }, car = { name: 'A', data: { ...d, l: [9] } }, phone = { name: 'B', data: { ...d, p: [7] } };
  assert.deepEqual(merged(car, orig, phone), { name: 'B', data: { bar: true, l: [9], p: [7], s: null } });
  assert.deepEqual(merged({ name: 'C', data: { ...d, l: [9], p: null } }, orig, phone), { name: 'C', data: { bar: true, l: [9], p: [7], s: null } });
  assert.deepEqual(merged({ name: 'A', data: { ...d, p: null } }, orig, orig).data.p, null);
});

test('the list of users says who is signed in, and never shows a password', async () => {
  const { a, boss } = await fresh(); await a.addUser({ name: 'guest', password: 'zz', role: 'user' });
  const [b, g] = a.users(); assert.deepEqual([b.sessions, g.sessions, g.seen], [1, 0, null]); assert.ok(b.seen <= Date.now() && b.created <= b.seen);
  assert.deepEqual(Object.keys(g).sort(), ['created', 'id', 'name', 'role', 'seen', 'sessions']);
  const { user } = await login(a, 'guest', 'zz'); assert.deepEqual(Object.keys(user).sort(), ['id', 'name', 'role']); assert.equal(a.users()[1].sessions, 1);
  await a.editUser(g.id, { name: 'guest', role: 'user', password: 'yy' }, boss); assert.equal(a.users()[1].sessions, 0);
});
test('every user has an own page size from 5 to 50', async () => {
  const { a, boss: one } = await fresh(); await a.addUser({ name: 'other', password: 'zz', role: 'user' }); const two = a.users().find(u => u.name === 'other');
  assert.equal(a.prefs(one).pageSize, 20); assert.deepEqual(a.setPrefs(one, { pageSize: 50 }), { pageSize: 50, tz: null }); a.setPrefs(one, { pageSize: 5 });
  for (const n of [4, 51, 7.5, '20', null, undefined]) assert.throws(() => a.setPrefs(one, { pageSize: n }));
  assert.deepEqual([a.prefs(one).pageSize, a.prefs(two).pageSize], [5, 20]);
});
test('every user has an own time zone, and none means the one of the browser', async () => {
  const { a, boss: one } = await fresh(); await a.addUser({ name: 'other', password: 'zz', role: 'user' }); const two = a.users().find(u => u.name === 'other');
  a.setPrefs(one, { pageSize: 30 }); assert.deepEqual(a.setPrefs(one, { tz: 'America/New_York' }), { pageSize: 30, tz: 'America/New_York' }); assert.deepEqual(a.setPrefs(two, { tz: 'Asia/Shanghai' }), { pageSize: 20, tz: 'Asia/Shanghai' });
  for (const tz of ['Mars/Base', '+08:00', '', 5]) assert.throws(() => a.setPrefs(one, { tz }));
  a.setPrefs(one, { pageSize: 10 }); assert.equal(a.prefs(one).tz, 'America/New_York'); assert.equal(a.setPrefs(one, { tz: null }).tz, null);
});
test('options accept only known values', async () => {
  const { a } = await fresh();
  assert.deepEqual(a.options(), { google: null, esri: false, currency: 'EUR', capacity: null, addresses: false, roads: false, price: null });
  for (const b of [{ currency: 'XX' }, { esri: 'on' }, { google: '<x>' }, { capacity: 5 }, { capacity: '78' }, { addresses: 'on' }, { roads: 'on' }, { price: -1 }, { price: '0.3' }]) assert.throws(() => a.setOptions(b));
  assert.deepEqual(a.setOptions({ esri: true, currency: 'CNY', capacity: 78, addresses: true, roads: true }), { google: null, esri: true, currency: 'CNY', capacity: 78, addresses: true, roads: true, price: null });
  assert.equal(a.setOptions({ price: 0 }).price, 0); assert.equal(a.options().price, 0); assert.equal(a.setOptions({ price: .31 }).price, .31); assert.equal(a.setOptions({ price: null }).price, null);
  assert.equal(a.setOptions({ capacity: null }).capacity, null);
});
