// The questions and changes under /api, asked by the pages, the iPhone app and others. The server answers them from the
// real car's record; the sandbox (sandbox.js) answers the same ones from invented data. openapi.js describes them all.
import { TRACKS, trackFile } from './track.js';
import { zoneName } from './zone.js';
import { AuthError, isPageSize } from './auth.js';
import { VERSION } from '../contract/openapi.js';

// The path as handle() knows it. Addresses carry the version of the interface, /api/v1/drives; without one, as older apps
// ask, version 1 is meant. null: a version this server does not have.
export function plain(path) {
  const v = /^\/api\/v(\d+)(?=\/)/.exec(path); if (!v) return path;
  return Number(v[1]) === VERSION ? '/api' + path.slice(v[0].length) : null;
}

export async function readRaw(req, limit) {
  let n = 0; const parts = [];
  for await (const c of req) { if ((n += c.length) > limit) throw new AuthError('bad_request', 413); parts.push(c); }
  return Buffer.concat(parts);
}
export async function readBody(req, limit = 4096) {
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new AuthError('bad_request', 415);
  const raw = await readRaw(req, limit); let b; try { b = JSON.parse(raw); } catch { throw new AuthError('bad_request'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new AuthError('bad_request');
  return b;
}
// Only this site's own pages may send changes.
export function ownPage(req) {
  let origin; try { origin = new URL(req.headers.origin).host; } catch { origin = null; }
  if (origin !== req.headers.host.toLowerCase()) throw new AuthError('bad_request', 403);
}

// A range of real calendar days, or null.
function dayRange(u) {
  const [from, to] = ['from', 'to'].map(k => u.searchParams.get(k) ?? '');
  const real = d => /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  return real(from) && real(to) && from <= to ? { from, to } : null;
}
// The chosen period or range, or null when it makes no sense.
function days(u) {
  if (u.searchParams.has('from') || u.searchParams.has('to')) return dayRange(u);
  const period = u.searchParams.get('period') ?? 'all';
  return ['day', '7d', 'week', 'month', 'year', 'all'].includes(period) ? { period } : null;
}
// Which part of a list is wanted, or null when it makes no sense. `at` can be 0: the stay before the first drive.
function partOf(u) {
  const r = {};
  for (const k of ['before', 'at', 'page', 'size']) if (u.searchParams.has(k)) { const v = u.searchParams.get(k); if (!/^[1-9]\d{0,8}$/.test(v) && !(k === 'at' && v === '0')) return null; r[k] = Number(v); }
  return r.size === undefined || isPageSize(r.size) ? r : null;
}

// name: of the cookie. source: where the data comes from (source/index.js). database: the administrators' database page; without it
// this is the sandbox, where nobody may lock out the others.
export default function createApi({ name: sid, accounts, places, q, live, source = null, database = null }) {
  const cookieName = local => local ? sid : '__Host-' + sid;
  const cookie = (local, v, age) => `${cookieName(local)}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${local ? '' : '; Secure'}`;
  const token = (req, local) => (req.headers.cookie ?? '').split(/;\s*/).find(c => c.startsWith(cookieName(local) + '='))?.slice(cookieName(local).length + 1);
  const session = (req, local) => accounts.session(token(req, local));

  // What the setup page shows: which parts answer, and what is still missing.
  const sourceState = () => source?.state() ?? 'ok';
  function checks() { return { source: sourceState(), ...q.setup() }; }

  // Returns [status, body, cookie] for account requests, or null when the path is not one of them.
  async function account(req, path, local, ip, me) {
    const m = req.method, [, , name, id] = path.split('/'), route = `${m} ${name}`;
    if (id !== undefined && (!['users', 'cockpits', 'places', 'cost'].includes(name) || !/^\d{1,9}$/.test(id))) return null;
    if (m !== 'GET') ownPage(req);
    if (!database && (['POST setup', 'POST password'].includes(route) || name === 'users' && m !== 'GET' || ['source', 'usecar', 'signin', 'signedin'].includes(name))) throw new AuthError('sandbox', 403);
    if (route === 'POST challenge') return [200, accounts.challenge((await readBody(req)).name, ip)];
    if (route === 'POST login') { const r = await accounts.login(await readBody(req), ip); if (me) accounts.logout(me.sid); return [200, { user: r.user }, cookie(local, r.token, 180 * 86400)]; }
    if (route === 'GET setup') return [200, accounts.setupState(me)];
    if (route === 'POST setup') { const r = await accounts.setup(await readBody(req), ip); return [200, { user: r.user }, cookie(local, r.token, 180 * 86400)]; }
    if (!me) throw new AuthError('signed_out', 401);
    if (name === 'checks' || name === 'setupdone') {
      if (me.role !== 'admin') throw new AuthError('forbidden', 403);
      if (route === 'GET checks') return [200, checks()];
      if (route === 'POST setupdone') { accounts.endSetup(); return [200, {}]; }
    }
    if (route === 'GET me') return [200, { user: { id: me.id, name: me.name, role: me.role, fixed: me.fixed } }];
    if (route === 'POST logout') { accounts.logout(me.sid); return [200, {}, cookie(local, '', 0)]; }
    if (route === 'POST password') { await accounts.changePassword(me, await readBody(req), ip); return [200, {}]; }
    if (route === 'POST usecockpit') { accounts.chooseCockpit(me, (await readBody(req)).id); return [200, {}]; }
    if (name === 'cockpits') {
      if (m === 'GET' && !id) return [200, { list: accounts.cockpits(me), chosen: accounts.chosenCockpit(me) }];
      if (m === 'POST') { const saved = accounts.saveCockpit(me, id ? Number(id) : null, await readBody(req, 32768)); accounts.chooseCockpit(me, saved); return [200, { id: saved, list: accounts.cockpits(me) }]; }
      if (m === 'DELETE' && id) { accounts.removeCockpit(me, Number(id)); return [200, { list: accounts.cockpits(me) }]; }
    }
    if (route === 'GET prefs') return [200, accounts.prefs(me)];
    if (route === 'POST prefs') return [200, accounts.setPrefs(me, await readBody(req))];
    if (name === 'look') {
      if (m === 'GET') return [200, { own: accounts.look(me), car: q.carLook() }];
      if (m === 'POST') return [200, { own: accounts.setLook(me, await readBody(req)) }];
    }
    if (name === 'options') {
      if (m === 'GET') return [200, accounts.options()];
      if (me.role !== 'admin') throw new AuthError('forbidden', 403);
      if (m === 'POST') { const b = await readBody(req), o = accounts.setOptions(b); if (b.price !== undefined) places.usualChanged(); return [200, o]; }
    }
    if (name === 'places' || name === 'cost' && id && m === 'POST') {
      if (me.role !== 'admin') throw new AuthError('forbidden', 403);
      if (name === 'cost') { places.setCost(Number(id), (await readBody(req)).cost); return [200, {}]; }
      if (m === 'GET' && !id) return [200, places.list()];
      if (m === 'POST') return [200, places.save(id ? Number(id) : null, await readBody(req))];
      if (m === 'DELETE' && id) return [200, places.remove(Number(id))];
    }
    if (['source', 'usecar', 'signin', 'signedin'].includes(name)) {
      if (me.role !== 'admin') throw new AuthError('forbidden', 403);
      if (route === 'GET source') return [200, source.about()];
      if (route === 'POST source') return [200, await source.connect(await readBody(req, 16384))];
      if (route === 'POST signin') return [200, source.signIn(await readBody(req))];
      if (route === 'POST signedin') return [200, await source.signedIn(await readBody(req, 16384))];
      if (route === 'DELETE source') return [200, source.drop()];
      if (route === 'POST usecar') return [200, source.choose((await readBody(req)).key)];
    }
    if (name === 'users') {
      if (me.role !== 'admin') throw new AuthError('forbidden', 403);
      if (m === 'GET' && !id) return [200, accounts.users()];
      if (m === 'POST') { const b = await readBody(req); await (id ? accounts.editUser(Number(id), b, me) : accounts.addUser(b)); return [200, accounts.users()]; }
      if (m === 'DELETE' && id) { accounts.removeUser(Number(id), me); return [200, accounts.users()]; }
    }
    return null;
  }

  // Days begin and end in the time zone the user has chosen, otherwise in the one the browser names, otherwise in TZ.
  const zoneOf = (req, u, me) => zoneName(accounts.prefs(me).tz) ?? zoneName(req.headers['x-time-zone'] ?? u.searchParams.get('tz')) ?? undefined;
  function data(u, tz) {
    const [, , name, id] = u.pathname.split('/');
    if (id !== undefined && !/^\d{1,9}$/.test(id)) return null;
    if (name === 'status' && !id) return { ...q.status(), source: sourceState() };
    if (name === 'cockpit' && !id) return q.cockpit();
    if (name === 'extras' && !id) return q.extras(tz);
    if (name === 'drives' && id) return q.drive(Number(id));
    if (name === 'charges' && id) return q.charge(Number(id));
    if (name === 'parking' && id) return q.stay(Number(id));
    if (!['drives', 'charges', 'parking', 'stats', 'routes'].includes(name) || id) return null;
    const choice = days(u);
    if (!choice || !['drives', 'charges', 'parking'].includes(name)) return choice && q[name]({ ...choice, tz });
    const part = partOf(u);
    if (!part) return null;
    if (name !== 'drives' && u.searchParams.has('place')) {
      const no = u.searchParams.get('place');
      if (!/^[1-9]\d{0,8}$/.test(no)) return null;
      part.place = Number(no);
    }
    if (name === 'charges') part.missing = u.searchParams.get('missing') === '1';
    return q[name]({ ...choice, ...part, tz });
  }

  // u: the address, its path as plain() gives it. send(status, body, type, cache, headers) writes an answer.
  async function handle(req, res, u, { local, ip, send, headers }) {
    const me = session(req, local), read = req.method === 'GET' || req.method === 'HEAD';
    if (/^\/api\/db(\/|$)/.test(u.pathname)) {
      if (!me) throw new AuthError('signed_out', 401);
      if (me.role !== 'admin') throw new AuthError('forbidden', 403);
      if (!database) throw new AuthError('sandbox', 403);
      if (req.method === 'HEAD') return send(405, '{"error":"not allowed"}');
      if (req.method !== 'GET') ownPage(req);
      const r = await database.handle(req, res, u, me, { readBody, readRaw, headers });
      return r ? send(r[0], JSON.stringify(r[1])) : undefined;
    }
    // The helper for the sign-in at Tesla is fetched by a terminal, which has no cookie: whoever knows the address may read it.
    const help = /^\/api\/helper\/([\w-]{1,64})$/.exec(u.pathname);
    if (help && read) {
      if (!source) throw new AuthError('sandbox', 403);
      const text = source.helper(help[1], u.searchParams.get('system'), `${local ? 'http' : 'https'}://${req.headers.host.toLowerCase()}`, u.searchParams.get('lang'));
      return text ? send(200, text, 'text/plain; charset=utf-8') : send(404, '{"error":"not found"}');
    }
    const r = await account(req, u.pathname, local, ip, me);
    if (r) return send(r[0], JSON.stringify(r[1]), undefined, undefined, r[2] ? { 'Set-Cookie': r[2] } : {});
    if (!me) throw new AuthError('signed_out', 401);
    if (!read) return send(405, '{"error":"read only"}');
    if (u.pathname === '/api/live' && req.method === 'GET') {
      const id = q.carId();
      if (id === null) return send(404, '{"error":"not found"}');
      const t = token(req, local);
      return live.stream(res, id, me.id, () => accounts.session(t), headers, u.searchParams.get('road') === '1') ? undefined : send(503, '{"error":"busy"}');
    }
    const way = /^\/api\/drives\/(\d{1,9})\/track\.(kml|gpx)$/.exec(u.pathname);
    if (way) {
      const t = q.track(Number(way[1]), zoneOf(req, u, me)); if (!t) return send(404, '{"error":"not found"}');
      return send(200, trackFile(way[2], t), TRACKS[way[2]], undefined, { 'Content-Disposition': `attachment; filename="${t.file}.${way[2]}"` });
    }
    const found = await data(u, zoneOf(req, u, me)); // from reports.js it comes ready as text
    return found ? send(200, typeof found === 'string' ? found : JSON.stringify(found)) : send(404, '{"error":"not found"}');
  }
  return { handle, session };
}
