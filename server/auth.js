// Accounts, sessions and login protection. Stored in its own SQLite file, apart from the data of the car.
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { replaceTables } from './copy.js';
import { zoneName } from './zone.js';

const DAY = 864e5, MIN = 60e3;
const IDLE = 30 * DAY, MAX_AGE = 180 * DAY;
export const BASE_BITS = Number(process.env.POW_BITS || 18), MAX_BITS = BASE_BITS + 4;
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 2 ** 20 };
const sha = v => createHash('sha256').update(v).digest();
const kdf = promisify(scrypt);
const CURRENCIES = new Set(Intl.supportedValuesOf('currency'));

export class AuthError extends Error {
  constructor(code, status = 400, extra = {}) { super(code); this.status = status; this.extra = extra; }
}

// Password hashing is slow on purpose: allow two at a time and refuse a long queue.
let active = 0; const queue = [];
async function slow(fn) {
  if (active >= 2) { if (queue.length >= 20) throw new AuthError('busy', 503); await new Promise(r => queue.push(r)); }
  else active++;
  try { return await fn(); } finally { const next = queue.shift(); if (next) next(); else active--; }
}
async function hash(password) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}$${(await slow(() => kdf(password, salt, 32, COST))).toString('base64')}`;
}
const DUMMY = `${randomBytes(16).toString('base64')}$${randomBytes(32).toString('base64')}`;
async function verify(password, stored) {
  const [salt, want] = (stored ?? DUMMY).split('$').map(x => Buffer.from(x, 'base64'));
  return timingSafeEqual(await slow(() => kdf(password, salt, 32, COST)), want) && stored != null;
}

// A longer step for drives also needs a longer gap in measured() in recorder.js.
// `pause` is no interval but stands beside them: how many minutes a stop may last without ending a trip, 0 for none (queries.js).
export const PACES = { drive: [1, 2, 5, 10, 30, 60], charge: [1, 5, 10, 30, 60], pause: [0, 2, 5, 10, 15] }, USUAL_PACE = { drive: 10, charge: 30, pause: 5 };
// Failures within a time window, kept in memory and bounded in size.
class Failures {
  constructor(window) { this.window = window; this.map = new Map(); }
  get(k) { const e = this.map.get(k); if (e && Date.now() - e.at > this.window && !(e.until > Date.now())) { this.map.delete(k); return null; } return e ?? null; }
  add(k) {
    const e = this.get(k) ?? { n: 0, blocks: 0, until: 0 };
    e.n++; e.at = Date.now(); this.map.delete(k); this.map.set(k, e);
    if (this.map.size > 20000) this.map.delete(this.map.keys().next().value);
    return e;
  }
}

export const isPageSize = n => Number.isInteger(n) && n >= 5 && n <= 50;
export const cleanName = v => {
  const n = typeof v === 'string' ? v.normalize('NFKC').trim().toLowerCase() : '';
  if (!/^[\p{L}\p{N}._@-]{2,64}$/u.test(n)) throw new AuthError('bad_name');
  return n;
};
// Administrators choose passwords freely (for others and themselves); everyone else needs a strong one.
const checkSet = v => { if (typeof v !== 'string' || v.length < 2 || v.length > 200) throw new AuthError('short'); };
const checkStrong = (v, name) => {
  const kinds = typeof v === 'string' ? [/\p{Lu}/u, /\p{Ll}/u, /\p{N}/u, /[^\p{Lu}\p{Ll}\p{N}]/u].filter(r => r.test(v)).length : 0;
  if (kinds < 3 || v.length < 10 || v.length > 200 || new Set(v).size < 5 || (name.length > 3 ? v.toLowerCase().includes(name) : v.toLowerCase() === name)) throw new AuthError('weak');
};
const checkRole = v => { if (v !== 'admin' && v !== 'user') throw new AuthError('bad_request'); return v; };

// A Cockpit layout: for each kind of screen (large, phone upright, phone sideways) a list of widgets on a
// grid, or null for "arrange it yourself". Rebuilt field by field, so nothing else is ever stored.
const GRIDS = { l: [24, 40], p: [12, 48], s: [24, 24] }, MAX_WIDGETS = 40, MAX_LAYOUTS = 30;
export function checkLayout(b) {
  const bad = () => { throw new AuthError('bad_request'); }, word = v => typeof v === 'string' && /^[a-z]{1,16}$/.test(v) ? v : bad();
  const name = typeof b.name === 'string' ? b.name.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '';
  if (!name || [...name].length > 40) throw new AuthError('bad_layout_name');
  const d = b.data; if (!d || typeof d !== 'object') bad();
  const data = { bar: d.bar !== false };
  for (const [k, [cols, rows]] of Object.entries(GRIDS)) {
    if (d[k] === null || d[k] === undefined) { data[k] = null; continue; }
    if (!Array.isArray(d[k]) || d[k].length > MAX_WIDGETS) bad();
    data[k] = d[k].map(w => {
      if (!w || typeof w !== 'object' || ![w.x, w.y, w.w, w.h].every(Number.isInteger) || w.x < 0 || w.y < 0 || w.w < 1 || w.h < 1 || w.x + w.w > cols || w.y + w.h > rows) bad();
      return { t: word(w.t), s: word(w.s), x: w.x, y: w.y, w: w.w, h: w.h, ...(w.c !== undefined && { c: word(w.c) }), ...(w.f === false && { f: false }) };
    });
  }
  return { name, data: JSON.stringify(data) };
}

// fixed: names of ordinary users who share an account and must not change its password, as in the demo.
// shown: name and password of such an account that the sign-in page fills in for everyone; ignored for all other accounts.
export default async function auth(file, { fixed = [], shown = null } = {}) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK (role IN ('admin','user')),
      hash TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL, seen INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cockpits (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS looks (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, model TEXT NOT NULL, colour TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS prefs (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, page_size INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS chosen (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, cockpit INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS cockpits_user ON cockpits (user_id);`);
  if (!db.prepare('PRAGMA table_info(prefs)').all().some(c => c.name === 'tz')) db.exec('ALTER TABLE prefs ADD COLUMN tz TEXT');
  const one = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);

  const setting = k => one('SELECT value FROM settings WHERE key = ?', k)?.value ?? null;
  const put = (k, v) => { if (v === null) run('DELETE FROM settings WHERE key = ?', k); else run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', k, v); };

  // A new installation has no account. The first one needs a code that only the owner of the computer can see,
  // so a stranger who finds the page first cannot take it over.
  const empty = () => !one('SELECT 1 FROM users LIMIT 1');
  const newCode = () => { const s = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = Array.from(randomBytes(12), b => s[b % 32]).join(''); return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`; };
  if (empty()) run("INSERT INTO settings (key, value) VALUES ('setup_code', ?) ON CONFLICT (key) DO NOTHING", newCode());
  const setupCode = () => empty() ? setting('setup_code') : null;

  const secret = randomBytes(32), used = new Map();
  const byIp = new Failures(15 * MIN), byName = new Failures(60 * MIN), asks = new Map();
  const cleanup = () => {
    const now = Date.now();
    run('DELETE FROM sessions WHERE seen < ? OR created < ?', now - IDLE, now - MAX_AGE);
    for (const [k, t] of used) if (t < now) used.delete(k);
    asks.clear();
  };
  cleanup(); const timer = setInterval(cleanup, MIN); timer.unref();

  const pub = u => ({ id: u.id, name: u.name, role: u.role, ...(u.role !== 'admin' && fixed.includes(u.name) && { fixed: true }) });
  const checkIp = ip => { const e = byIp.get(ip); if (e?.until > Date.now()) throw new AuthError('blocked', 429, { minutes: Math.ceil((e.until - Date.now()) / MIN) }); };
  const fail = (ip, name) => {
    const e = byIp.add(ip); byName.add(name); (e.names ??= new Map()).set(name, (e.names.get(name) ?? 0) + 1);
    if (e.n >= 10) { e.until = Date.now() + Math.min(DAY, 15 * MIN * 2 ** e.blocks++); e.n = 0; e.names.clear(); }
  };
  // A login forgives only the mistakes made with that name. Otherwise someone with an account could guess
  // another one's password for ever, signing in as themselves before every tenth try.
  const forgive = (ip, name) => { const e = byIp.get(ip); if (e?.names?.has(name)) { e.n -= e.names.get(name); e.names.delete(name); } };
  const sign = s => createHmac('sha256', secret).update(s).digest('base64url');
  const key = name => sha('name:' + name).toString('base64url').slice(0, 16);

  // Proof of work: cheap for one person, expensive for a bot trying many passwords.
  // It gets harder for an account under attack instead of locking its owner out.
  function challenge(rawName, ip) {
    checkIp(ip);
    const n = (asks.get(ip) ?? 0) + 1; asks.set(ip, n);
    if (n > 30) throw new AuthError('blocked', 429, { minutes: 1 });
    const name = cleanName(rawName), bits = Math.min(MAX_BITS, BASE_BITS + Math.floor((byName.get(name)?.n ?? 0) / 5));
    const body = `${randomBytes(12).toString('base64url')}.${Date.now() + 5 * MIN}.${bits}.${key(name)}`;
    return { challenge: `${body}.${sign(body)}`, bits };
  }
  function checkWork(c, nonce, name) {
    const p = typeof c === 'string' && c.length < 200 ? c.split('.') : [];
    if (p.length !== 5 || typeof nonce !== 'string' || !/^\d{1,15}$/.test(nonce)) throw new AuthError('challenge');
    const mac = Buffer.from(sign(p.slice(0, 4).join('.'))), got = Buffer.from(p[4]);
    if (mac.length !== got.length || !timingSafeEqual(mac, got) || Number(p[1]) < Date.now() || p[3] !== key(name) || used.has(p[0])) throw new AuthError('challenge');
    if (sha(`${c}:${nonce}`).readUInt32BE(0) >>> (32 - Number(p[2])) !== 0) throw new AuthError('challenge');
    used.set(p[0], Number(p[1])); // each puzzle works once
  }

  async function login(b, ip) {
    checkIp(ip);
    const name = cleanName(b.name);
    if (typeof b.password !== 'string' || !b.password || b.password.length > 200) throw new AuthError('bad_login', 401);
    checkWork(b.challenge, b.nonce, name);
    if (b.website) { fail(ip, name); throw new AuthError('bad_login', 401); } // hidden field only bots fill in
    const u = one('SELECT * FROM users WHERE name = ?', name);
    const ok = await verify(b.password, u?.hash);
    checkIp(ip); // parallel guesses may have used up the allowance meanwhile
    if (!ok) { fail(ip, name); throw new AuthError('bad_login', 401); }
    forgive(ip, name);
    return begin(u);
  }
  function begin(u) {
    const token = randomBytes(32).toString('base64url'), now = Date.now();
    run('INSERT INTO sessions (id, user_id, created, seen) VALUES (?, ?, ?, ?)', sha(token).toString('hex'), u.id, now, now);
    return { token, user: pub(u) };
  }
  // Creates the first administrator. The code is worth one account and is then deleted.
  async function setup(b, ip) {
    checkIp(ip);
    if (!empty()) throw new AuthError('setup_done', 409);
    const name = cleanName(b.name); checkSet(b.password); checkWork(b.challenge, b.nonce, name);
    const plain = v => sha(typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40) : '');
    if (!timingSafeEqual(plain(b.code), plain(setting('setup_code')))) { fail(ip, name); throw new AuthError('bad_code', 401); }
    const h = await hash(b.password);
    if (!empty()) throw new AuthError('setup_done', 409); // someone was faster during the slow part
    db.exec('BEGIN IMMEDIATE');
    try {
      run('INSERT INTO users (name, role, hash, created) VALUES (?, ?, ?, ?)', name, 'admin', h, Date.now());
      put('setup_code', null); put('setup', 'open'); db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    byIp.map.delete(ip);
    return begin(one('SELECT * FROM users WHERE name = ?', name));
  }
  const forAll = () => shown && fixed.includes(shown.name) && one("SELECT 1 FROM users WHERE name = ? AND role <> 'admin'", shown.name) ? { login: shown } : {};
  const setupState = me => ({ needed: empty(), open: me?.role === 'admin' && setting('setup') === 'open', ...forAll() });
  const endSetup = () => put('setup', null);
  function session(token) {
    if (!token || token.length > 100) return null;
    const id = sha(token).toString('hex'), now = Date.now();
    const s = one('SELECT u.*, s.seen AS seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.seen > ? AND s.created > ?', id, now - IDLE, now - MAX_AGE);
    if (!s) return null;
    if (now - s.seen > 60 * MIN) run('UPDATE sessions SET seen = ? WHERE id = ?', now, id);
    return { ...pub(s), sid: id };
  }
  const logout = sid => { run('DELETE FROM sessions WHERE id = ?', sid); };

  async function changePassword(me, b, ip) {
    if (me.fixed) throw new AuthError('fixed', 403);
    checkIp(ip);
    if (typeof b.current !== 'string' || b.current.length > 200) throw new AuthError('wrong_password');
    if (me.role === 'admin') checkSet(b.next); else checkStrong(b.next, me.name);
    if (b.next === b.current) throw new AuthError('same');
    if (!await verify(b.current, one('SELECT hash FROM users WHERE id = ?', me.id)?.hash)) { fail(ip, me.name); throw new AuthError('wrong_password'); }
    const h = await hash(b.next);
    run('UPDATE users SET hash = ? WHERE id = ?', h, me.id);
    run('DELETE FROM sessions WHERE user_id = ? AND id <> ?', me.id, me.sid); // sign out other devices
  }

  // For the administrator: since when an account exists, how often it is signed in, and when it was last used (to the hour).
  const users = () => {
    const now = Date.now(), live = new Map(all('SELECT user_id, count(*) AS n, max(seen) AS seen FROM sessions WHERE seen > ? AND created > ? GROUP BY user_id', now - IDLE, now - MAX_AGE).map(s => [s.user_id, s]));
    return all('SELECT * FROM users ORDER BY role, name').map(u => ({ ...pub(u), created: u.created, sessions: live.get(u.id)?.n ?? 0, seen: live.get(u.id)?.seen ?? null }));
  };
  const taken = (name, id = 0) => { if (one('SELECT 1 FROM users WHERE name = ? AND id <> ?', name, id)) throw new AuthError('taken', 409); };
  const keepAdmin = u => { if (u.role === 'admin' && one("SELECT count(*) AS n FROM users WHERE role = 'admin'").n < 2) throw new AuthError('last_admin', 409); };
  const find = id => { const u = one('SELECT * FROM users WHERE id = ?', id); if (!u) throw new AuthError('missing', 404); return u; };

  async function addUser(b) {
    const name = cleanName(b.name), role = checkRole(b.role); checkSet(b.password); taken(name);
    const h = await hash(b.password); taken(name);
    run('INSERT INTO users (name, role, hash, created) VALUES (?, ?, ?, ?)', name, role, h, Date.now());
  }
  async function editUser(id, b, me) {
    find(id);
    const name = cleanName(b.name), role = checkRole(b.role);
    if (b.password) checkSet(b.password);
    // Your own password needs the current one, so it is changed only in changePassword.
    if (b.password && id === me.id) throw new AuthError('bad_request');
    const h = b.password ? await hash(b.password) : null;
    const u = find(id); taken(name, id); // checked after the slow part, right before writing
    if (role !== u.role) { if (role === 'user') keepAdmin(u); }
    run('UPDATE users SET name = ?, role = ? WHERE id = ?', name, role, id);
    if (h) run('UPDATE users SET hash = ? WHERE id = ?', h, id);
    if (h || role !== u.role) run('DELETE FROM sessions WHERE user_id = ? AND id <> ?', id, me.sid);
  }
  function removeUser(id, me) {
    const u = find(id);
    if (id === me.id) throw new AuthError('self', 409);
    keepAdmin(u); run('DELETE FROM users WHERE id = ?', id);
  }
  /* Cockpit layouts: everyone sees and changes only their own */
  const cockpits = me => all('SELECT id, name, data FROM cockpits WHERE user_id = ? ORDER BY id', me.id).map(c => ({ id: c.id, name: c.name, data: JSON.parse(c.data) }));
  // The layout in use, the same on all devices of a user: 0 is the built-in detailed one, -1 the built-in simple one, null means nothing was chosen yet.
  const chosenCockpit = me => one('SELECT cockpit FROM chosen WHERE user_id = ?', me.id)?.cockpit ?? null;
  function chooseCockpit(me, id) {
    if (!Number.isSafeInteger(id) || id < -1) throw new AuthError('bad_request');
    if (id > 0 && !one('SELECT 1 FROM cockpits WHERE id = ? AND user_id = ?', id, me.id)) throw new AuthError('missing_layout', 404);
    run('INSERT INTO chosen (user_id, cockpit) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET cockpit = excluded.cockpit', me.id, id);
  }
  function saveCockpit(me, id, b) {
    const { name, data } = checkLayout(b);
    if (id === null) {
      if (one('SELECT count(*) AS n FROM cockpits WHERE user_id = ?', me.id).n >= MAX_LAYOUTS) throw new AuthError('too_many_layouts', 409);
      return Number(run('INSERT INTO cockpits (user_id, name, data) VALUES (?, ?, ?)', me.id, name, data).lastInsertRowid);
    }
    if (!run('UPDATE cockpits SET name = ?, data = ? WHERE id = ? AND user_id = ?', name, data, id, me.id).changes) throw new AuthError('missing_layout', 404);
    return id;
  }
  function removeCockpit(me, id) {
    if (!run('DELETE FROM cockpits WHERE id = ? AND user_id = ?', id, me.id).changes) throw new AuthError('missing_layout', 404);
    run('UPDATE chosen SET cockpit = 0 WHERE user_id = ? AND cockpit = ?', me.id, id);
  }
  // Choices for the whole installation. Browsers need the Google Maps key to fetch map pictures, so everyone signed in gets it.
  const options = () => ({ google: setting('google_maps'), esri: setting('esri') === 'on', currency: setting('currency') ?? 'EUR', capacity: Number(setting('capacity')) || null, addresses: setting('addresses') === 'on', roads: setting('roads') === 'on', price: setting('price') == null ? null : Number(setting('price')), pull: setting('pull') ?? 'saving' }); // pull: how often the source is asked, saving or standard; price: for charges outside all places, 0 = free, null = none
  function setOptions(b) {
    const { google, esri, currency, capacity, addresses, roads, price, pull } = b, has = v => v !== undefined;
    if (has(google) && (typeof google !== 'string' || google !== '' && !/^[A-Za-z0-9_-]{20,120}$/.test(google))) throw new AuthError('bad_key');
    if (has(esri) && typeof esri !== 'boolean' || has(currency) && !CURRENCIES.has(currency)) throw new AuthError('bad_request');
    if (has(addresses) && typeof addresses !== 'boolean' || has(roads) && typeof roads !== 'boolean') throw new AuthError('bad_request');
    if (has(capacity) && capacity !== null && !(typeof capacity === 'number' && capacity >= 10 && capacity <= 300)) throw new AuthError('bad_capacity');
    if (has(price) && price !== null && !(typeof price === 'number' && price >= 0 && price <= 1e6)) throw new AuthError('bad_price');
    if (has(pull) && !['saving', 'standard'].includes(pull)) throw new AuthError('bad_request');
    if (has(pull)) put('pull', pull);
    if (has(price)) put('price', price === null ? null : String(price));
    if (has(capacity)) put('capacity', capacity === null ? null : String(capacity));
    if (has(addresses)) put('addresses', addresses ? 'on' : null);
    if (has(roads)) put('roads', roads ? 'on' : null);
    if (has(google)) put('google_maps', google || null);
    if (has(esri)) put('esri', esri ? 'on' : null);
    if (has(currency)) put('currency', currency);
    return options();
  }
  // How many lines each user wants to see at once, and the time zone; null means the one of the browser.
  const prefs = me => { const p = one('SELECT page_size, tz FROM prefs WHERE user_id = ?', me.id); return { pageSize: p?.page_size ?? 20, tz: p?.tz ?? null }; };
  function setPrefs(me, { pageSize, tz }) {
    if (pageSize === undefined && tz === undefined || pageSize !== undefined && !isPageSize(pageSize) || tz !== undefined && tz !== null && !zoneName(tz)) throw new AuthError('bad_request');
    const was = prefs(me);
    run('INSERT INTO prefs (user_id, page_size, tz) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET page_size = excluded.page_size, tz = excluded.tz', me.id, pageSize ?? was.pageSize, tz === undefined ? was.tz : tz);
    return prefs(me);
  }
  // The picture of the car each user has chosen; none means the one the source describes.
  const look = me => { const l = one('SELECT model, colour FROM looks WHERE user_id = ?', me.id); return l ? { model: l.model, colour: l.colour } : null; };
  function setLook(me, b) {
    if (b.model === null) run('DELETE FROM looks WHERE user_id = ?', me.id);
    else {
      if (!['m3', 'm30', 'y', 'y0', 's', 's0', 'x', 'x0', 'c'].includes(b.model) || typeof b.colour !== 'string' || !/^#[0-9a-f]{6}$/.test(b.colour)) throw new AuthError('bad_request');
      run('INSERT INTO looks (user_id, model, colour) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET model = excluded.model, colour = excluded.colour', me.id, b.model, b.colour);
    }
    return look(me);
  }
  // Everything from another file of accounts. Everybody has to sign in again.
  function restore(path) {
    replaceTables(db, path, ['users', 'cockpits', 'settings', 'looks', 'prefs', 'chosen'], () => run('DELETE FROM sessions'));
    run("DELETE FROM settings WHERE key = 'setup_code'");
  }
  // Short notes about the whole installation, such as how often lines are recorded (pace).
  const memo = k => { try { return JSON.parse(setting('memo_' + k)); } catch { return null; } }, setMemo = (k, v) => put('memo_' + k, v === null ? null : JSON.stringify(v));
  // How many seconds lie between two recorded lines of a drive or a charge, and the minutes of a short stop.
  const pace = () => { const m = memo('pace'); return Object.fromEntries(Object.entries(PACES).map(([k, l]) => [k, l.includes(m?.[k]) ? m[k] : USUAL_PACE[k]])); };
  function setPace(b) {
    const next = { ...pace() };
    for (const [k, l] of Object.entries(PACES)) if (b[k] !== undefined) { if (!l.includes(b[k])) throw new AuthError('bad_request'); next[k] = b[k]; }
    setMemo('pace', next); return next;
  }
  // For the command line: a forgotten administrator password.
  async function reset(rawName) {
    const name = cleanName(rawName), u = one('SELECT * FROM users WHERE name = ?', name);
    if (!u) return null;
    const pw = randomBytes(12).toString('base64url');
    run('UPDATE users SET hash = ? WHERE id = ?', await hash(pw), u.id); run('DELETE FROM sessions WHERE user_id = ?', u.id);
    return pw;
  }
  return { challenge, login, session, logout, changePassword, users, addUser, editUser, removeUser, cockpits, saveCockpit, removeCockpit, chosenCockpit, chooseCockpit, options, setOptions, setup, setupCode, setupState, endSetup, look, setLook, prefs, setPrefs, restore, memo, setMemo, pace, setPace, reset, close: () => { clearInterval(timer); db.close(); } };
}
