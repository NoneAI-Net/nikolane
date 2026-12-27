// Tesla tells whether Sentry Mode is on now but not when it was, so the web app writes it down
// itself: stretches of time in which the state was known. Times without a record stay unknown, never guessed.
import { DatabaseSync } from 'node:sqlite';

const MIN = 60e3, BRIDGE = 5 * MIN; // a shorter gap with the same state before and after is closed

// true, false, or null when it cannot be known. A car asleep or driving is not watching; a car out of
// reach may be, and without a connection the last value may be long out of date.
export function watching(v, reliable) {
  if (!reliable || !v.state || ['offline'].includes(v.state)) return null;
  if (v.state === 'asleep' || v.state === 'driving') return false;
  return typeof v.sentry_mode === 'boolean' ? v.sentry_mode : null;
}

// How long (in ms) the sorted, separate stretches [from, to] cover the time from a to b.
export function covered(list, a, b) {
  let lo = 0, hi = list.length, sum = 0;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m][1] <= a) lo = m + 1; else hi = m; }
  for (; lo < list.length && list[lo][0] < b; lo++) sum += Math.min(b, list[lo][1]) - Math.max(a, list[lo][0]);
  return sum;
}

// What the queries ask of the record.
export function readSentry(db) {
  const read = db.prepare('SELECT active, a, b FROM sentry WHERE car = ? AND b > ? AND a < ? ORDER BY a, id'), first = db.prepare('SELECT min(a) AS a FROM sentry WHERE car = ?');
  // Stretches with a known state, and those with Sentry Mode on, between two times.
  function between(car, a, b) {
    const known = [], on = [];
    for (const r of read.iterate(car, a, b)) { const p = known.at(-1); if (p && r.a <= p[1]) p[1] = Math.max(p[1], r.b); else known.push([r.a, r.b]); if (r.active) on.push([r.a, r.b]); }
    return { known, on };
  }
  return { between, first: car => first.get(car).a };
}

export default function createSentry(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS sentry (id INTEGER PRIMARY KEY, car INTEGER NOT NULL, active INTEGER NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sentry_time ON sentry (car, b);`);
  const last = db.prepare('SELECT id, active, b FROM sentry WHERE car = ? ORDER BY b DESC, id DESC LIMIT 1'), add = db.prepare('INSERT INTO sentry (car, active, a, b) VALUES (?, ?, ?, ?)');
  const extend = db.prepare('UPDATE sentry SET b = ? WHERE id = ?'), { between, first } = readSentry(db);
  const open = new Map(); // car -> whether the newest stretch is still being observed

  // Called at every change and once a minute.
  function note(car, on, now = Date.now()) {
    if (on === null) { open.set(car, false); return; }
    const l = last.get(car), active = +on;
    if (l && now < l.b) return; // the clock was set back
    if (l && l.active === active && now - l.b <= BRIDGE) extend.run(now, l.id);
    else {
      const joined = l && open.get(car) && now - l.b <= 2 * MIN;
      if (joined) extend.run(now, l.id);
      add.run(car, active, now, now);
    }
    open.set(car, true);
  }
  const since = car => { const l = last.get(car); if (!l?.active || !open.get(car)) return null; return db.prepare('SELECT a FROM sentry WHERE id = ?').get(l.id).a; };
  return { note, between, since, first, close: () => db.close() };
}
