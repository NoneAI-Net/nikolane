// The database page of the administrators: a look inside, queries, backups, export and import. Slow work is done by dbtool.js in a process of its own; only changes to the record happen in here.
import { execFile, spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, statfsSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { AuthError, PACES } from './auth.js';
import { attach, replaceTables, shared } from './copy.js';
import { HISTORY_TABLES } from './dbtool.js';

// Nikolane was called Nikolers at first; backups from that time stay usable.
const PART = 2 ** 20, FILE = /^(nikolane|nikolers)-\d{8}-\d{6}\.tar\.gz$/, MIN = 60e3, KINDS = { drives: 'points', charges: 'charge_points' }, PARENT = { drives: 'drive', charges: 'charge' };
const pad = n => String(n).padStart(2, '0'), stamp = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
const int = (v, min, max, usual) => v === undefined || v === null ? usual : Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : (() => { throw new AuthError('bad_request'); })();

export default function createDatabase({ history, auth, record, places, accounts, version, replay = () => {} }) {
  const base = dirname(history), kept = join(base, 'backups'), temp = join(base, 'temp'), { one, all, run, together, db } = record;
  mkdirSync(kept, { recursive: true, mode: 0o700 }); rmSync(temp, { recursive: true, force: true }); mkdirSync(temp, { mode: 0o700 });
  for (const f of readdirSync(kept)) if (f.endsWith('.partial')) rmSync(join(kept, f));

  /* the process beside this one */
  const env = { HISTORY_DB: history, AUTH_DB: auth, SQLITE_TMPDIR: temp, TZ: process.env.TZ ?? 'UTC' }, args = (cmd, o) => ['--max-old-space-size=96', '--disable-warning=ExperimentalWarning', new URL('dbtool.js', import.meta.url).pathname, cmd, JSON.stringify(o)];
  const problem = text => /PROBLEM (\w+)/.exec(text)?.[1];
  let looking = 0;
  const tool = (cmd, o = {}, timeout = 60e3) => new Promise((ok, no) => execFile(process.execPath, args(cmd, o), { env, timeout, killSignal: 'SIGKILL', maxBuffer: 2 ** 24 }, (e, out, err) => {
    if (!e) return ok(JSON.parse(out)); if (e.killed) return no(new AuthError('too_slow', 408));
    const p = problem(err); if (!p) console.error('database:', cmd, err.trim().slice(0, 300) || e.message); no(new AuthError(p ?? 'other', p ? 400 : 500));
  }));
  async function look(cmd, o, timeout) { if (looking >= 3) throw new AuthError('busy', 503); looking++; try { return await tool(cmd, o, timeout); } finally { looking--; } }
  function download(res, headers, name, type, cmd, o) {
    if (looking >= 3) throw new AuthError('busy', 503); looking++;
    const p = spawn(process.execPath, args(cmd, o), { env, stdio: ['ignore', 'pipe', 'pipe'] }); let err = '', open = true; const done = () => { if (open) looking--; open = false; }; p.stderr.on('data', x => { err = (err + x).slice(-500); });
    res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' });
    p.stdout.pipe(res, { end: false }); res.on('close', () => p.kill('SIGKILL'));
    p.on('error', () => { done(); res.destroy(); }); p.on('close', code => { done(); if (code === 0) res.end(); else { if (err) console.error('database:', cmd, err.trim()); res.destroy(); } }); // a broken file must not look complete
  }

  /* one long job at a time; the page asks how far it is */
  let job = null;
  const running = () => { if (job?.running) throw new AuthError('db_busy', 409); };
  function start(kind, fn) {
    running(); const j = job = { id: (job?.id ?? 0) + 1, kind, running: true, step: null, done: 0, total: 0, error: null, result: null, stop: false };
    fn(j).then(r => { j.result = r ?? {}; }, e => { if (!(e instanceof AuthError)) console.error('database:', kind, e.message); j.error = e instanceof AuthError ? e.message : 'other'; }).finally(() => { j.running = false; });
    return state();
  }
  const state = () => { if (!job) return null; const { stop, ...j } = job; return j; };

  /* backups */
  const backups = () => readdirSync(kept).filter(f => FILE.test(f)).sort((a, b) => a.slice(-22) < b.slice(-22) ? 1 : -1).map(name => { const s = statSync(join(kept, name)); return { name, bytes: s.size, at: s.mtimeMs }; });
  const backupPath = name => { const f = join(kept, FILE.test(name ?? '') ? name : '-'); if (!existsSync(f)) throw new AuthError('missing_backup', 404); return f; };
  async function backup(j) { j.step = 'backup'; let name; do name = `nikolane-${stamp()}.tar.gz`; while (existsSync(join(kept, name)) && await new Promise(ok => setTimeout(ok, 1000, true))); const f = join(kept, name); try { await tool('backup', { to: f + '.partial', dir: join(temp, 'backup') }, 30 * MIN); renameSync(f + '.partial', f); } finally { rmSync(f + '.partial', { force: true }); } return { name }; }

  /* uploads come in small pieces: that works behind every proxy and on slow lines */
  let upload = null;
  const drop = () => { upload?.file?.close().catch(() => {}); upload = null; rmSync(join(temp, 'upload'), { recursive: true, force: true }); };
  async function begin({ size }) {
    running(); if (!Number.isSafeInteger(size) || size < 1) throw new AuthError('bad_request'); drop();
    const s = statfsSync(base); if (size * 3 + 5e7 > s.bavail * s.bsize) throw new AuthError('no_space', 507);
    const dir = join(temp, 'upload'); mkdirSync(dir, { recursive: true, mode: 0o700 }); const u = upload = { id: Math.floor(Math.random() * 1e9) + 1, size, got: 0, dir, path: join(dir, 'file'), busy: false, about: null };
    u.file = await open(u.path, 'wx', 0o600); return { id: u.id, part: PART };
  }
  async function piece(id, at, body) {
    const u = upload; if (!u || u.id !== id || u.busy || !u.file || at !== u.got || body.length > PART || u.got + body.length > u.size) throw new AuthError('bad_upload', 409);
    u.busy = true; try { await u.file.write(body, 0, body.length, at); u.got += body.length; } finally { u.busy = false; }
    if (u.got === u.size) { await u.file.close(); u.file = null; }
    return { got: u.got };
  }
  const inspect = id => { const u = upload; if (!u || u.id !== id || u.file) throw new AuthError('bad_upload', 409); return start('inspect', async () => { try { u.about = await tool('unpack', { file: u.path, dir: u.dir }, 30 * MIN); rmSync(u.path); return { about: u.about }; } catch (e) { if (upload === u) drop(); throw e; } }); };

  /* restore: replaces everything with what the file holds */
  function restore(b) {
    if (b.sure !== true || b.car !== true && b.accounts !== true) throw new AuthError('bad_request');
    const own = b.name !== undefined, from = own ? backupPath(b.name) : null, u = upload; if (!own && !u?.about) throw new AuthError('bad_upload', 409);
    return start('restore', async j => {
      if (b.backup !== false) await backup(j);
      j.step = 'restore'; const dir = own ? join(temp, 'restore') : u.dir; let about = u?.about;
      try {
        if (own) { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true, mode: 0o700 }); about = await tool('unpack', { file: from, dir }, 30 * MIN); }
        if (b.car && !about.history || b.accounts && !about.auth) throw new AuthError('not_inside', 409);
        if (b.car) { replaceTables(db, join(dir, 'history.db'), HISTORY_TABLES); fresh(); }
        if (b.accounts) accounts.restore(join(dir, 'auth.db'));
        return { accounts: !!b.accounts };
      } finally { if (own) rmSync(dir, { recursive: true, force: true }); else drop(); }
    });
  }
  // The recorder and the places forget what they had in mind and look at the files again.
  function fresh() { places.reload(); record.restart(); replay(); }

  /* adding drives and charges from elsewhere, without doubles */
  const carId = () => one('SELECT id FROM cars ORDER BY id LIMIT 1')?.id ?? null;
  // What stands in the way of a time from a to b: null when a real entry does, otherwise the incomplete ones to replace.
  // An incomplete entry only says that something happened while nobody listened. Edges may overlap a little.
  function clash(kind, car, a, b) {
    const l = all(`SELECT * FROM ${kind} WHERE car = ? AND a < ? AND (b IS NULL OR b > ?)`, car, b, a).filter(x => { const end = x.b ?? Date.now(), both = Math.min(b, end) - Math.max(a, x.a); return both > Math.min(MIN, (b - a) / 2, (end - x.a) / 2); });
    return l.some(x => !x.partial || x.b === null || kind === 'charges' && x.cost !== null && !x.standard) ? null : l.map(x => x.id);
  }
  /* import: adds what is missing and changes nothing that is there */
  function merge(b) {
    const u = upload; if (!u?.about?.history) throw new AuthError(u?.about ? 'not_inside' : 'bad_upload', 409);
    return start('import', async j => {
      if (b.backup !== false) await backup(j);
      const out = { drives: 0, charges: 0, skipped: 0, places: 0 }, pause = () => new Promise(setImmediate), detach = attach(db, join(u.dir, 'history.db'));
      try {
        const own = carId(), cars = all('SELECT id FROM src.cars ORDER BY id').map(c => c.id), car = own ?? cars[0]; if (cars.length && !cars.includes(car)) throw new AuthError('other_car', 409);
        if (car !== undefined) { const c = shared(db, 'cars'); run(`INSERT OR IGNORE INTO cars (${c}) SELECT ${c} FROM src.cars WHERE id = ?`, car); }
        for (const kind of ['drives', 'charges']) {
          const l = all(`SELECT id, a, b FROM src.${kind} WHERE car = ? AND b IS NOT NULL ORDER BY partial, a, id`, car ?? 0), child = KINDS[kind], c = shared(db, kind, ['id']), d = shared(db, child, [PARENT[kind]]); Object.assign(j, { step: kind, done: 0, total: l.length });
          for (const x of l) {
            if (j.stop) throw new AuthError('stopped', 409);
            together(() => {
              const row = one(`SELECT * FROM src.${kind} WHERE id = ?`, x.id), old = clash(kind, car, x.a, x.b);
              if (!old || row.partial && all(`SELECT 1 FROM ${kind} WHERE car = ? AND a < ? AND b > ?`, car, x.b, x.a).length || row.ref != null && one(`SELECT 1 FROM ${kind} WHERE source = ? AND ref = ?`, row.source, row.ref)) { out.skipped++; return; }
              for (const id of old) run(`DELETE FROM ${kind} WHERE id = ?`, id);
              const id = Number(run(`INSERT INTO ${kind} (${c}) SELECT ${c} FROM src.${kind} WHERE id = ?`, x.id).lastInsertRowid); out[kind]++;
              run(`INSERT INTO ${child} (${PARENT[kind]}, ${d}) SELECT ?, ${d} FROM src.${child} WHERE ${PARENT[kind]} = ?`, id, x.id);
            });
            if (++j.done % 5 === 0) await pause();
          }
        }
        Object.assign(j, { step: 'readings', done: 0, total: 0 }); await pause();
        together(() => {
          for (const t of ['readings', 'versions', 'addresses']) { const c = shared(db, t); if (c.length) run(`INSERT OR IGNORE INTO ${t} (${c}) SELECT ${c} FROM src.${t}${t === 'addresses' ? '' : ` WHERE car = ${Number(car ?? 0)}`}`); }
          // Stretches of time are taken over where nothing is known yet.
          for (const t of ['states', 'sentry']) { const c = shared(db, t, ['id']); if (c.length) run(`INSERT INTO ${t} (${c}) SELECT ${c.map(x => 's.' + x)} FROM src.${t} s WHERE s.car = ? AND s.b IS NOT NULL AND NOT EXISTS (SELECT 1 FROM main.${t} m WHERE m.car = s.car AND m.a < s.b AND coalesce(m.b, 9e15) > s.a) ORDER BY s.a`, car ?? 0); }
          const c = shared(db, 'places', ['id']); if (c.length) out.places = Number(run(`INSERT INTO places (${c}) SELECT ${c.map(x => 's.' + x)} FROM src.places s WHERE NOT EXISTS (SELECT 1 FROM main.places m WHERE m.name = s.name AND abs(m.lat - s.lat) < .0002 AND abs(m.lon - s.lon) < .0002)`).changes);
        });
        return out;
      } finally { detach(); drop(); places.reload(); replay(); }
    });
  }

  // Answers a request of an administrator with [status, body], or writes the answer itself and returns null.
  async function handle(req, res, u, me, { readBody, readRaw, headers }) {
    const [, , , name, id] = u.pathname.split('/'), p = k => u.searchParams.get(k) ?? undefined, route = `${req.method} ${name ?? ''}`, body = () => readBody(req, 16384);
    switch (route) {
      case 'GET ': return [200, { ...await look('info'), version }];
      case 'GET rows': return [200, await look('rows', { file: p('file') === 'auth' ? 'auth' : 'history', table: String(p('table')), page: int(p('page'), 1, 1e9, 1), size: int(p('size'), 5, 50, 20), sort: p('sort'), desc: p('desc') === '1' })];
      case 'POST query': { const { sql } = await body(); if (typeof sql !== 'string' || !sql.trim() || sql.length > 8000) throw new AuthError('bad_request'); const r = await look('query', { sql }, 10e3); if (r.problem) throw new AuthError('bad_sql', 400, { detail: r.problem }); return [200, r]; }
      case 'POST check': await body(); return [200, start('check', async () => ({ files: await tool('check', {}, 10 * MIN) }))];
      case 'GET job': return [200, state()];
      case 'POST stop': await body(); if (job?.running) job.stop = true; return [200, state()];
      case 'GET backups': if (!id) return [200, backups()]; { const f = backupPath(id); res.writeHead(200, { ...headers, 'Content-Type': 'application/gzip', 'Content-Length': statSync(f).size, 'Content-Disposition': `attachment; filename="${id}"`, 'Cache-Control': 'no-store' }); createReadStream(f).on('error', () => res.destroy()).pipe(res); return null; }
      case 'POST backups': await body(); return [200, start('backup', backup)];
      case 'DELETE backups': await body(); running(); rmSync(backupPath(id)); return [200, backups()];
      case 'POST restore': return [200, restore(await body())];
      case 'GET export': {
        const table = p('table'), format = p('format') === 'csv' ? 'csv' : 'json'; if (table !== undefined && !HISTORY_TABLES.includes(table)) throw new AuthError('missing_table', 404);
        if (table) download(res, headers, `nikolane-${table}-${stamp()}.${format}`, format === 'csv' ? 'text/csv; charset=utf-8' : 'application/json', 'table', { table, format }); else download(res, headers, `nikolane-data-${stamp()}.ndjson.gz`, 'application/gzip', 'all', { version });
        return null;
      }
      case 'POST upload': return [200, await begin(await body())];
      case 'POST part': return [200, await piece(int(p('id'), 1, 1e9, 0), int(p('at'), 0, 1e15, 0), await readRaw(req, PART))];
      case 'POST inspect': return [200, inspect((await body()).id)];
      case 'POST import': return [200, merge(await body())];
      case 'GET pace': return [200, { ...accounts.pace(), choices: PACES }];
      case 'POST pace': return [200, { ...accounts.setPace(await body()), choices: PACES }];
    }
    return [404, { error: 'not found' }];
  }
  return { handle, state };
}
