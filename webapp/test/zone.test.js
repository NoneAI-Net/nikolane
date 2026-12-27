// Days and clocks in the zone of the person who looks, also when the clocks change.
process.env.TZ = 'Europe/Paris';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { midnight, plusDays, wall, zoneName } from '../zone.js';
import { dayKey, hourOfDay, moved, offsetText, setZone, summer, zone } from '../web/src/zone.js';
import { scale, timeMarks } from '../web/src/chart.js';
const H = 36e5, iso = t => new Date(t).toISOString(), hours = (day, z) => (midnight(plusDays(day, 1), z) - midnight(day, z)) / H;

test('only names of real zones are taken', () => {
  assert.equal(zoneName('Asia/Shanghai'), 'Asia/Shanghai'); assert.equal(zoneName('europe/berlin'), 'Europe/Berlin'); assert.ok(zoneName('UTC'));
  for (const z of ['', 'Mars/Base', '+08:00', 'a'.repeat(99), '<b>', 5, null, undefined]) assert.equal(zoneName(z), null, String(z));
});
test('a day begins at local midnight and has 23 or 25 hours when the clocks change', () => {
  assert.equal(iso(midnight('2026-01-15', 'Asia/Shanghai')), '2026-01-14T16:00:00.000Z'); assert.equal(iso(midnight('2026-07-01', 'America/New_York')), '2026-07-01T04:00:00.000Z');
  assert.deepEqual([hours('2026-03-29', 'Europe/Berlin'), hours('2026-10-25', 'Europe/Berlin'), hours('2026-03-30', 'Europe/Berlin')], [23, 25, 24]);
  assert.deepEqual([hours('2026-03-08', 'America/New_York'), hours('2026-11-01', 'America/New_York')], [23, 25]);
  assert.equal(hours('2026-04-05', 'Australia/Lord_Howe'), 24.5); // half an hour
});
test('where midnight itself is left out or comes twice', () => {
  // Chile goes forward at midnight and back at midnight, so 00:00 is missing once a year.
  const start = midnight('2025-09-07', 'America/Santiago'); assert.deepEqual([wall(start, 'America/Santiago').day, wall(start, 'America/Santiago').h], ['2025-09-07', 1]); assert.equal(wall(start - 1000, 'America/Santiago').day, '2025-09-06');
  for (const [z, day] of [['America/Santiago', '2025-04-06'], ['America/Havana', '2025-11-02'], ['Africa/Cairo', '2025-04-25'], ['Africa/Cairo', '2025-10-31']]) { const t = midnight(day, z); assert.equal(wall(t, z).day, day, z); assert.notEqual(wall(t - 1000, z).day, day, z); }
});
test('every day of two years begins right after the day before, in many zones', () => {
  for (const z of ['Europe/London', 'America/St_Johns', 'Asia/Kathmandu', 'Pacific/Chatham', 'America/Asuncion', undefined]) for (let d = '2025-01-01'; d < '2027-01-01'; d = plusDays(d, 1)) {
    const t = midnight(d, z); assert.equal(wall(t, z).day, d); assert.equal(wall(t - 1000, z).day, plusDays(d, -1));
  }
});
test('the pages show the chosen zone, or the one of the browser', () => {
  const t = Date.UTC(2026, 6, 1, 22, 30); moved(); assert.equal(zone(), 'Europe/Paris'); assert.equal(dayKey(t), '2026-07-02'); assert.equal(hourOfDay(t), .5);
  setZone('America/New_York'); assert.equal(dayKey(t), '2026-07-01'); assert.equal(hourOfDay(t), 18.5); setZone('Mars/Base'); assert.equal(zone(), 'Europe/Paris'); setZone(null); assert.equal(moved(), false);
  const winter = Date.UTC(2026, 0, 5); assert.deepEqual([offsetText('Europe/Berlin', t), offsetText('Europe/Berlin', winter)], ['GMT+2', 'GMT+1']);
  assert.deepEqual([summer('Europe/Berlin', t), summer('Europe/Berlin', winter), summer('Australia/Sydney', winter), summer('Asia/Shanghai', t)], [true, false, true, null]);
});
test('the marks of a curve hold all values and are never too close', () => {
  for (const [lo, hi, least] of [[0, 130, 0], [-80, 640, 0], [19.5, 21, 4], [512, 512, 40], [0, 0, 0]]) { const { marks } = scale(lo, hi, least); assert.ok(marks[0] <= lo && marks.at(-1) >= hi && marks.length >= 2 && marks.length <= 7, `${lo} ${hi}: ${marks}`); }
  assert.deepEqual(scale(0, 100).marks, [0, 25, 50, 75, 100]); assert.deepEqual(timeMarks(30, 6), { step: 5, marks: [0, 5, 10, 15, 20, 25, 30] });
  for (const m of [1, 7, 95, 600, 5000, 9e5]) assert.ok(timeMarks(m, 6).marks.length <= 7, String(m));
});
