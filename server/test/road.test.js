// The road ahead: choosing the route that fits the car's navigation, and when it is asked for (road.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import createRoad, { choose } from '../road.js';
import createLive from '../live.js';
import { onward } from '../geo.js';

const route = (distance, ...points) => ({ distance, geometry: { coordinates: points.map(([a, b]) => [b, a]) } });
const A = [48.8, 2.3], B = [48.8, 2.4], C = [48.9, 2.4], ok = (...routes) => ({ status: 200, json: async () => ({ code: 'Ok', routes }) });
const car = (lat, lon, more) => ({ state: 'driving', heading: 90, location: { lat, lon }, active_route: { name: 'Office', km: 18, lat: C[0], lon: C[1] }, ...more });
function setUp(o = {}) {
  const w = { asked: [], said: [], t: 0, allowed: true, watched: true, answer: () => ok(route(30000, A, [48.9, 2.3], C), route(18400, A, B, C)), ...o };
  w.road = createRoad({ url: 'http://router', allowed: () => w.allowed, watched: () => w.watched, now: () => w.t, say: (id, line) => w.said.push(line), ask: async u => { w.asked.push(u); return w.answer(w.asked.length); } });
  return w;
}

test('of several ways the one with the car’s distance is taken', () => {
  const l = [route(30000, A, [48.9, 2.3], C), route(18400, A, B, C)];
  assert.deepEqual(choose(l, 18), [A, B, C]); assert.equal(choose(l, 29)[1][1], 2.3); assert.equal(choose(l, null)[1][1], 2.3); assert.equal(choose([], 5), null);
});
test('nobody is asked without permission, without a destination or without somebody looking', async () => {
  for (const o of [{ allowed: false }, { watched: false }]) { const w = setUp(o); await w.road.update(1, car(...A)); assert.deepEqual([w.asked, w.said], [[], []]); }
  const w = setUp(); for (const v of [car(...A, { active_route: null }), car(...A, { state: 'asleep' }), { state: 'driving' }]) await w.road.update(1, v); assert.equal(w.asked.length, 0);
});
test('asked once, again only beside the road, and taken away at the end', async () => {
  const w = setUp(); await w.road.update(1, car(...A)); assert.deepEqual(w.said, [[A, B, C]]);
  assert.ok(w.asked[0].startsWith('http://router/route/v1/driving/2.30000,48.80000;2.40000,48.90000?') && w.asked[0].endsWith('&bearings=90,60;'));
  w.t = 60e3; await w.road.update(1, car(48.8, 2.35)); assert.equal(w.asked.length, 1);
  await w.road.update(1, car(48.803, 2.36)); assert.equal(w.asked.length, 2); // 330 m beside it
  await w.road.update(1, car(48.806, 2.36)); assert.equal(w.asked.length, 2); // too soon
  await w.road.update(1, car(48.806, 2.36, { active_route: null })); assert.equal(w.said.at(-1), null);
  w.t = 120e3; await w.road.update(1, car(...A)); w.allowed = false; await w.road.update(1, car(...A)); assert.equal(w.said.at(-1), null);
});
test('a service that refuses is left alone', async () => {
  const w = setUp({ answer: () => ({ status: 429, json: async () => ({}) }) }), log = console.error; console.error = () => {};
  try { await w.road.update(1, car(...A)); w.t = 5 * 60e3; await w.road.update(1, car(...B)); assert.equal(w.asked.length, 1); w.t = 11 * 60e3; await w.road.update(1, car(...B)); assert.equal(w.asked.length, 2); } finally { console.error = log; }
  assert.deepEqual(w.said, []);
});
test('without a road in the direction of travel the direction is left out', async () => {
  const w = setUp({ answer: n => n === 1 ? { status: 400, json: async () => ({ code: 'NoSegment' }) } : ok(route(18400, A, B, C)) });
  await w.road.update(1, car(...A)); assert.equal(w.asked.length, 2); assert.ok(!w.asked[1].includes('bearings')); assert.equal(w.said.length, 1);
});
test('a road driven there and back is not cut short', () => {
  const D = [48.8, 2.35], line = [A, B, D]; // to B and half the way back
  assert.equal(onward(line, [48.8, 2.36]).i, 0); assert.equal(onward(line, [48.8, 2.36], 1).i, 1);
  const n = onward([A, B, C], [48.8005, 2.35]); assert.ok(Math.abs(n.off - 55.6) < 1); assert.ok(Math.abs(n.foot[0] - 48.8) < 1e-9);
  assert.equal(onward([A, B, C], [48.85, 2.4]).i, 1);
});
test('the road is shown, but neither recorded nor a sign of life', async () => {
  const fed = [], live = createLive({ local: true, onValue: (id, name) => fed.push(name) }), sent = []; let closed;
  live.stream({ writeHead() {}, on: (_, f) => { closed = f; }, write: s => sent.push(s), end: () => closed() }, 1, 1, () => true, {}, true);
  live.attach(1, 'road', [A, B]); await new Promise(r => setTimeout(r, 300)); live.replay(); live.close();
  assert.deepEqual(fed, []); const m = JSON.parse(sent.at(-1).slice(6)); assert.deepEqual([m.age, m.v.road], [null, [A, B]]);
});
test('the road goes only to those who asked for it, and nobody else has it looked up', async () => {
  const live = createLive(), page = more => { const p = { sent: [] }; live.stream({ writeHead() {}, on: (_, f) => { p.closed = f; }, write: s => p.sent.push(JSON.parse(s.slice(s.indexOf('data: ') + 6)).v), end: () => p.closed() }, 1, 1, () => true, {}, more); return p; }, rest = () => new Promise(r => setTimeout(r, 300));
  const app = page(false); assert.equal(live.wanted(), false); assert.equal(live.open(), 1);
  const web = page(true); assert.equal(live.wanted(), true);
  live.attach(1, 'road', [A, B]); await rest(); assert.deepEqual(web.sent.at(-1), { road: [A, B] }); assert.equal(app.sent.length, 1);
  live.take(1, 'speed', 50); live.attach(1, 'road', [B, C]); await rest(); assert.deepEqual(web.sent.at(-1), { speed: 50, road: [B, C] }); assert.deepEqual(app.sent.at(-1), { speed: 50 });
  assert.deepEqual(page(false).sent, [{ speed: 50 }]); assert.deepEqual(page(true).sent, [{ speed: 50, road: [B, C] }]);
  web.closed(); live.close();
});
