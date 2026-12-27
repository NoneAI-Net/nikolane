// Things that belong together in different files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import texts from '../web/src/i18n.js';
import { decimalText, numberOf } from '../web/src/decimal.js';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [p + k]).sort();

test('all languages have the same texts', () => {
  for (const l of Object.keys(texts)) assert.deepEqual(keys(texts[l]), keys(texts.en), l);
});
test('every widget style has a name', () => {
  const s = read('../web/src/widgets.js'), styles = [...s.slice(s.indexOf('export const TYPES')).matchAll(/^    ([a-z]+): /gm)].map(x => x[1]);
  assert.ok(styles.length > 100);
  assert.deepEqual([...new Set(styles)].filter(k => !texts.en.cw.styles[k]), []);
});
// bad_request only answers requests that the pages never send.
test('every error of the server has a text', () => {
  const all = ['auth', 'places', 'database', 'source/index'].map(f => read(`../${f}.js`)).join('') + read('../dbtool.js').replaceAll('Problem(', 'AuthError('), codes = [...all.matchAll(/AuthError\((?:[^;'"]*\? )?'([a-z_]+)'/g), ...all.matchAll(/'(source_[a-z_]+)'/g)].map(x => x[1]);
  assert.ok(codes.includes('source_login') && codes.includes('no_space'));
  assert.deepEqual([...new Set(codes)].filter(c => c !== 'bad_request' && !texts.en.err[c]), []);
});
test('the version is the same everywhere', () => {
  const { version } = JSON.parse(read('../package.json'));
  assert.equal(JSON.parse(read('../package-lock.json')).version, version);
  for (const f of ['docker-compose.yml', 'test/compose.yml', 'demo/compose.yml']) assert.match(read(`../../${f}`), new RegExp(`image: nikolane:${version.replaceAll('.', '\\.')}\n`));
});
// Only source/ knows where the data comes from, and only its Owner API part talks to Tesla.
test('the rest of the app does not know the source', () => {
  for (const f of ['recorder', 'queries', 'live', 'sentry', 'places', 'database', 'dbtool', 'api', 'sandbox', 'auth']) assert.doesNotMatch(read(`../${f}.js`), /teslamotors|tesla\.(com|cn)|vehicle_data|source\/(owner|fleet|stream|tesla|http)/, f);
  assert.equal(JSON.parse(read('../package.json')).dependencies, undefined);
});
test('no command and no wake-up is ever sent to the car', () => {
  const s = ['index', 'owner', 'fleet', 'stream', 'tesla', 'http', 'fields'].map(f => read(`../source/${f}.js`)).join('\n'); assert.doesNotMatch(s, /wake_up|\/command/); assert.equal(s.match(/method: 'POST'/g).length, 1); // for the token
});
test('logo and icons are those of the brand guide', () => {
  const same = (a, b) => assert.ok(readFileSync(new URL(a, import.meta.url)).equals(readFileSync(new URL(`../../docs/brand/nikolane/${b}`, import.meta.url))), a);
  for (const f of ['app.svg', 'favicon.svg', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'apple-touch-icon.png', 'app-192.png', 'app-512.png', 'maskable-512.png']) same(`../web/public/${f}`, `icons/${f}`);
  for (const f of ['lockup-light.svg', 'mark-light.svg']) same(`../web/src/brand/${f}`, `svg/${f}`);
  for (const x of JSON.parse(read('../web/public/app.webmanifest')).icons) assert.ok(read(`../web/public${x.src}`).length);
});
test('decimal numbers: a comma in German, a point in English and Chinese, and both are understood', () => {
  assert.deepEqual(['de-DE', 'en-GB', 'zh-CN'].map(l => decimalText(.39, l)), ['0,39', '0.39', '0.39']); assert.equal(decimalText(1234.5, 'de-DE'), '1234,5');
  assert.deepEqual([decimalText(0, 'de-DE'), decimalText(null, 'de-DE'), decimalText(undefined, 'de-DE')], ['0', '', '']);
  assert.deepEqual(['0,39', '0.39', ' 12 ', '', '1.234,5'].map(numberOf), [.39, .39, 12, null, '1.234,5']);
});
test('the project stands on its own: no other data logger is named, needed or fetched', () => {
  const skip = new Set(['node_modules', 'dist', '.git']), found = [], names = new RegExp([['tesla', 'mate'], ['mq', 'tt'], ['graf', 'ana']].map(p => p.join('[ _-]?')).join('|'), 'i');
  const walk = d => { for (const f of readdirSync(d, { withFileTypes: true })) { if (skip.has(f.name)) continue; const p = d + '/' + f.name; if (names.test(f.name)) found.push(p); if (f.isDirectory()) walk(p); else if (/\.(js|mjs|json|md|yml|sh|css|html|svg|example|txt)$/.test(f.name) && names.test(readFileSync(p, 'utf8'))) found.push(p); } };
  walk(new URL('../..', import.meta.url).pathname.replace(/\/$/, '')); assert.deepEqual(found, []);
});
test('license, name and logo are described where people look', () => {
  assert.equal(JSON.parse(read('../package.json')).license, 'AGPL-3.0-or-later'); assert.match(read('../../LICENSE'), /GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3/);
  for (const f of ['../../README.md', '../../README.zh.md', '../../README.de.md']) { const s = read(f); for (const x of ['AGPL-3.0-or-later', '(LICENSE)', '(TRADEMARKS.md)', 'Copyright (C) 2026 Nikolane']) assert.ok(s.includes(x), `${f}: ${x}`); }
  assert.match(read('../web/public/licenses.txt'), /Affero[\s\S]*Leaflet/); const s = read('../../TRADEMARKS.md');
  for (const f of readdirSync(new URL('../web/public', import.meta.url)).filter(f => /\.(png|svg)$/.test(f))) assert.ok(s.includes('`' + f + '`') || s.includes('`' + f.replace(/-?\d+(?=\.png)/, '-*') + '`'), f);
});
