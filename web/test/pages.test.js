// The parts of the pages that work without a browser.
process.env.TZ = 'Europe/Paris';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import texts from '../src/i18n.js';
import { decimalText, numberOf } from '../src/decimal.js';
import { dayKey, hourOfDay, moved, offsetText, setZone, summer, zone } from '../src/zone.js';
import { scale, timeMarks } from '../src/chart.js';
import { merged } from '../src/layouts.js';
import { mapsLink, vias } from '../src/gmaps.js';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [p + k]).sort();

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

test('a layout changed on two devices keeps both changes', () => {
  const d = { bar: true, l: [1], p: [2], s: null }, orig = { name: 'A', data: d }, car = { name: 'A', data: { ...d, l: [9] } }, phone = { name: 'B', data: { ...d, p: [7] } };
  assert.deepEqual(merged(car, orig, phone), { name: 'B', data: { bar: true, l: [9], p: [7], s: null } });
  assert.deepEqual(merged({ name: 'C', data: { ...d, l: [9], p: null } }, orig, phone), { name: 'C', data: { bar: true, l: [9], p: [7], s: null } });
  assert.deepEqual(merged({ name: 'A', data: { ...d, p: null } }, orig, orig).data.p, null);
});

test('a drive as a link to Google Maps: few points, in order, where it bends', () => {
  const at = (lat, lon) => ({ lat, lon }), leg = (a, b) => Array.from({ length: 50 }, (_, i) => at(a.lat + (b.lat - a.lat) * i / 50, a.lon + (b.lon - a.lon) * i / 50));
  const c = [at(48, 11), at(48.1, 11), at(48.1, 11.2), at(48.3, 11.2), at(48.3, 11.5)], way = [...leg(c[0], c[1]), ...leg(c[1], c[2]), ...leg(c[2], c[3]), ...leg(c[3], c[4]), c[4]];
  assert.deepEqual(vias(way, 9).map(x => [x.lat.toFixed(3), x.lon.toFixed(3)]), [['48.100', '11.000'], ['48.100', '11.200'], ['48.300', '11.200']]); assert.equal(vias(way, 2).length, 2);
  assert.equal(vias([...way, ...way.toReversed()], 9).length, 7); // there and back
  assert.equal(mapsLink(leg(c[0], c[1]), 9), 'https://www.google.com/maps/dir/?api=1&origin=48.00000,11.00000&destination=48.09800,11.00000&travelmode=driving');
  const u = new URL(mapsLink([{ lat: null, lon: null }, ...way], 9)); assert.equal(u.searchParams.get('waypoints').split('|').length, 3); assert.ok(u.href.length < 2048);
  assert.equal(mapsLink([], 9), null); assert.equal(mapsLink([c[0], { lat: null, lon: null }], 9), null);
});

test('all languages have the same texts', () => {
  for (const l of Object.keys(texts)) assert.deepEqual(keys(texts[l]), keys(texts.en), l);
});

test('every widget style has a name', () => {
  const s = read('../src/widgets.js'), styles = [...s.slice(s.indexOf('export const TYPES')).matchAll(/^    ([a-z]+): /gm)].map(x => x[1]);
  assert.ok(styles.length > 100);
  assert.deepEqual([...new Set(styles)].filter(k => !texts.en.cw.styles[k]), []);
});

test('decimal numbers: a comma in German, a point in English and Chinese, and both are understood', () => {
  assert.deepEqual(['de-DE', 'en-GB', 'zh-CN'].map(l => decimalText(.39, l)), ['0,39', '0.39', '0.39']); assert.equal(decimalText(1234.5, 'de-DE'), '1234,5');
  assert.deepEqual([decimalText(0, 'de-DE'), decimalText(null, 'de-DE'), decimalText(undefined, 'de-DE')], ['0', '', '']);
  assert.deepEqual(['0,39', '0.39', ' 12 ', '', '1.234,5'].map(numberOf), [.39, .39, 12, null, '1.234,5']);
});
