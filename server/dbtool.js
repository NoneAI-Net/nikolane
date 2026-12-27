// Work on the app's database files that may take long: looking around, queries, exports, backups, checking uploads.
// database.js runs it as a process of its own, so the record of the car never waits for it and it can be stopped at
// any time. It opens the live files only for reading.   node dbtool.js <command> <JSON>
import { DatabaseSync, constants as C } from 'node:sqlite';
import { createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readSync, closeSync, rmSync, statSync, statfsSync } from 'node:fs';
import { createGunzip, createGzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';

const FILES = { history: process.env.HISTORY_DB, auth: process.env.AUTH_DB }, SECRET = { users: ['hash'], sessions: ['id'] }; // these never leave the server
export const HISTORY_TABLES = ['cars', 'drives', 'points', 'charges', 'charge_points', 'states', 'readings', 'versions', 'sentry', 'places', 'addresses'];
const AUTH_TABLES = ['users', 'cockpits', 'settings', 'looks', 'prefs', 'chosen'], NEEDED = { history: ['cars', 'drives', 'points', 'charges', 'charge_points', 'places'], auth: ['users', 'settings'] };
class Problem extends Error {}
const open = path => { const db = new DatabaseSync(path, { readOnly: true }); db.exec('PRAGMA busy_timeout = 5000; PRAGMA trusted_schema = OFF; PRAGMA hard_heap_limit = 100000000'); return db; };
const list = db => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(t => t.name);
const columns = (db, t) => db.prepare(`PRAGMA table_info(${t})`).all().map(c => ({ name: c.name, type: c.type, key: c.pk > 0, required: !!c.notnull || c.pk > 0, secret: !!SECRET[t]?.includes(c.name) }));
const size = f => existsSync(f) ? statSync(f).size : 0, free = dir => { const s = statfsSync(dir); return s.bavail * s.bsize; };
const say = v => process.stdout.write(JSON.stringify(v));
const cell = v => typeof v === 'string' && v.length > 300 ? v.slice(0, 300) + '…' : v instanceof Uint8Array ? `(${v.length} B)` : typeof v === 'bigint' ? String(v) : v;

function info() {
  say({ sqlite: process.versions.sqlite, node: process.version, free: free(join(FILES.history, '..')), files: Object.entries(FILES).map(([id, path]) => {
    const db = open(path), one = k => Object.values(db.prepare(`PRAGMA ${k}`).get())[0], owner = new Map(db.prepare('SELECT name, tbl_name FROM sqlite_master').all().map(x => [x.name, x.tbl_name])), bytes = {}, index = {};
    for (const { name, n } of db.prepare('SELECT name, sum(pgsize) AS n FROM dbstat WHERE aggregate = TRUE GROUP BY name').all()) { const t = owner.get(name); if (t) (t === name ? bytes : index)[t] = ((t === name ? bytes : index)[t] ?? 0) + n; }
    return { id, name: path.split('/').at(-1), bytes: size(path), wal: size(path + '-wal'), page: one('page_size'), pages: one('page_count'), unused: one('freelist_count') * one('page_size'), journal: one('journal_mode'), encoding: one('encoding'),
      tables: list(db).map(t => ({ name: t, rows: db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n, bytes: bytes[t] ?? 0, index: index[t] ?? 0, columns: columns(db, t) })) };
  }) });
}
function rows({ file, table, page, size: n, sort, desc }) {
  const db = open(FILES[file]); if (!list(db).includes(table)) throw new Problem('missing_table');
  const c = columns(db, table), keys = c.filter(x => x.key).map(x => x.name), by = c.some(x => x.name === sort && !x.secret) ? [sort, ...keys.filter(k => k !== sort)] : keys, dir = desc ? 'DESC' : 'ASC';
  const total = db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, pages = Math.max(1, Math.ceil(total / n)), at = Math.min(page, pages);
  const q = db.prepare(`SELECT ${c.map(x => x.secret ? 'NULL' : `"${x.name}"`).join(', ')} FROM ${table} ORDER BY ${by.filter(k => !SECRET[table]?.includes(k)).map(k => `"${k}" ${dir}`).join(', ') || 1} LIMIT ? OFFSET ?`); q.setReturnArrays(true);
  say({ columns: c, total, page: at, pages, rows: q.all(n, (at - 1) * n).map(r => r.map(cell)) });
}
// One reading statement over both files. Everything else is refused by SQLite itself, and secrets come out empty.
function query({ sql }) {
  const db = open(FILES.history); db.prepare('ATTACH ? AS accounts').run(FILES.auth);
  const known = new Set([...list(db), ...db.prepare("SELECT name FROM accounts.sqlite_master WHERE type = 'table'").all().map(t => t.name), 'sqlite_master', 'sqlite_schema', 'json_each', 'json_tree']);
  db.setAuthorizer((action, a, b, schema) => {
    if (action === C.SQLITE_SELECT || action === C.SQLITE_RECURSIVE) return C.SQLITE_OK;
    if (action === C.SQLITE_FUNCTION) return /^load_extension$/i.test(b ?? '') ? C.SQLITE_DENY : C.SQLITE_OK;
    if (action === C.SQLITE_READ && schema === null && !b) return C.SQLITE_OK; // a name given by the query itself (WITH)
    if (action !== C.SQLITE_READ || !known.has(a)) return C.SQLITE_DENY;
    return SECRET[a]?.includes(b) ? C.SQLITE_IGNORE : C.SQLITE_OK;
  });
  const t = performance.now(), out = []; let more = false, q;
  try {
    q = db.prepare(sql); q.setReturnArrays(true);
    for (const r of q.iterate()) { if (out.length === 500) { more = true; break; } out.push(r.map(cell)); }
  } catch (e) { say({ problem: e.message.slice(0, 300) }); return; }
  say({ columns: q.columns().map(c => c.name), rows: out, more, ms: Math.round(performance.now() - t) });
}
function check() { say(Object.entries(FILES).map(([id, path]) => { const db = open(path), l = db.prepare('PRAGMA integrity_check(5)').all().map(x => x.integrity_check), f = db.prepare('PRAGMA foreign_key_check').all().length; return { id, good: l.length === 1 && l[0] === 'ok' && !f }; })); }

/* export: open formats for other programs, and one file with all data about the car that can be imported again */
const quote = v => { if (v === null) return ''; let s = String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }; // a spreadsheet must not take a name for a formula
const send = (lines, zip) => pipeline(Readable.from(lines), ...(zip ? [createGzip()] : []), process.stdout);
// Lines are put together to larger pieces, which is much faster.
function* pieces(l) { let s = ''; for (const x of l) { s += x; if (s.length > 65536) { yield s; s = ''; } } if (s) yield s; }
async function exportTable({ table, format }) {
  const db = open(FILES.history); if (!HISTORY_TABLES.includes(table)) throw new Problem('missing_table');
  const q = db.prepare(`SELECT * FROM ${table}`), c = columns(db, table).map(x => x.name); q.setReturnArrays(true);
  await send(pieces(function* () {
    if (format === 'csv') { yield '\ufeff' + c.join(',') + '\r\n'; for (const r of q.iterate()) yield r.map(quote).join(',') + '\r\n'; return; }
    let first = true; yield '['; for (const r of q.iterate()) { yield (first ? '\n' : ',\n') + JSON.stringify(Object.fromEntries(r.map((v, i) => [c[i], v]))); first = false; } yield '\n]\n';
  }()));
}
async function exportAll({ version }) {
  const db = open(FILES.history); db.exec('BEGIN');
  await send(pieces(function* () {
    yield JSON.stringify({ nikolane: 1, version, created: new Date().toISOString() }) + '\n';
    for (const t of HISTORY_TABLES) { const q = db.prepare(`SELECT * FROM ${t}`); q.setReturnArrays(true); yield JSON.stringify({ table: t, columns: columns(db, t).map(x => x.name) }) + '\n'; for (const r of q.iterate()) yield JSON.stringify(r) + '\n'; }
  }()), true);
}

/* backup: a .tar.gz with one clean copy of each file, the same as scripts/backup.sh makes */
function header(name, bytes) {
  const h = Buffer.alloc(512), put = (s, at) => h.write(s, at, 'latin1'), oct = (n, l) => n.toString(8).padStart(l, '0');
  put(name, 0); put(oct(0o600, 7), 100); put(oct(1000, 7), 108); put(oct(1000, 7), 116); put(oct(bytes, 11), 124); put(oct(Math.floor(Date.now() / 1000), 11), 136); put('        ', 148); put('0', 156); put('ustar\u000000', 257);
  put(oct(h.reduce((s, x) => s + x, 0), 6) + '\0 ', 148); return h;
}
async function backup({ to, dir }) {
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    if (free(dir) < 2 * (size(FILES.history) + size(FILES.auth)) + 5e7) throw new Problem('no_space');
    for (const [id, path] of Object.entries(FILES)) { const db = open(path); db.prepare('VACUUM INTO ?').run(join(dir, id + '.db')); db.close(); }
    await pipeline(async function* () {
      for (const id of Object.keys(FILES)) { const f = join(dir, id + '.db'), n = size(f); yield header(id + '.db', n); yield* createReadStream(f); yield Buffer.alloc((512 - n % 512) % 512); }
      yield Buffer.alloc(1024);
    }, createGzip(), createWriteStream(to, { mode: 0o600 }));
    say({ bytes: size(to) });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* uploads: a backup, or an export of all data, becomes checked database files in `dir` */
// Reads exactly n bytes at a time from a stream.
function reader(stream) {
  const it = stream[Symbol.asyncIterator](); let rest = Buffer.alloc(0);
  return async (n, use) => { // calls use(piece) until n bytes are through; false when the stream ends before
    while (n > 0) { if (!rest.length) { const { value, done } = await it.next(); if (done) return false; rest = value; } const p = rest.subarray(0, n); rest = rest.subarray(p.length); n -= p.length; await use?.(p); }
    return true;
  };
}
async function untar(stream, dir, room) {
  const read = reader(stream);
  for (;;) {
    let h = Buffer.alloc(0); if (!await read(512, p => { h = Buffer.concat([h, p]); }) || h.every(x => x === 0)) return;
    const text = (a, b) => h.toString('latin1', a, b).split('\0')[0].trim(), bytes = parseInt(text(124, 136), 8) || 0, name = text(0, 100).replace(/^\.\//, ''), id = ['0', ''].includes(text(156, 157)) && /^(history|auth)\.db$/.exec(name)?.[1];
    if (!text(257, 263).startsWith('ustar') || bytes < 0) throw new Problem('bad_file');
    if ((room -= bytes) < 0) throw new Problem('no_space');
    const out = id && createWriteStream(join(dir, id + '.db'), { flags: 'wx', mode: 0o600 }); let broken = null; if (out) out.on('error', e => { broken = e; });
    const whole = await read(bytes, out && (p => { if (broken) throw new Problem('bad_file'); return out.write(p) ? undefined : new Promise((ok, no) => { out.once('drain', ok); out.once('error', no); }); }));
    if (out) await new Promise(ok => out.end(ok)); if (!whole || broken || !await read((512 - bytes % 512) % 512)) throw new Problem('bad_file');
  }
}
async function unjson(stream, dir, room) {
  const live = open(FILES.history), db = new DatabaseSync(join(dir, 'history.db')); db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; BEGIN');
  for (const t of HISTORY_TABLES) db.exec(live.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(t).sql);
  let add = null, pick = null, first = true;
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line) continue; if ((room -= line.length) < 0) throw new Problem('no_space');
    let j; try { j = JSON.parse(line); } catch { throw new Problem('bad_file'); }
    // The second name is the one before; exports from that time can still be imported.
    if (first) { first = false; if (j?.nikolane !== 1 && j?.nikolers !== 1) throw new Problem('bad_file'); continue; }
    if (Array.isArray(j)) { if (add) try { add.run(...pick.map(i => j[i] ?? null)); } catch { throw new Problem('bad_file'); } continue; }
    if (!HISTORY_TABLES.includes(j?.table) || !Array.isArray(j.columns)) { add = null; continue; }
    const c = columns(db, j.table).map(x => x.name).filter(x => j.columns.includes(x)); pick = c.map(x => j.columns.indexOf(x)); add = c.length ? db.prepare(`INSERT INTO ${j.table} (${c}) VALUES (${c.map(() => '?')})`) : null;
  }
  if (first) throw new Problem('bad_file'); db.exec('COMMIT'); db.close();
}
// Only plain tables with values of the right kind get any further.
function examine(path, id) {
  let db; try { db = open(path); if (db.prepare('PRAGMA integrity_check(1)').get().integrity_check !== 'ok') throw 0; } catch { throw new Problem('bad_file'); }
  const has = list(db), expect = id === 'auth' ? AUTH_TABLES : HISTORY_TABLES;
  if (NEEDED[id].some(t => !has.includes(t))) throw new Problem('bad_file');
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type NOT IN ('table', 'index') OR sql LIKE 'CREATE VIRTUAL%'").get()) throw new Problem('bad_file');
  for (const t of expect.filter(t => has.includes(t))) for (const c of columns(db, t)) if (!/^[a-z_0-9]+$/.test(c.name) || /INT|REAL/i.test(c.type) && db.prepare(`SELECT 1 FROM ${t} WHERE typeof(${c.name}) IN ('text', 'blob') LIMIT 1`).get()) throw new Problem('bad_file');
  if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Problem('bad_file');
  const n = t => has.includes(t) ? db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n : 0;
  if (id === 'auth') { if (!db.prepare("SELECT 1 FROM users WHERE role = 'admin' AND instr(hash, '$') > 0").get()) throw new Problem('bad_file'); return { users: n('users') }; }
  const span = db.prepare('SELECT min(a) AS a, max(b) AS b FROM (SELECT a, b FROM drives UNION ALL SELECT a, b FROM charges)').get();
  return { drives: n('drives'), charges: n('charges'), places: n('places'), from: span.a, to: span.b };
}
async function unpack({ file, dir }) {
  const fd = openSync(file, 'r'), start = Buffer.alloc(2); readSync(fd, start, 0, 2, 0); closeSync(fd);
  const zipped = start[0] === 0x1f && start[1] === 0x8b, raw = createReadStream(file), stream = zipped ? raw.pipe(createGunzip()) : raw, room = free(dir) - 5e7;
  raw.on('error', e => stream.destroy(e)); rmSync(join(dir, 'history.db'), { force: true }); rmSync(join(dir, 'auth.db'), { force: true });
  try {
    const it = stream[Symbol.asyncIterator](), one = await it.next(); if (one.done) throw new Problem('bad_file');
    const again = Readable.from(async function* () { yield one.value; for await (const x of { [Symbol.asyncIterator]: () => it }) yield x; }());
    await (one.value[0] === 0x7b ? unjson : untar)(again, dir, room);
  } catch (e) { throw e instanceof Problem ? e : new Problem(e.code === 'ENOSPC' ? 'no_space' : 'bad_file'); }
  const r = {}; for (const id of ['history', 'auth']) { const f = join(dir, id + '.db'); if (existsSync(f)) r[id] = examine(f, id); }
  if (!r.history && !r.auth) throw new Problem('bad_file'); say(r);
}

const COMMANDS = { info, rows, query, check, table: exportTable, all: exportAll, backup, unpack };
if (process.argv[1]?.endsWith('dbtool.js')) {
  try { await COMMANDS[process.argv[2]](JSON.parse(process.argv[3] || '{}')); } catch (e) {
    if (e.code === 'EPIPE' || e.code === 'ERR_STREAM_PREMATURE_CLOSE') process.exit(0);
    if (!(e instanceof Problem)) console.error(e.message); else console.error('PROBLEM ' + e.message); process.exit(3);
  }
}
