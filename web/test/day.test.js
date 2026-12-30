// The last 24 hours, as the car page and the Cockpit show them.
process.env.TZ = 'UTC';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATES, dayOf } from '../src/day.js';

const H = 36e5, now = Date.UTC(2026, 5, 10, 12), ago = h => now - h * H;
const round = l => l.map(([k, a, b]) => [k, +(a * 24).toFixed(3), +(b * 24).toFixed(3)]);

test('a drive or a charge lies on top of the state of the connection', () => {
  const { list, sum } = dayOf({ now, day: [['asleep', ago(24), ago(12)], ['online', ago(12), now], ['driving', ago(10), ago(9)], ['charging', ago(9), ago(6)]] }, now);
  assert.deepEqual(round(list), [['asleep', 0, 12], ['online', 12, 14], ['driving', 14, 15], ['charging', 15, 18], ['online', 18, 24]]);
  assert.deepEqual(STATES.map(k => Math.round(sum[k] * 24)), [1, 3, 8, 12, 0]);
});

test('times without a record stay empty, and unknown states are left out', () => {
  const { list, sum } = dayOf({ now, day: [['online', ago(20), ago(18)], ['online', ago(10), ago(9)], ['constructor', ago(5), ago(4)]] }, now);
  assert.deepEqual(round(list), [['online', 4, 6], ['online', 14, 15]]); assert.equal(Math.round(sum.online * 24), 3);
  assert.deepEqual(dayOf({}, now).list, []);
});

test('what was going on at the last answer goes on until now, and what is over moves to the left', () => {
  const { list } = dayOf({ now, day: [['driving', ago(24), ago(22)], ['asleep', ago(2), now]] }, now + H);
  assert.deepEqual(round(list), [['driving', 0, 1], ['asleep', 21, 24]]);
});
