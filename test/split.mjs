// The pages and the server in two containers (docker-compose.split.yml). Runs in a container after stack.mjs, on the same data.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
const HOME = 'localhost:24080';
function ask(method, path, { to = 'web', body, headers = {}, until, raw } = {}) {
  return new Promise((ok, no) => {
    const h = { host: HOME, ...(method !== 'GET' && { origin: `http://${headers.host ?? HOME}`, 'content-type': raw ? 'application/octet-stream' : 'application/json' }), ...headers }, t = Date.now();
    const req = http.request({ host: to, port: 8080, method, path, headers: h, timeout: 15000 }, res => {
      const l = []; res.on('data', c => { l.push(c); if (until?.test(Buffer.concat(l))) { res.destroy(); ok({ res, text: Buffer.concat(l).toString(), ms: Date.now() - t }); } });
      res.on('end', () => ok({ res, text: Buffer.concat(l).toString(), ms: Date.now() - t }));
    });
    req.on('error', no); req.on('timeout', () => req.destroy(new Error('too slow ' + path))); req.end(raw ?? (body && JSON.stringify(body)));
  });
}
let cookie;
test('the pages come from the one, the answers from the other', async () => {
  for (const p of ['/', '/docs', '/docs/', '/help', '/help/', '/app.webmanifest']) { const { res } = await ask('GET', p); assert.equal(res.statusCode, 200, p); assert.equal(res.headers['cache-control'], 'no-cache'); assert.match(res.headers['content-security-policy'], /^default-src 'self'/); }
  const { text } = await ask('GET', '/'), [asset] = /\/assets\/[\w-]+\.js/.exec(text), { res } = await ask('GET', asset); assert.match(res.headers['cache-control'], /immutable/); assert.match(res.headers['content-type'], /^text\/javascript/);
  assert.equal((await ask('GET', '/nothing')).res.statusCode, 404); assert.equal((await ask('GET', '/', { to: 'webapp' })).res.statusCode, 404);
  const s = await ask('GET', '/api/v1/setup'); assert.equal(JSON.parse(s.text).needed, false); assert.equal(s.res.rawHeaders.filter(h => h.toLowerCase() === 'content-security-policy').length, 1);
});
test('the server still decides about names and https', async () => {
  assert.equal((await ask('GET', '/api/v1/setup', { headers: { host: 'evil.example' } })).res.statusCode, 421);
  const from = proto => ({ headers: { host: 'car.example.com', 'x-forwarded-proto': proto, 'x-forwarded-for': '203.0.113.9' } });
  for (const p of ['/', '/api/v1/setup']) { const { res } = await ask('GET', p, from('http')); assert.deepEqual([res.statusCode, res.headers.location], [308, 'https://car.example.com' + p]); }
  for (const p of ['/', '/api/v1/setup']) { const { res } = await ask('GET', p, from('https')); assert.deepEqual([res.statusCode, res.headers['strict-transport-security']], [200, 'max-age=31536000'], p); }
});
test('signing in, statistics, live values and uploads pass through', async () => {
  const c = JSON.parse((await ask('POST', '/api/v1/challenge', { body: { name: 'demo' } })).text); let n = 0; while (createHash('sha256').update(`${c.challenge}:${n}`).digest().readUInt32BE(0) >>> (32 - c.bits)) n++;
  const r = await ask('POST', '/api/v1/login', { body: { name: 'demo', password: 'demo-only', challenge: c.challenge, nonce: String(n) } }); assert.equal(r.res.statusCode, 200, r.text); cookie = r.res.headers['set-cookie'][0].split(';')[0];
  assert.ok(JSON.parse((await ask('GET', '/api/v1/stats?period=all', { headers: { cookie } })).text).drives > 50);
  assert.ok((await ask('GET', '/api/v1/live', { headers: { cookie }, until: /^data: /m })).ms < 5000);
  const up = JSON.parse((await ask('POST', '/api/v1/db/upload', { headers: { cookie }, body: { size: 9e6 } })).text), part = Buffer.alloc(up.part);
  const got = await ask('POST', `/api/v1/db/part?id=${up.id}&at=0`, { headers: { cookie, 'content-length': part.length }, raw: part }); assert.equal(got.res.statusCode, 200, got.text);
});
