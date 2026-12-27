// The documentation must tell the truth: every answer of the sandbox fits its description, and nothing is left out.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
process.env.POW_BITS = '4';
const { default: openapi, ERRORS } = await import('../openapi.js'), { default: createSandbox, LOGIN } = await import('../sandbox.js'), { AuthError } = await import('../auth.js');

const spec = openapi('en', '0'), sandbox = createSandbox('0');
const server = http.createServer(async (req, res) => {
  const send = (code, body, type = 'application/json', cache = '', extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...extra }); res.end(body); };
  try { await (await sandbox.api()).handle(req, res, new URL(req.url, 'http://x'), { local: true, ip: '127.0.0.1', send, headers: {} }); } catch (e) { if (!(e instanceof AuthError)) console.error(e); send(e.status ?? 500, JSON.stringify({ error: e.message, ...e.extra })); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`; let cookie = '';
after(() => { sandbox.close(); server.closeAllConnections(); server.close(); });
const ask = (method, path, body, headers = {}) => fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { origin: base, 'content-type': 'application/json' }), ...headers }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
async function signIn() {
  const { challenge, bits } = await (await ask('POST', '/api/challenge', { name: LOGIN.name })).json(); let n = 0;
  while (createHash('sha256').update(`${challenge}:${n}`).digest().readUInt32BE(0) >>> (32 - bits)) n++;
  const r = await ask('POST', '/api/login', { ...LOGIN, challenge, nonce: String(n) }); cookie = r.headers.get('set-cookie').split(';')[0]; return r;
}

// What does not fit, as a list of sentences. Stricter than OpenAPI: a value nobody described is a mistake too.
const kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
function wrong(s, v, at = '') {
  if (s.$ref) return wrong(spec.components.schemas[s.$ref.split('/').at(-1)], v, at);
  if (s.anyOf) { const l = s.anyOf.map(x => wrong(x, v, at)); return l.some(x => !x.length) ? [] : l[0]; }
  if (!s.type) return [];
  const k = kind(v), types = [s.type].flat(); if (!types.includes(k) && !(k === 'integer' && types.includes('number'))) return [`${at} is ${k}, not ${types}`];
  if (v === null) return []; if (s.enum && !s.enum.includes(v)) return [`${at} is ${v}`];
  if (s.format === 'date-time' && new Date(v).toISOString() !== v) return [`${at} is no time`];
  if (k === 'array') return s.prefixItems ? v.length === s.prefixItems.length ? v.flatMap((x, i) => wrong(s.prefixItems[i], x, `${at}[${i}]`)) : [`${at} has ${v.length} values`] : v.flatMap(x => wrong(s.items, x, at + '[]'));
  if (k === 'object') return [...(s.required ?? []).filter(n => !(n in v)).map(n => `${at}.${n} is missing`), ...Object.keys(v).filter(n => !(n in s.properties)).map(n => `${at}.${n} is not described`), ...Object.entries(v).filter(([n]) => n in s.properties).flatMap(([n, x]) => wrong(s.properties[n], x, `${at}.${n}`))];
  return [];
}
const fits = (schema, v, name) => assert.deepEqual([...new Set(wrong(schema, v))], [], name);
const answer = (path, method = 'get') => spec.paths[path][method].responses[200].content['application/json'].schema;

test('every answer of the sandbox is as described', async () => {
  assert.equal((await ask('GET', '/api/status')).status, 401);
  fits(answer('/api/login', 'post'), await (await signIn()).json(), 'login');
  const newest = async k => (await (await ask('GET', `/api/${k}?size=5`)).json()).items.find(x => x.to !== null).id;
  const ids = { drives: await newest('drives'), charges: await newest('charges'), parking: await newest('parking') };
  const put = async (path, body) => (await ask('POST', path, body)).json();
  ids.cost = ids.charges; ids.cockpits = (await put('/api/cockpits', spec.paths['/api/cockpits'].post.requestBody.content['application/json'].example)).id; ids.places = (await put('/api/places', spec.paths['/api/places'].post.requestBody.content['application/json'].example)).at(0).id;
  const all = Object.entries(spec.paths).flatMap(([p, l]) => Object.entries(l).map(([m, o]) => [p, m, o])), order = m => ['get', 'post', 'delete'].indexOf(m); let n = 0;
  for (const [path, method, o] of all.sort((a, b) => order(a[1]) - order(b[1]))) {
    const at = path.replace(/\{\w+\}/, ids[path.split('/')[2]] ?? 1), content = o.responses[200].content;
    if (o['x-sandbox'] === false) { const r = await ask(method.toUpperCase(), at); assert.deepEqual([r.status, (await r.json()).error], [403, 'sandbox'], path); continue; }
    if (['/api/login', '/api/logout', '/api/live'].includes(path)) continue;
    const r = await ask(method.toUpperCase(), at, o.requestBody?.content['application/json'].example); assert.equal(r.status, 200, `${method} ${at}`); n++;
    if (content['application/json']) fits(content['application/json'].schema, await r.json(), `${method} ${at}`); else assert.equal(r.headers.get('content-type'), Object.keys(content)[0]);
  }
  assert.ok(n > 30);
});

test('lists by period, by days and in parts', async () => {
  for (const k of ['drives', 'charges', 'parking', 'stats', 'routes']) for (const p of ['period=day', 'period=7d', 'period=month', 'period=year', 'from=2020-01-01&to=2020-01-31', ...(k === 'stats' || k === 'routes' ? [] : ['before=30', 'at=3&size=5'])]) {
    const r = await ask('GET', `/api/${k}?${p}`, null, { 'x-time-zone': 'Asia/Shanghai' }); assert.equal(r.status, 200); fits(answer('/api/' + k), await r.json(), `${k} ${p}`);
  }
});

test('the live stream is as described', async () => {
  const stop = new AbortController(), r = await fetch(base + '/api/live', { headers: { cookie }, signal: stop.signal }); let s = '';
  for await (const x of r.body) { s += Buffer.from(x); if (s.includes('\n\n')) break; } stop.abort();
  const frame = JSON.parse(/^data: (.*)$/m.exec(s)[1]); fits({ $ref: '#/Frame' }, frame, 'live'); assert.equal(frame.v.display_name, 'Demo');
});

test('the invented car drives and is recorded', async () => {
  const was = (await (await ask('GET', '/api/status')).json()); assert.equal(was.state, 'parked');
  for (let i = 0; i < 45; i++) { const s = await (await ask('GET', '/api/status')).json(); if (s.state === 'driving') { fits(answer('/api/status'), s, 'status'); fits(answer('/api/cockpit'), await (await ask('GET', '/api/cockpit')).json(), 'cockpit'); return; } await new Promise(ok => setTimeout(ok, 1000)); }
  assert.fail('it never drove off');
});

test('all error codes and all addresses are described', () => {
  const source = n => readFileSync(new URL('../' + n, import.meta.url), 'utf8'), codes = l => new Set(l.flatMap(n => [...source(n).matchAll(/(?:AuthError|Problem)\('(\w+)'/g)].map(m => m[1])));
  // These are the outcome of a job and stand in its `error`, not in an answer.
  const jobs = ['other', 'stopped', 'other_car', 'bad_file'];
  assert.deepEqual([...codes(['server.js', 'api.js', 'auth.js', 'places.js', 'database.js', 'dbtool.js', 'source/index.js'])].filter(c => !ERRORS[c] && !jobs.includes(c)), []);
  const known = new Set(Object.entries(spec.paths).flatMap(([p, l]) => Object.keys(l).map(m => `${m.toUpperCase()} ${p.split('/').slice(2, p.startsWith('/api/db') ? 4 : 3).join('/')}`)));
  for (const [, m, n] of source('api.js').matchAll(/'(GET|POST|DELETE) (\w+)'/g)) assert.ok(known.has(`${m} ${n}`), `${m} ${n}`);
  for (const [, m, n] of source('database.js').matchAll(/case '(GET|POST|DELETE) (\w*)'/g)) assert.ok(known.has(`${m} db${n && '/' + n}`), `${m} db/${n}`);
});

test('every reference leads somewhere, in all languages', () => {
  for (const lang of ['en', 'de', 'zh']) { const s = openapi(lang, '0'); for (const [, n] of JSON.stringify(s).matchAll(/#\/components\/schemas\/(\w+)/g)) assert.ok(s.components.schemas[n], n); assert.ok(!JSON.stringify(s).includes(' | ')); }
  assert.notEqual(openapi('de', '0').info.description, openapi('zh', '0').info.description);
});
