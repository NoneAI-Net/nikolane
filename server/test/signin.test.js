// The sign-in at Tesla's page and its helper scripts, against an invented Tesla. Nothing here leaves the computer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import http2 from 'node:http2';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import owner, { REGIONS } from '../source/owner.js';
import createSource, { createVault } from '../source/index.js';
import { LASTS, RETURNS, answer, script } from '../source/signin.js';
import createLive from '../live.js';

const HOME = 'http://localhost:14080', AGREED = { kind: 'owner', region: 'world', agree: true };
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'nikolane-')), w = { t: 1.8e12, asked: [], fail: null, codes: new Map(), n: 0 }, live = createLive();
  // What Tesla's page does after the sign-in: it opens the return address with a code.
  w.login = (url, more = {}) => { const q = new URL(url).searchParams, code = 'code' + ++w.n; w.codes.set(code, q); return `${q.get('redirect_uri')}?` + new URLSearchParams({ code, state: q.get('state'), ...more }); };
  const ask = async (url, o = {}) => {
    const u = new URL(url), say = (status, json) => ({ status, headers: {}, json }); w.asked.push(u.host + u.pathname); if (w.fail && u.pathname.includes(w.fail[0])) { if (w.fail[1]) return say(w.fail[1], {}); throw new Error('gone'); }
    if (u.pathname === '/oauth2/v3/token') { const b = o.body, q = w.codes.get(b.code); w.codes.delete(b.code); const good = b.grant_type === 'authorization_code' && b.client_id === 'ownerapi' && q?.get('redirect_uri') === b.redirect_uri && q.get('code_challenge') === createHash('sha256').update(b.code_verifier).digest('base64url'); return good ? say(200, { access_token: 'invented-access', refresh_token: 'invented-refresh', expires_in: 28800 }) : say(400, {}); }
    return say(200, { response: u.pathname === '/api/1/products' ? [{ vin: 'INVENTEDVIN000001', id_s: '901', vehicle_id: 7, display_name: 'Nikola', state: 'asleep' }] : { state: 'asleep' } });
  };
  const m = createSource({ vault: createVault(dir), live, carId: () => null, version: '0', now: () => w.t, tools: { ask, now: () => w.t, Socket: class { close() {} } } });
  const begin = (o = {}) => { const s = m.signIn({ ...AGREED, ...o }), text = m.helper(s.id, 'mac', HOME, 'en'); return { ...s, app: /tesla='([^']+)'/.exec(text)[1] }; };
  return { w, m, begin, no: (back, code) => assert.rejects(m.signedIn({ back }), { message: code }), end: () => { m.close(); live.close(); rmSync(dir, { recursive: true }); } };
}

test('signed in with the helper or by pasting the address: connected, once', async () => {
  for (const way of ['app', 'page']) {
    const { w, m, begin, no, end } = setup(), s = begin(), q = new URL(s[way]).searchParams; assert.deepEqual([q.get('client_id'), q.get('code_challenge_method'), q.get('redirect_uri')], ['ownerapi', 'S256', RETURNS[way]]); assert.equal(m.about().connected, null);
    const back = w.login(s[way]), a = await m.signedIn({ back: ` ${back}\n` }); assert.deepEqual([a.kind, a.region, a.connected, a.cars.map(c => c.name)], ['owner', 'world', w.t, ['Nikola']]);
    assert.ok(!JSON.stringify(a).includes('invented-')); await no(back, 'signin_over'); assert.equal(m.helper(s.id, 'mac', HOME, 'en'), null); end();
  }
});
test('only a sign-in begun here counts, for ten minutes and with consent', async () => {
  const { w, m, begin, no, end } = setup(); assert.throws(() => m.signIn({ kind: 'owner' }), { message: 'no_consent' }); assert.throws(() => begin({ kind: 'fleet' }), { message: 'source_not_ready' }); assert.throws(() => begin({ region: 'moon' }), { message: 'bad_request' });
  for (const x of [undefined, 5, '', 'https://example.com/?code=1&state=2', RETURNS.app, RETURNS.app + '?code=1', RETURNS.app + '?state=1&x=' + 'y'.repeat(7000)]) await no(x, 'signin_address');
  await no(RETURNS.app + '?code=1&state=foreign', 'signin_over'); const s = begin(), back = w.login(s.app); w.t += LASTS; await no(back, 'signin_over'); assert.equal(m.helper(s.id, 'mac', HOME, 'en'), null);
  const first = begin(); for (let i = 0; i < 5; i++) begin(); await no(w.login(first.app), 'signin_over'); assert.equal(w.asked.length, 0); end(); // not more than five at a time
});
test('cancelled, refused or interrupted', async () => {
  const { w, m, begin, no, end } = setup(); let s = begin(); const state = new URL(s.app).searchParams.get('state'); await no(`${RETURNS.app}?error=login_cancelled&state=${state}`, 'signin_failed'); await no(`${RETURNS.app}?code=1&state=${state}`, 'signin_over');
  s = begin(); w.login(s.app); await no(`${RETURNS.app}?code=wrong&state=${new URL(s.app).searchParams.get('state')}`, 'signin_failed'); assert.equal(m.about().kind, null);
  s = begin(); let back = w.login(s.app); w.fail = ['token']; await no(back, 'source_unreachable'); w.fail = null; await m.signedIn({ back }); // Tesla did not get the code yet
  s = begin(); back = w.login(s.app); w.fail = ['products', 500]; await no(back, 'source_unreachable'); w.fail = null; await m.signedIn({ back }); end(); // the code is used, the tokens were kept
});
test('without replaced tools the questions really go over the network', async () => {
  const paths = [], server = http2.createServer((q, r) => { paths.push(q.url); q.resume(); q.on('end', () => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(q.url.endsWith('/token') ? { access_token: 'a', refresh_token: 'b' } : { response: [] })); }); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const real = { ...REGIONS.world }; REGIONS.world.auth = REGIONS.world.api = `http://127.0.0.1:${server.address().port}`;
  try { const box = owner.begin({}); assert.deepEqual((await owner.finish(box, `${RETURNS.app}?code=x&state=${box.state}`, { agent: 'x' })).cars, []); assert.deepEqual(paths, ['/oauth2/v3/token', '/api/1/products']); } finally { Object.assign(REGIONS.world, real); server.close(); }
});
test('a car without its number is found by its VIN; the log tells the shape of a list without cars, never a value', async () => {
  const list = async products => { const said = [], real = console.error; console.error = (...a) => said.push(a.join(' ')); try { return [(await owner.check({ token: 'invented-refresh-token-0001' }, { agent: 'x', ask: async u => ({ status: 200, headers: {}, json: u.endsWith('/token') ? { access_token: 'a', refresh_token: 'b' } : { response: products } }) })).cars, said.join()]; } finally { console.error = real; } };
  const [found, quiet] = await list([{ energy_site_id: 5 }, { vin: 'INVENTEDVIN000001', vehicle_name: 'Nikola' }]); assert.deepEqual([found.length, found[0].name, quiet], [1, 'Nikola', '']);
  const [none, said] = await list([{ energy_site_id: 'SECRET', site_name: 'SECRET' }]); assert.deepEqual(none, []); assert.match(said, /\(world\), 1 entries; energy_site_id site_name/); assert.doesNotMatch(said, /SECRET/); assert.match((await list([]))[1], /0 entries/); assert.match((await list({ cars: 'SECRET' }))[1], /no list: cars$/);
});
test('Tesla says which region the account belongs to; anything else it names is ignored', async () => {
  const { w, m, begin, end } = setup(); await m.signedIn({ back: w.login(begin().app, { issuer: 'https://auth.tesla.cn/oauth2/v3' }) }); assert.equal(m.about().region, 'china'); assert.equal(w.asked[0], 'auth.tesla.cn/oauth2/v3/token');
  w.asked.length = 0; await m.signedIn({ back: w.login(begin().app, { issuer: 'https://auth.tesla.cn.example.com/oauth2/v3' }) }); assert.equal(m.about().region, 'world'); assert.ok(w.asked.every(h => /^(auth\.tesla\.com|owner-api\.teslamotors\.com)\//.test(h)), w.asked.join()); end();
});
test('the scripts are complete and nothing can break out of their quotes', () => {
  const o = { tesla: 'https://auth.tesla.com/x?a=b%20c&d=e', nikolane: 'http://[::1]:14080', lang: 'de', seconds: 599.2 };
  for (const s of ['mac', 'linux', 'windows']) { const t = script(s, o); assert.doesNotMatch(t, /@[A-Z]+@/); assert.ok(t.includes(o.tesla) && t.includes(o.nikolane) && t.includes('600')); for (const l of ['en', 'de', 'zh', 'xx']) assert.ok(!/@[A-Z]+@/.test(script(s, { ...o, lang: l }))); if (s !== 'windows') execFileSync('sh', ['-n'], { input: t }); }
  for (const x of ["http://a'b", 'http://a"b', 'http://a$(b)', 'http://a`b', 'http://a b', 'http://a\nb']) { assert.equal(script('mac', { ...o, nikolane: x }), null); assert.equal(script('windows', { ...o, tesla: x }), null); }
  assert.equal(script('toString', o), null); assert.equal(answer('x'), null);
});
// The desktop's own programs are replaced, so nothing of this computer changes.
test('the helper for Linux brings the address back and leaves nothing behind', async () => {
  const home = mkdtempSync(join(tmpdir(), 'nikolane-')), bin = join(home, 'bin'), log = join(home, 'opened'), list = join(home, '.config/mimeapps.list'), apps = join(home, '.local/share/applications'); for (const d of [bin, join(home, '.config'), join(home, 'tmp')]) mkdirSync(d);
  const put = (n, t) => { writeFileSync(join(bin, n), '#!/bin/sh\n' + t); chmodSync(join(bin, n), 0o755); }, back = `${RETURNS.app}?code=a%2Fb&state=s_1-2&issuer=https%3A%2F%2Fauth.tesla.com%2Foauth2%2Fv3`;
  put('xdg-mime', `L='${list}'; if [ "$1" = query ]; then sed -n 's/^x-scheme-handler\\/tesla=//p' "$L"; else sed '/^x-scheme-handler\\/tesla=/d' "$L" > "$L.new"; echo "x-scheme-handler/tesla=$2" >> "$L.new"; mv "$L.new" "$L"; fi\n`);
  put('xdg-open', `echo "$1" >> '${log}'; case "$1" in https:*) [ -n "$SILENT" ] || eval "$(sed -n 's/^Exec=//p' '${apps}/nikolane-signin.desktop' | sed "s|%u|'${back.replaceAll('&', '\\\\&')}'|")";; esac\n`);
  const run = (seconds, env = {}) => new Promise(ok => { const p = execFile('sh', { env: { HOME: home, TMPDIR: join(home, 'tmp'), PATH: `${bin}:/usr/bin:/bin`, ...env } }, (e, out) => ok([e?.code ?? 0, out])); p.stdin.end(script('linux', { tesla: 'https://auth.tesla.com/x?a=b', nikolane: HOME, lang: 'en', seconds })); });
  for (const before of ['[Default Applications]\ntext/html=browser.desktop\n', '[Default Applications]\ntext/html=browser.desktop\nx-scheme-handler/tesla=other.desktop\n']) {
    writeFileSync(list, before); rmSync(log, { force: true }); const [code, out] = await run(20); assert.equal(code, 0, out); assert.match(out, /Done\./);
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), ['https://auth.tesla.com/x?a=b', `${HOME}/#tesla/${back}`]); assert.equal(readFileSync(list, 'utf8'), before); assert.ok(!existsSync(join(apps, 'nikolane-signin.desktop'))); assert.deepEqual(readdirSync(join(home, 'tmp')), []);
  }
  const [code, out] = await run(1, { SILENT: '1' }); assert.equal(code, 1); assert.match(out, /time is over/); assert.deepEqual(readdirSync(join(home, 'tmp')), []); rmSync(home, { recursive: true });
});
