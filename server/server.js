// The server: reads the settings (environment), puts the parts together and answers over HTTP. Recording runs in here too.
// The questions of the pages are answered by api.js; this file has what surrounds them: cookies, headers, files and the sandbox.
import http from 'node:http';
import { isIP } from 'node:net';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import queries from './queries.js';
import createLive from './live.js';
import createSource, { createVault } from './source/index.js';
import createSentry, { watching } from './sentry.js';
import createRecorder from './recorder.js';
import createPlaces from './places.js';
import createRoad from './road.js';
import createDatabase from './database.js';
import createAuth, { AuthError } from './auth.js';
import createReports from './reports.js';
import createApi, { plain } from './api.js';
import createSandbox from './sandbox.js';
import openapi from '../contract/openapi.js';

const env = process.env, HISTORY = env.HISTORY_DB || '/data/history.db', AUTH = env.AUTH_DB || '/data/auth.db', { version } = JSON.parse(readFileSync(join(import.meta.dirname, 'package.json'), 'utf8'));
const shownLogin = /^([^:]+):(.+)$/.exec(env.SHOWN_LOGIN ?? '');
const accounts = await createAuth(AUTH, { shown: shownLogin && { name: shownLogin[1], password: shownLogin[2] }, fixed: (env.FIXED_PASSWORDS ?? '').split(',').map(n => n.trim()).filter(Boolean) });
// Everything about the car comes from source/ and is written to this app's own file.
const sentry = createSentry(HISTORY), record = createRecorder(HISTORY, id => places.price(id), accounts.pace);
const places = createPlaces(record, { allowed: () => accounts.options().addresses, usual: () => accounts.options().price, version });
const chosen = () => source?.carId() ?? null, figures = () => ({ ...accounts.options(), pause: accounts.pace().pause }), q = queries(record, sentry, places, figures, chosen);
// Lists and statistics over a period are worked out in a thread of their own, so that recording and live values go on.
const reports = createReports({ history: HISTORY, options: figures, chosen, seek: places.seek });
// ROUTER_URL: an OSRM service of one's own instead of the public one.
const road = createRoad({ url: (/^https?:\/\/[^\s"'<>?#]+$/.test(env.ROUTER_URL ?? '') ? env.ROUTER_URL : 'https://router.project-osrm.org').replace(/\/+$/, ''), version, allowed: () => accounts.options().roads, watched: () => live.wanted(), say: (car, line) => live.attach(car, 'road', line) });
let source = null; // it needs the parts below
const live = createLive({
  onState: (car, values, reliable) => { sentry.note(car, watching(values, reliable)); road.update(car, values).catch(e => console.error('road:', e.message)); }, onValue: (car, name, v) => record.feed(car, name, v),
});
const database = createDatabase({ history: HISTORY, auth: AUTH, record, places, accounts, version, replay: live.replay });
// SOURCE_MODULE: a file with a source of its own, as the invented car of the demo. Otherwise an administrator chooses one.
const only = env.SOURCE_MODULE ? (await import(pathToFileURL(env.SOURCE_MODULE).href)).default : null;
source = createSource({ vault: createVault(dirname(HISTORY)), live, version, only, pull: () => ({ saving: accounts.options().pull === 'saving', drive: accounts.pace().drive }), carId: () => record.one('SELECT min(id) AS id FROM cars').id });
const api = createApi({ name: 'nikolane_sid', accounts, places, q: { ...q, ...reports.ask }, live, database, source });
// The sandbox for developers: open in the home network and to everyone signed in; `public` opens it to all, `off` closes it.
const SANDBOX = env.API_SANDBOX || 'on', sandbox = SANDBOX === 'off' ? null : createSandbox(version);
setInterval(() => { try { record.tick(); } catch (e) { console.error('record:', e.message); } }, 500);

// Accepting only known host names stops other websites from reaching the app
// through the visitor's browser (DNS rebinding).
const names = v => (v ?? '').split(',').map(h => h.trim().toLowerCase()).filter(Boolean), PORT = env.APP_PORT || '14080';
// LAN_HOSTS: names or addresses in the home network, opened over plain http. PUBLIC_HOST: reached from outside, https only.
const PLAIN = new Set(['localhost:8080', ...['localhost', '127.0.0.1', ...names(env.LAN_HOSTS)].flatMap(h => PORT === '80' ? [h, `${h}:80`] : [`${h}:${PORT}`])]);
const HOSTS = new Set([...PLAIN, ...names(env.PUBLIC_HOST)]);
// Which header names the visitor behind the public address. Believed only because the owner said what stands in front.
const PROXY = { cloudflare: 'cf-connecting-ip', proxy: 'x-forwarded-for' }[env.PROXY || 'cloudflare'];

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
// The built pages. Where they are not there, this server answers only the API, and another one gives out the pages (docs/how-it-works.md).
const PAGES = join(import.meta.dirname, '../web/dist'), files = new Map(), pages = existsSync(PAGES);
// Files in assets/ have a fingerprint of their content in the name, so browsers may keep them for good.
if (pages) for (const n of readdirSync(PAGES, { recursive: true })) {
  if (TYPES[extname(n)]) files.set('/' + n, { body: readFileSync(join(PAGES, n)), type: TYPES[extname(n)], cache: n.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
}
if (pages) { files.set('/', files.get('/index.html')); for (const p of ['/docs', '/help']) for (const end of ['', '/']) files.set(p + end, files.get(p + '/index.html')); }

const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org https://server.arcgisonline.com https://tile.opentopomap.org https://tile.googleapis.com; connect-src 'self' https://tile.googleapis.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin', // OpenStreetMap requires a referrer
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

// The address failed logins are counted for. In the home network it is the sender itself (Docker Desktop shows one
// address for everyone). Behind a proxy it is what the proxy says; of a list, only the last entry was written by it.
// IPv6 users are counted per /64 network.
function clientIp(req, local) {
  const said = local ? req.socket.remoteAddress ?? '' : (PROXY && req.headers[PROXY] || '').split(',').at(-1).trim(), ip = said.replace(/^::ffff:(?=\d+\.)/, '');
  if (!isIP(ip)) return 'unknown';
  if (!ip.includes(':')) return ip;
  const [a, b = ''] = ip.toLowerCase().split('::'), h = a.split(':').filter(Boolean), t = b.split(':').filter(Boolean);
  return [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t].slice(0, 4).join(':');
}
const server = http.createServer(async (req, res) => {
  const host = (req.headers.host ?? '').toLowerCase(), local = PLAIN.has(host) && !req.headers['cf-connecting-ip'] && !req.headers['cf-ray'];
  const headers = local ? HEADERS : { ...HEADERS, 'Strict-Transport-Security': 'max-age=31536000' };
  const send = (code, body, type = 'application/json', cache = 'no-store', extra = {}) => {
    res.writeHead(code, { ...headers, ...extra, 'Content-Type': type, 'Cache-Control': cache });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  try {
    if (!HOSTS.has(host)) return send(421, '{"error":"unknown host"}');
    const read = req.method === 'GET' || req.method === 'HEAD';
    // Passwords must never travel unencrypted: a public name only works over https.
    if (!local && req.headers['x-forwarded-proto'] !== 'https') return read ? send(308, '', 'text/plain', 'no-store', { Location: `https://${host}${req.url.startsWith('/') ? req.url : '/'}` }) : send(403, '{"error":"https only"}');
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/healthz' && local) { record.one('SELECT 1'); return send(200, '{"ok":true}'); }
    if (u.pathname.startsWith('/api/')) {
      u.pathname = plain(u.pathname) ?? ''; if (!u.pathname.startsWith('/api/')) return send(404, '{"error":"not found"}');
      if (u.pathname === '/api/openapi.json' && read) return send(200, JSON.stringify(openapi(u.searchParams.get('lang'), version)));
      return await api.handle(req, res, u, { local, ip: clientIp(req, local), send, headers });
    }
    if (u.pathname.startsWith('/sandbox/api/')) {
      if (!sandbox || !(local || SANDBOX === 'public' || api.session(req, local))) throw new AuthError('no_sandbox', 403);
      u.pathname = plain(u.pathname.slice('/sandbox'.length)) ?? ''; if (!u.pathname.startsWith('/api/')) return send(404, '{"error":"not found"}');
      return await (await sandbox.api()).handle(req, res, u, { local, ip: clientIp(req, local), send, headers });
    }
    if (!read) return send(405, '{"error":"read only"}');
    const f = files.get(u.pathname);
    return f ? send(200, f.body, f.type, f.cache) : send(404, '{"error":"not found"}');
  } catch (e) {
    if (e instanceof AuthError) return res.headersSent ? undefined : send(e.status, JSON.stringify({ error: e.message, ...e.extra }), undefined, undefined, e.status === 413 ? { Connection: 'close' } : {});
    console.error(req.method, JSON.stringify(req.url.slice(0, 200)), e.message);
    if (!res.headersSent) send(e instanceof URIError || e.code === 'ERR_INVALID_URL' ? 400 : 503, '{"error":"unavailable"}');
  }
});
server.requestTimeout = 15000; server.headersTimeout = 10000;
server.listen(8080, () => {
  source.start();
  console.log(pages ? 'web app listening on 8080' : 'API without pages listening on 8080');
  const code = accounts.setupCode(); if (code) console.log(`\nNo account yet. Open the app and enter this setup code: ${code}\n`);
});
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { source.close(); live.close(); reports.close(); sandbox?.close(); server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
