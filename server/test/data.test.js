// Sentry Mode, simplified tracks and live values (sentry.js, track.js, live.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import createSentry, { covered, watching } from '../sentry.js';
import { simplify } from '../track.js';
import createLive from '../live.js';
const MIN = 60e3;

test('Sentry Mode: unknown stays unknown', () => {
  assert.equal(watching({ state: 'online', sentry_mode: true }, true), true);
  assert.equal(watching({ state: 'online', sentry_mode: true }, false), null);
  assert.equal(watching({ state: 'offline', sentry_mode: true }, true), null);
  assert.equal(watching({ state: 'asleep', sentry_mode: true }, true), false);
  assert.equal(watching({ state: 'online' }, true), null);
});
test('Sentry Mode: short gaps are closed, long ones are not', () => {
  const s = createSentry(':memory:'), t = 1e12;
  s.note(1, true, t); s.note(1, true, t + MIN); s.note(1, null, t + MIN); s.note(1, true, t + 4 * MIN);
  assert.equal(covered(s.between(1, t, t + 9 * MIN).on, t, t + 9 * MIN), 4 * MIN);
  s.note(1, null, t + 4 * MIN); s.note(1, true, t + 30 * MIN); s.note(1, false, t + 31 * MIN); s.note(1, false, t + 32 * MIN);
  const r = s.between(1, t, t + 60 * MIN);
  assert.equal(covered(r.on, t, t + 60 * MIN), 5 * MIN);
  assert.equal(covered(r.known, t, t + 60 * MIN), 6 * MIN);
  assert.equal(s.since(1), null);
});
test('covered counts only the part inside', () => {
  assert.equal(covered([[0, 10], [20, 30]], 5, 25), 10);
  assert.equal(covered([], 0, 10), 0);
});
test('routes keep their corners', () => {
  const line = Array.from({ length: 50 }, (_, i) => [50 + i / 1000, 8]), corner = [...line, ...Array.from({ length: 50 }, (_, i) => [50.049, 8 + (i + 1) / 1000])];
  assert.equal(simplify(line, 10).length, 2);
  assert.deepEqual(simplify(corner, 10), [corner[0], [50.049, 8], corner.at(-1)]);
});
test('many open pages: the oldest one makes room instead of the newest being refused', () => {
  const l = createLive(), opened = [];
  const page = user => { const r = { writableLength: 0, ended: false, on(_, f) { this.closed = f; }, writeHead() {}, write() {}, end() { this.ended = true; this.closed?.(); } }; opened.push(r); return l.stream(r, 1, user, () => true, {}); };
  for (let i = 0; i < 22; i++) assert.equal(page('a'), true);
  assert.equal(page('b'), true); assert.deepEqual(opened.map(r => r.ended).flatMap((e, i) => e ? [i] : []), [0, 1]);
  opened.forEach(r => r.end());
});
