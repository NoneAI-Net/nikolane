// The parts of the pages that work without a browser.
process.env.TZ = 'Europe/Paris';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import texts from '../src/i18n.js';
import { decimalText, numberOf } from '../src/decimal.js';
import { dayKey, hourOfDay, moved, offsetText, setZone, summer, zone } from '../src/zone.js';
import { holes, pieces, scale, timeMarks } from '../src/chart.js';
import { CHARGE, DEFAULT, GRID, SCREENS, SIMPLE, initialStyle, merged, minOf, widgetGroups } from '../src/layouts.js';
import { mapsLink, vias } from '../src/gmaps.js';
import { guide, source } from '../markdown.js';
import { inflateRawSync } from 'node:zlib';
import xlsx, { serial } from '../src/xlsx.js';
import { fileName, listBook, statBook, whole } from '../src/export.js';
import { folds, tree } from '../src/json.js';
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

test('a curve is broken where nothing was recorded', () => {
  const M = 60000, line = l => l.map(m => [m * M, 1]), sizes = l => l.map(p => p.length), l = line([0, 1, 2, 10, 11]);
  assert.deepEqual(sizes(pieces(l, 5 * M)), [3, 2]); assert.deepEqual(sizes(pieces(l, Infinity)), [5]);
  const missing = holes(l.map(p => p[0]), 5 * M); assert.deepEqual(missing, [[2 * M, 10 * M]]);
  // One value per stretch of road: the line breaks only where a hole of the recording lies between two of them.
  assert.deepEqual(sizes(pieces(line([0, 2, 10, 11]), Infinity, missing)), [2, 2]); assert.deepEqual(sizes(pieces(line([0, 1, 2]), Infinity, missing)), [3]);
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

test('the widgets of the built-in layouts fit their grid and never overlap', () => {
  for (const d of [DEFAULT, SIMPLE, CHARGE]) for (const k of SCREENS) d[k].forEach((a, i) => {
    const [w, h] = minOf(a.t, k); assert.ok(a.w >= w && a.h >= h && a.x + a.w <= GRID[k].cols && a.y + a.h <= GRID[k].rows, `${k} ${a.t}`);
    for (const b of d[k].slice(i + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${k} ${a.t} ${b.t}`);
  });
});

test('the page /help: both guides whole, no Markdown left over, and every link and picture leads somewhere', () => {
  for (const [name, least] of [['features', 15], ['server', 13]]) {
  const all = ['en', 'de', 'zh'].map(l => [`${name} ${l}`, guide(source(name, l)), l]), shape = g => [...g.html.matchAll(/<(h[23]|table|ol|ul|li|img|pre|blockquote)\b/g)].map(m => m[1]);
  for (const [l, g, lang] of all) {
    const ids = new Set([...g.html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])), links = [...g.html.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
    assert.ok(g.title && g.contents.length >= least && links.length > 5, l); assert.deepEqual(links.filter(x => !ids.has(x)), [], l); assert.ok(g.contents.every(c => ids.has(c.id)), l);
    assert.doesNotMatch(g.html.replace(/<[^>]+>/g, ''), /\*\*|\]\(|`|\0|\{\{|<img/, l); assert.doesNotMatch(g.html, /href="(?!#|https:|\{\{|\/help[?#"])/, l);
    for (const [, p] of g.html.matchAll(/src="\{\{([^}]+)\}\}"/g)) { assert.ok(p.startsWith(`images/${lang}/`), p); assert.ok(existsSync(new URL(`../../docs/${p}`, import.meta.url)), p); }
    assert.deepEqual(shape(g), shape(all[0][1]), l);
  }
  }
});

// The files in a ZIP archive, read by its directory at the end.
async function unzip(blob) {
  const b = Buffer.from(await blob.arrayBuffer()), end = b.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1')), files = {}; let at = b.readUInt32LE(end + 16);
  for (let i = b.readUInt16LE(end + 10); i--;) {
    const name = b.toString('utf8', at + 46, at + 46 + b.readUInt16LE(at + 28)), from = b.readUInt32LE(at + 42), start = from + 30 + b.readUInt16LE(from + 26), data = b.subarray(start, start + b.readUInt32LE(at + 20));
    files[name] = (b.readUInt16LE(at + 10) ? inflateRawSync(data) : data).toString(); at += 46 + b.readUInt16LE(at + 28);
  }
  return files;
}
const cellOf = (xml, at) => { const m = new RegExp(`<c r="${at}"[^>]*>(?:<v>|<is><t[^>]*>)([^<]*)<`).exec(xml); return m && m[1]; };

test('an Excel file: numbers and times stay values, texts are never formulas', async () => {
  // Excel counts days from 1899-12-30; the clock is that of the zone, also in summer.
  assert.equal(serial(Date.UTC(2026, 0, 1, 11), 'Europe/Paris'), 46023.5); assert.equal(serial('2026-07-01T10:00:00Z', 'Europe/Paris'), 46204.5);
  const f = await unzip(await xlsx([{ name: 'A/B', filter: true, columns: [{ title: 'Ä & <b>', type: 'text' }, { title: 'n', type: 'n1' }], rows: [['=1+1 "\u0001地点🚗', 1.5], [null, null], [['x', 'text'], [.25, 'pct']]] }, { name: 'a b', columns: [{ title: 'n', type: 'int' }], rows: [] }]));
  const one = f['xl/worksheets/sheet1.xml'];
  assert.equal(cellOf(one, 'A1'), 'Ä &#38; &#60;b&#62;'); assert.equal(cellOf(one, 'A2'), '=1+1 &#34;地点🚗'); assert.equal(cellOf(one, 'B2'), '1.5'); assert.equal(cellOf(one, 'A3'), null); assert.equal(cellOf(one, 'B4'), '0.25');
  assert.ok(!one.includes('<f>') && one.includes('<autoFilter ref="A1:B4"/>')); assert.ok(f['xl/workbook.xml'].includes('name="A B"') && f['xl/workbook.xml'].includes('name="a b 2"'));
});

test('an export has every entry of the period, in all languages', async () => {
  const day = 864e5, a = Date.UTC(2026, 5, 1), drive = i => ({ id: 200 - i, start_date: new Date(a - i * day).toISOString(), end_date: new Date(a - i * day + 18e5).toISOString(), distance: 20, duration_min: 30, speed_max: 90, outside_temp_avg: 12, from_place: 'A', to_place: null, from_lat: 48.1, from_lon: 11.5, to_lat: 0, to_lon: null, start_level: 80, end_level: 75, kwh: 3, partial: false, stops: i ? [] : [{ min: 3 }, { min: 1.5 }] });
  const every = Array.from({ length: 120 }, (_, i) => drive(i)), asked = [];
  const sum = { n: 120, km: 2400, min: 3600, max_speed: 90, longest: 20, used: 360, whkm: 150, measured: false };
  const l = await whole(async p => { asked.push(p); const before = Number(new URLSearchParams(p.split('?')[1]).get('before')), i = before ? every.findIndex(d => d.id === before) + 1 : 0; return { from: '2026-02-02', to: '2026-06-01', sum: before ? null : sum, items: every.slice(i, i + 50), more: i + 50 < 120 }; }, 'drives', 'period=all');
  assert.deepEqual(l.items.map(d => d.id), every.map(d => d.id)); assert.equal(asked.length, 3); assert.equal(l.sum, sum); assert.equal(fileName('drives', l), 'nikolane-drives-2026-02-02_2026-06-01.xlsx');
  const parked = { n: 1, min: 90, km: 2, kwh: .3, level: 1, estimated: true, asleep: 60, sentry: 0, known: 0 };
  const stay = { id: 0, from: a, to: null, min: 90, place: null, levelA: 80, levelB: 79, km: 2, kwh: .3, level: 1, asleep: 60, sentry: 0, known: 0, charges: [{ id: 1, kwh: null }], lat: 48, lon: 11 };
  const charge = { id: 1, start_date: every[0].start_date, end_date: every[0].end_date, kwh: 10, km: 65, cost: 4, start_level: 20, end_level: 60, duration_min: 30, place: 'B', peak_kw: 50, dc: true, lat: 48, lon: 11 };
  const paid = { n: 1, kwh: 10, km: 65, cost: 4, min: 30, price: .4, peak: 50, dc: 10, efficiency: 92, paid: 1 }, range = { from: l.from, to: l.to };
  for (const T of Object.values(texts)) {
    const c = { T, tz: 'Europe/Paris', currency: 'EUR', now: a }, f = await unzip(await xlsx(listBook('drives', l, c))), xml = f['xl/worksheets/sheet2.xml'];
    assert.equal(xml.match(/<row /g).length, 121); assert.equal(cellOf(xml, 'D2'), T.unknown); assert.equal(cellOf(xml, 'H2'), '150'); assert.equal(cellOf(xml, 'F2'), '30'); assert.deepEqual(['N2', 'O2', 'P2', 'Q2'].map(k => cellOf(xml, k)), ['48.1', '11.5', '0', null]); assert.deepEqual(['R2', 'R3'].map(k => cellOf(xml, k)), ['4.5', null]);
    const books = [listBook('charges', { ...range, sum: paid, completed: paid, items: [charge] }, c), listBook('parking', { ...range, sum: parked, items: [stay] }, c),
      statBook({ ...range, km: 2400, drives: 120, min: 3600, used: 360, whkm: 150, kwh: 10, chargeKm: 65, cost: 4, charges: 1, paid: 1, chargeMin: 30, bars: [1, 2], battery: { fullKm: 400, vsNew: -3 }, parked, spots: [{ ...paid, place: 'B', lat: 48, lon: 11 }], spotsTotal: 1, stays: [{ ...parked, place: null, lat: null, lon: null }], staysTotal: 1 }, ['x', 'y'], every, c)];
    for (const b of [listBook('drives', l, c), ...books]) for (const s of b) {
      assert.ok(s.name && s.columns.every(x => x.title && !/undefined|null/.test(x.title)), T.name);
      for (const r of s.rows) { assert.ok(r.length <= s.columns.length); r.forEach((v, i) => { const [x, type] = Array.isArray(v) ? v : [v, s.columns[i].type]; assert.ok(x === null || typeof x === (type === 'text' ? 'string' : 'number') || i === 2 && x === undefined, `${T.name} ${s.name} ${s.columns[i].title}: ${x}`); }); }
    }
    assert.equal(books[2].length, 5);
    for (const [b, i] of [[books[0], 1], [books[2], 3]]) assert.equal(b[i].rows[0][b[i].columns.findIndex(x => x.title.startsWith(T.kpi.gained))], 65);
  }
});

test('JSON is shown as a tree without losing or running anything', () => {
  const v = { a: [1, -2.5, { b: null }], '<b>"': '<img src=x onerror=alert(1)>', e: [], o: {}, t: true }, count = n => `${n}!`;
  const text = h => h.replace(/<span class="folded">.*?<\/span><\/span>/g, '').replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)), h = tree(v, count);
  assert.deepEqual(JSON.parse(text(h)), v); assert.doesNotMatch(h, /<img|<b>/); assert.equal(h.match(/<details/g).length, 3); assert.match(h, /3!/);
  const few = tree({ long: Array(50).fill(1), short: [1] }, count, 10); assert.equal(few.match(/data-later/g).length, 1); assert.match(few, /50!/); assert.ok(few.length < 1500);
  assert.deepEqual([{}, [], null, 'a', [0]].map(folds), [false, false, false, false, true]);
});

test('Cockpit filters cover each widget once and the preview uses the style added for this screen', () => {
  assert.deepEqual(Object.values(widgetGroups).flat().sort(), Object.keys(texts.zh.cw.type).sort());
  assert.equal(initialStyle('drive', 'l', 'classic'), 'classic');
  for (const screen of ['p', 's']) assert.equal(initialStyle('drive', screen, 'classic'), 'compact');
  assert.equal(initialStyle('speed', 's', 'ring'), 'ring');
});
