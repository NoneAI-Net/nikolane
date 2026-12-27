// An invented Tesla for trying the sign-in by hand; nothing leaves the computer, and nobody asks for a password.
//   cd server && HISTORY_DB=/tmp/n/history.db AUTH_DB=/tmp/n/auth.db APP_PORT=8080 node --import ../test/tesla.mjs server.js
// The browser asks its sign-in page over HTTP/1, the server its API over HTTP/2; both use port 9100.
import http from 'node:http';
import http2 from 'node:http2';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { REGIONS } from '../server/source/owner.js';

const PORT = 9100, codes = new Map(), at = `http://localhost:${PORT}`; let n = 0, access = null, refresh = null;
for (const r of Object.values(REGIONS)) Object.assign(r, { auth: at, api: at, stream: 'ws://localhost:1/' });
const car = { vin: 'INVENTEDVIN000001', id_s: '901', vehicle_id: 77, display_name: 'Nikola', state: 'online' };
const data = { ...car, drive_state: { shift_state: null, speed: null, power: 0, latitude: 48.85, longitude: 2.3, heading: 90 }, charge_state: { battery_level: 70, battery_range: 200, charging_state: 'Disconnected' }, climate_state: { inside_temp: 20.5, outside_temp: 7 }, vehicle_state: { vehicle_name: 'Nikola', car_version: '2026.44.3 x', odometer: 1000, locked: true }, vehicle_config: { car_type: 'modely' } };
const tokens = () => { n++; return { access_token: access = 'invented-access-' + n, refresh_token: refresh = 'invented-refresh-token-' + n, expires_in: 28800 }; };
const link = (id, url, text) => `<a id="${id}" href="${url.replaceAll('&', '&amp;')}">${text}</a>`;

const pages = http.createServer((req, res) => {
  const u = new URL(req.url, at), q = u.searchParams; if (u.pathname !== '/oauth2/v3/authorize') { res.writeHead(404); return res.end('Page not found'); }
  const back = q.get('redirect_uri'), state = q.get('state');
  if (!q.has('ok')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(`<!doctype html><title>Invented Tesla</title><h1>Invented Tesla</h1><p>${link('ok', `${u.pathname}?${q}&ok=1`, 'Sign in')} &nbsp; ${link('no', `${back}?${new URLSearchParams({ error: 'login_cancelled', state })}`, 'Cancel')}</p>`); }
  const code = 'invented-code-' + ++n; codes.set(code, { back, challenge: q.get('code_challenge') });
  res.writeHead(302, { location: `${back.replace('https://auth.tesla.com', at)}?${new URLSearchParams({ code, state, issuer: at + '/oauth2/v3' })}` }); res.end();
}).listen(0, '127.0.0.1').unref();
const api = http2.createServer((req, res) => {
  let t = ''; req.on('data', d => { t += d; }); req.on('end', () => {
    const say = (status, o) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); }, path = req.url.split('?')[0];
    if (path === '/oauth2/v3/token') {
      const b = JSON.parse(t), c = codes.get(b.code); codes.delete(b.code);
      const good = b.grant_type === 'refresh_token' ? b.refresh_token === refresh : !!c && c.back === b.redirect_uri && c.challenge === createHash('sha256').update(b.code_verifier).digest('base64url'); return good ? say(200, tokens()) : say(401, { error: 'login_required' });
    }
    if (req.headers.authorization !== 'Bearer ' + access) return say(401, {});
    say(200, { response: path === '/api/1/products' ? [car] : path.endsWith('/vehicle_data') ? data : car });
  });
}).listen(0, '127.0.0.1').unref();
net.createServer(s => s.once('data', d => {
  const to = net.connect((d.toString('latin1', 0, 3) === 'PRI' ? api : pages).address().port, '127.0.0.1'); for (const x of [s, to]) x.on('error', () => { s.destroy(); to.destroy(); });
  to.write(d); s.pipe(to).pipe(s);
})).listen(PORT, 'localhost').unref();
