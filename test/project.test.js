// Things that belong together in different parts of the project. Run it with: node --test test/project.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import texts from '../web/src/i18n.js';
import * as a from '../server/geo.js';
import * as b from '../web/src/geo.js';
import { ROOT } from '../contract/openapi.js';
import { text } from '../contract/build.js';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), json = f => JSON.parse(read(f));

// bad_request only answers requests that the pages never send.
test('every error of the server has a text', () => {
  const all = ['auth', 'places', 'database', 'source/index'].map(f => read(`../server/${f}.js`)).join('') + read('../server/dbtool.js').replaceAll('Problem(', 'AuthError('), codes = [...all.matchAll(/AuthError\((?:[^;'"]*\? )?'([a-z_]+)'/g), ...all.matchAll(/'(source_[a-z_]+)'/g)].map(x => x[1]);
  assert.ok(codes.includes('source_login') && codes.includes('no_space'));
  assert.deepEqual([...new Set(codes)].filter(c => c !== 'bad_request' && !texts.en.err[c]), []);
});
test('the version is the same everywhere', () => {
  const { version } = json('../server/package.json'); for (const f of ['../web/package.json', '../web/package-lock.json']) assert.equal(json(f).version, version, f);
  for (const f of ['docker-compose.yml', 'docker-compose.split.yml', 'test/compose.yml', 'demo/compose.yml']) for (const [, v] of read(`../${f}`).matchAll(/image: nikolane[a-z-]*:(\S+)/g)) assert.equal(v, version, f);
});
// Only source/ knows where the data comes from, and only its Owner API part talks to Tesla.
test('the rest of the app does not know the source', () => {
  for (const f of ['recorder', 'queries', 'live', 'sentry', 'places', 'database', 'dbtool', 'api', 'sandbox', 'auth']) assert.doesNotMatch(read(`../server/${f}.js`), /teslamotors|tesla\.(com|cn)|vehicle_data|source\/(owner|fleet|stream|tesla|http)/, f);
  assert.equal(json('../server/package.json').dependencies, undefined);
});
test('no command and no wake-up is ever sent to the car', () => {
  const s = ['index', 'owner', 'fleet', 'stream', 'tesla', 'http', 'fields'].map(f => read(`../server/source/${f}.js`)).join('\n'); assert.doesNotMatch(s, /wake_up|\/command/); assert.equal(s.match(/method: 'POST'/g).length, 1); // for the token
});
test('logo and icons are those of the brand guide', () => {
  const same = (a, b) => assert.ok(readFileSync(new URL(a, import.meta.url)).equals(readFileSync(new URL(`../docs/brand/nikolane/${b}`, import.meta.url))), a);
  for (const f of ['app.svg', 'favicon.svg', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'apple-touch-icon.png', 'app-192.png', 'app-512.png', 'maskable-512.png']) same(`../web/public/${f}`, `icons/${f}`);
  for (const f of ['lockup-light.svg', 'mark-light.svg']) same(`../web/src/brand/${f}`, `svg/${f}`);
  for (const x of JSON.parse(read('../web/public/app.webmanifest')).icons) assert.ok(read(`../web/public${x.src}`).length);
});
test('the project stands on its own: no other data logger is named, needed or fetched', () => {
  const skip = new Set(['node_modules', 'dist', '.git']), found = [], names = new RegExp([['tesla', 'mate'], ['mq', 'tt'], ['graf', 'ana']].map(p => p.join('[ _-]?')).join('|'), 'i');
  const walk = d => { for (const f of readdirSync(d, { withFileTypes: true })) { if (skip.has(f.name)) continue; const p = d + '/' + f.name; if (names.test(f.name)) found.push(p); if (f.isDirectory()) walk(p); else if (/\.(js|mjs|json|md|yml|sh|css|html|svg|example|txt)$/.test(f.name) && names.test(readFileSync(p, 'utf8'))) found.push(p); } };
  walk(new URL('..', import.meta.url).pathname.replace(/\/$/, '')); assert.deepEqual(found, []);
});
test('license, name and logo are described where people look', () => {
  for (const p of ['server', 'web', 'contract']) assert.equal(json(`../${p}/package.json`).license, 'AGPL-3.0-or-later'); assert.match(read('../LICENSE'), /GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3/);
  for (const f of ['../README.md', '../README.zh.md', '../README.de.md']) { const s = read(f); for (const x of ['AGPL-3.0-or-later', '(LICENSE)', '(TRADEMARKS.md)', 'Copyright (C) 2026 Nikolane']) assert.ok(s.includes(x), `${f}: ${x}`); }
  assert.match(read('../web/public/licenses.txt'), /Affero[\s\S]*Leaflet/); const s = read('../TRADEMARKS.md');
  for (const f of readdirSync(new URL('../web/public', import.meta.url)).filter(f => /\.(png|svg)$/.test(f))) assert.ok(s.includes('`' + f + '`') || s.includes('`' + f.replace(/-?\d+(?=\.png)/, '-*') + '`'), f);
});

/* server, pages and contract stay apart */
const files = d => readdirSync(new URL(d, import.meta.url), { recursive: true }).filter(f => /\.(m?js|html)$/.test(f) && !/^(node_modules|dist)\//.test(f));
test('server and pages do not use files of each other, only the server uses the contract', () => {
  const used = d => files(d).flatMap(f => [...read(d + f).matchAll(/(?:from |import\(|new URL\()'(\.[^']*)'/g)].map(m => [f, new URL(m[1], new URL(d + f, import.meta.url)).pathname]));
  const at = d => new URL(d, import.meta.url).pathname, SERVER = at('../server/'), WEB = at('../web/'), CONTRACT = at('../contract/');
  assert.deepEqual(used('../web/').filter(([, p]) => !p.startsWith(WEB)), []); assert.deepEqual(used('../server/').filter(([, p]) => !p.startsWith(SERVER) && !p.startsWith(CONTRACT)), []);
});
test('openapi.json is made from the contract as it is now: node contract/build.js', () => assert.ok(read('../contract/openapi.json') === text));
test('the pages ask for the version of the contract', () => {
  for (const f of files('../web/')) if (!f.startsWith('test/')) for (const [all, rest] of read('../web/' + f).matchAll(/['"`]\/(?:sandbox\/)?api(\/[^'"`]*)/g)) assert.ok(('/api' + rest + '/').startsWith(ROOT), `${f}: ${all}`);
});
test('nginx gives the pages the same headers as the server', () => {
  const s = read('../server/server.js'), of = [...s.slice(s.indexOf('const HEADERS'), s.indexOf('// The address failed')).matchAll(/^  '([\w-]+)': (['"])(.*?)\2,/gm)].map(m => [m[1], m[3]]); assert.equal(of.length, 6);
  for (const [k, v] of of) assert.ok(read('../web/nginx.conf').includes(`add_header ${k} "${v}" always;`), k);
});
test('both copies of the geometry agree', () => {
  const line = [[48.8, 2.3], [48.8, 2.4], [48.9, 2.4], [48.8, 2.4], [48.8, 2.35]]; assert.equal(a.metres(line[0], line[2]), b.metres(line[0], line[2]));
  for (let i = 0; i < 200; i++) { const at = [48.78 + (i % 14) * .01, 2.28 + (i % 15) * .01]; for (const from of [0, 2, 9]) assert.deepEqual(a.onward(line, at, from), b.onward(line, at, from)); }
});
