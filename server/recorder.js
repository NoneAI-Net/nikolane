// Writes down what the source tells (source/fields.js): drives, charges, states and readings while parked.
// Values arrive one by one and only when they change, in any order. So they are collected for a second and
// then written as one line. All times are given by the caller (ms), which also allows replaying old data.
import { DatabaseSync } from 'node:sqlite';
import { simplify } from './track.js';

export const IDLE = 5 * 60e3; // while parked, small changes are written at most this often
const SEC = 1e3, MIN = 60 * SEC;
const STEP = SEC;            // lines are at least this far apart, and values have this long to arrive together
const BEAT = 15 * SEC;       // while driving, a line is written at least this often
const LOST = 15 * MIN;       // out of reach for longer than this ends a drive or charge
const AWAY = new Set(['offline', 'asleep']); // the car says nothing; what it did goes on until it is back
const CAR = { display_name: 'name', model: 'model', trim_badging: 'badge', exterior_color: 'colour', wheel_type: 'wheels' };
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;

// onCharge(id) is called when a charge has ended. pace() tells how many seconds should lie between two lines of a
// drive or a charge; one second means every change.
export default function createRecorder(path, onCharge, pace = () => ({ drive: 1, charge: 1 })) {
  const db = new DatabaseSync(path);
  /* The columns, for all tables. Times are ms since 1970 (UTC), lengths km, temperatures °C, energies kWh, powers kW.
       a, b             when it began and ended; b is empty while it goes on
       ..._a, ..._b     the value at the beginning and at the end: km_a and km_b are the odometer, lat_a and lon_a the position
       at               the time of a single line (points, charge_points, readings, versions)
       level, usable    the battery in per cent; `usable` leaves out what a cold battery cannot give at the moment
       rated, ideal     the range in km the car shows, worked out by Tesla in two ways; `rated` is used where it is known
       km               drives: the distance; everywhere else: the odometer
       kwh, kwh_km      drives: energy from the measured power, and the km it was measured on (gaps are left out)
       kwh, used        charges: energy that reached the battery, and energy drawn from the plug
       peak, dc         charges: the highest power, and whether it was a fast charger (1) or alternating current (0)
       supercharger     charges: whether the car named a Tesla Supercharger; empty when it did not say
       cost, standard   charges: the price paid, and whether it comes from the default price (places.js adds this column)
       place, place_a   names that came with imported data; the names of places.js are looked up by position when they are shown
       track            drives: the simplified route as JSON [[lat, lon], ...], for the map of the statistics
       fl, fr, rl, rr   tyre pressures in bar: front left, front right, rear left, rear right
     The API gives most of them other names: driveOut() and chargeOut() in queries.js. */
  // `source` and `ref` tell where a line comes from, so that older data can be added later without doubles.
  // `partial`: this app was not listening. Only what changed in the meantime is known, not when exactly.
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS cars (id INTEGER PRIMARY KEY, name TEXT, model TEXT, badge TEXT, colour TEXT, wheels TEXT);
    CREATE TABLE IF NOT EXISTS drives (id INTEGER PRIMARY KEY, car INTEGER NOT NULL, a INTEGER NOT NULL, b INTEGER, km REAL, km_a REAL, km_b REAL, speed_max REAL, outside REAL,
      level_a REAL, level_b REAL, rated_a REAL, rated_b REAL, ideal_a REAL, ideal_b REAL, place_a TEXT, place_b TEXT, lat_a REAL, lon_a REAL, lat_b REAL, lon_b REAL, kwh REAL, kwh_km REAL, track TEXT, partial INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'own', ref INTEGER, UNIQUE (source, ref));
    CREATE INDEX IF NOT EXISTS drives_time ON drives (car, a);
    CREATE TABLE IF NOT EXISTS points (drive INTEGER NOT NULL REFERENCES drives(id) ON DELETE CASCADE, at INTEGER NOT NULL, lat REAL, lon REAL, speed REAL, power REAL, km REAL, elevation REAL,
      level REAL, rated REAL, ideal REAL, outside REAL, PRIMARY KEY (drive, at)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS charges (id INTEGER PRIMARY KEY, car INTEGER NOT NULL, a INTEGER NOT NULL, b INTEGER, kwh REAL, used REAL, peak REAL, dc INTEGER, cost REAL, km REAL, lat REAL, lon REAL, place TEXT,
      level_a REAL, level_b REAL, rated_a REAL, rated_b REAL, ideal_a REAL, ideal_b REAL, partial INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'own', ref INTEGER, UNIQUE (source, ref));
    CREATE INDEX IF NOT EXISTS charges_time ON charges (car, a);
    CREATE TABLE IF NOT EXISTS charge_points (charge INTEGER NOT NULL REFERENCES charges(id) ON DELETE CASCADE, at INTEGER NOT NULL, level REAL, usable REAL, kwh REAL, kw REAL, volts REAL, amps REAL, phases REAL,
      rated REAL, ideal REAL, outside REAL, PRIMARY KEY (charge, at)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS states (id INTEGER PRIMARY KEY, car INTEGER NOT NULL, state TEXT NOT NULL, a INTEGER NOT NULL, b INTEGER);
    CREATE INDEX IF NOT EXISTS states_time ON states (car, a);
    CREATE TABLE IF NOT EXISTS readings (car INTEGER NOT NULL, at INTEGER NOT NULL, lat REAL, lon REAL, km REAL, level REAL, usable REAL, rated REAL, ideal REAL, inside REAL, outside REAL,
      fl REAL, fr REAL, rl REAL, rr REAL, PRIMARY KEY (car, at)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS versions (car INTEGER NOT NULL, at INTEGER NOT NULL, version TEXT NOT NULL, PRIMARY KEY (car, at)) WITHOUT ROWID;`);
  for (const t of ['states', 'readings', 'versions']) if (!db.prepare(`PRAGMA table_info(${t})`).all().some(c => c.name === 'source')) db.exec(`ALTER TABLE ${t} ADD COLUMN source TEXT NOT NULL DEFAULT 'own'`);
  // `mean`: the power is the average since the line before, not the value of that moment.
  if (!db.prepare('PRAGMA table_info(points)').all().some(c => c.name === 'mean')) db.exec('ALTER TABLE points ADD COLUMN mean INTEGER');
  // The temperature inside came later than the one outside.
  for (const t of ['points', 'charge_points']) if (!db.prepare(`PRAGMA table_info(${t})`).all().some(c => c.name === 'inside')) db.exec(`ALTER TABLE ${t} ADD COLUMN inside REAL`);
  if (!db.prepare('PRAGMA table_info(charges)').all().some(c => c.name === 'supercharger')) db.exec('ALTER TABLE charges ADD COLUMN supercharger INTEGER');
  const cache = new Map(), sql = s => { let q = cache.get(s); if (!q) cache.set(s, q = db.prepare(s)); return q; };
  const one = (s, ...a) => sql(s).get(...a) ?? null, all = (s, ...a) => sql(s).all(...a), run = (s, ...a) => sql(s).run(...a);
  const insert = (table, o) => { const k = Object.keys(o); return Number(run(`INSERT OR REPLACE INTO ${table} (${k}) VALUES (${k.map(() => '?')})`, ...Object.values(o)).lastInsertRowid); };
  const update = (table, id, o) => run(`UPDATE ${table} SET ${Object.keys(o).map(k => k + ' = ?')} WHERE id = ?`, ...Object.values(o), id);
  function together(fn) { db.exec('BEGIN IMMEDIATE'); try { fn(); db.exec('COMMIT'); } catch (e) { if (db.isTransaction) db.exec('ROLLBACK'); throw e; } }

  const cars = new Map();
  const car = id => { if (!cars.has(id)) cars.set(id, { id, v: {}, state: null, first: null, drive: null, charge: null, dirty: null, heard: 0, wrote: 0, line: null }); return cars.get(id); };
  const where = v => ({ lat: v.location?.lat ?? null, lon: v.location?.lon ?? null });
  const battery = v => ({ level: num(v.battery_level), rated: num(v.rated_battery_range_km), ideal: num(v.ideal_battery_range_km) });
  const ends = (k, x) => ({ ['level_' + k]: x.level, ['rated_' + k]: x.rated, ['ideal_' + k]: x.ideal });

  // With wider steps some changes are not written at once. `due` remembers that there is something to write.
  const every = job => pace()[job] * SEC, done = (x, t) => { x.last = t; x.due = false; x.wrote = true; };

  /* drives */
  // Between two lines the power goes up and down. With wider steps its average is written, so the energy stays right.
  function weigh(d, power, t) {
    if (d.seen !== null && power !== null && t > d.seen) { const ms = Math.min(t - d.seen, MIN); d.sum += power * ms; d.ms += ms; }
    d.seen = t;
  }
  const afresh = (d, t) => { d.seen = t; d.sum = d.ms = 0; };
  function drivePoint(c, t) {
    const d = c.drive, v = c.v; if (t <= d.last) t = d.last + 1;
    weigh(d, num(v.power), t); const mean = every('drive') > STEP && d.ms > 0, power = mean ? Math.round(d.sum / d.ms * 100) / 100 : num(v.power); afresh(d, t);
    insert('points', { drive: d.id, at: t, ...where(v), speed: num(v.speed), power, km: num(v.odometer), elevation: num(v.elevation), ...battery(v), inside: num(v.inside_temp), outside: num(v.outside_temp), ...(mean && { mean: 1 }) });
    done(d, t);
  }
  function openDrive(c, t) {
    c.drive = { id: insert('drives', { car: c.id, a: t }), last: t - 1, top: num(c.v.speed), away: null, end: null, due: false, wrote: false, seen: t, sum: 0, ms: 0 };
  }
  // `at` with the values of now, or null to end with the last line there is.
  function closeDrive(c, at) {
    const d = c.drive; c.drive = null;
    together(() => {
      if (at !== null) { const now = c.drive; c.drive = d; drivePoint(c, at); c.drive = now; }
      const p = all('SELECT * FROM points WHERE drive = ? ORDER BY at', d.id), first = k => p.find(x => x[k] !== null)?.[k] ?? null, last = k => p.findLast(x => x[k] !== null)?.[k] ?? null;
      const km = first('km') === null ? null : last('km') - first('km'), out = p.filter(x => x.outside !== null), at1 = p.find(x => x.lat !== null), at2 = p.findLast(x => x.lat !== null), m = measured(p);
      if (p.length < 2 || !(km >= .01)) { run('DELETE FROM drives WHERE id = ?', d.id); return; } // only moved the lever
      update('drives', d.id, { b: p.at(-1).at, km, km_a: first('km'), km_b: last('km'), speed_max: Math.max(d.top ?? 0, ...p.map(x => x.speed ?? 0)), outside: out.length ? out.reduce((s, x) => s + x.outside, 0) / out.length : null,
        level_a: first('level'), level_b: last('level'), rated_a: first('rated'), rated_b: last('rated'), ideal_a: first('ideal'), ideal_b: last('ideal'),
        lat_a: at1?.lat ?? null, lon_a: at1?.lon ?? null, lat_b: at2?.lat ?? null, lon_b: at2?.lon ?? null, kwh: m.length ? sumOf(m, 'kwh') : null, kwh_km: sumOf(m, 'km'),
        track: JSON.stringify(simplify(p.filter(x => x.lat !== null).map(x => [Number(x.lat.toFixed(5)), Number(x.lon.toFixed(5))]), 10)) });
    });
  }

  /* charges */
  function chargePoint(c, t) {
    const h = c.charge, v = c.v; if (t <= h.last) t = h.last + 1;
    insert('charge_points', { charge: h.id, at: t, ...battery(v), usable: num(v.usable_battery_level), kwh: num(v.charge_energy_added), kw: num(v.charger_power), volts: num(v.charger_voltage), amps: num(v.charger_actual_current), phases: num(v.charger_phases), inside: num(v.inside_temp), outside: num(v.outside_temp) });
    // Once named it stays: with the last values of a charge the cable may already be out.
    if (typeof v.supercharger === 'boolean') run('UPDATE charges SET supercharger = max(coalesce(supercharger, 0), ?) WHERE id = ?', +v.supercharger, h.id);
    done(h, t);
  }
  function openCharge(c, t) { c.charge = { id: insert('charges', { car: c.id, a: t, km: num(c.v.odometer), ...where(c.v) }), last: t - 1, top: num(c.v.charger_power), away: null, end: null, due: false, wrote: false }; }
  function closeCharge(c, at) {
    const h = c.charge; c.charge = null;
    together(() => {
      if (at !== null) { const now = c.charge; c.charge = h; chargePoint(c, at); c.charge = now; }
      const p = all('SELECT * FROM charge_points WHERE charge = ? ORDER BY at', h.id), a = p[0], b = p.at(-1);
      if (p.length < 2) { run('DELETE FROM charges WHERE id = ?', h.id); return; }
      update('charges', h.id, { b: b.at, kwh: energyAdded(p), used: energyUsed(p), peak: Math.max(h.top ?? 0, ...p.map(x => x.kw ?? 0)), dc: +!p.some(x => x.phases > 0), ...ends('a', a), ...ends('b', b), ...(c.v.location && where(c.v)) });
    });
    if (one('SELECT 1 FROM charges WHERE id = ?', h.id)) onCharge?.(h.id);
  }

  /* parked */
  function reading(c, t) {
    const v = c.v, r = { ...where(v), km: num(v.odometer), ...battery(v), usable: num(v.usable_battery_level) }; if (r.level === null && r.km === null) return;
    const key = JSON.stringify([r.km, r.level, r.usable, r.rated, r.ideal]);
    if (key === c.line && t - c.wrote < IDLE) return;
    insert('readings', { car: c.id, at: t, ...r, inside: num(v.inside_temp), outside: num(v.outside_temp), fl: num(v.tpms_pressure_fl), fr: num(v.tpms_pressure_fr), rl: num(v.tpms_pressure_rl), rr: num(v.tpms_pressure_rr) });
    c.line = key; c.wrote = t;
  }
  // The newest odometer and battery values on record.
  const known = id => one(`SELECT * FROM (SELECT at, km, level, rated, ideal FROM (SELECT * FROM readings WHERE car = ?1 AND level IS NOT NULL ORDER BY at DESC LIMIT 1)
    UNION ALL SELECT b, km_b, level_b, rated_b, ideal_b FROM (SELECT * FROM drives WHERE car = ?1 AND b IS NOT NULL ORDER BY b DESC LIMIT 1)
    UNION ALL SELECT b, km, level_b, rated_b, ideal_b FROM (SELECT * FROM charges WHERE car = ?1 AND b IS NOT NULL ORDER BY b DESC LIMIT 1)) ORDER BY at DESC LIMIT 1`, id);
  // Driven or charged while nobody was listening: the difference is written down as one partial entry.
  function gap(c, t) {
    const was = known(c.id), now = { km: num(c.v.odometer), ...battery(c.v) }; if (!was || t <= was.at) return;
    const span = { car: c.id, a: was.at, b: t, partial: 1, ...ends('a', was), ...ends('b', now) }, up = now.level !== null && was.level !== null && now.level - was.level >= 3;
    if (now.km !== null && was.km !== null && now.km - was.km >= .5) insert('drives', { ...span, km: now.km - was.km, km_a: was.km, km_b: now.km, lat_b: where(c.v).lat, lon_b: where(c.v).lon, ...(up && { level_a: null, level_b: null, rated_a: null, rated_b: null, ideal_a: null, ideal_b: null }) });
    if (up) insert('charges', { ...span, km: now.km, ...where(c.v) });
  }

  /* what the car is doing */
  function remember(c, state, t) {
    const l = one('SELECT * FROM states WHERE car = ? AND b IS NULL ORDER BY id DESC LIMIT 1', c.id);
    if (l?.state === state) return;
    if (l) run('UPDATE states SET b = ? WHERE id = ?', Math.max(t, l.a), l.id);
    if (state) run('INSERT OR IGNORE INTO cars (id) VALUES (?)', c.id);
    if (state) insert('states', { car: c.id, state, a: t, b: null });
  }
  // The first state after a start. What was open then may still be going on.
  function resume(c, t) {
    c.first = null;
    const drive = one('SELECT id, (SELECT max(at) FROM points WHERE drive = drives.id) AS last, a FROM drives WHERE car = ? AND b IS NULL ORDER BY id DESC LIMIT 1', c.id);
    const charge = one('SELECT id, (SELECT max(at) FROM charge_points WHERE charge = charges.id) AS last, a FROM charges WHERE car = ? AND b IS NULL ORDER BY id DESC LIMIT 1', c.id);
    let missed = true;
    if (drive) { c.drive = { id: drive.id, last: drive.last ?? drive.a, top: null, away: null, end: null, due: false, wrote: true, seen: null, sum: 0, ms: 0 }; if (c.state === 'driving' && t - c.drive.last < LOST) missed = false; else closeDrive(c, null); }
    if (charge) { c.charge = { id: charge.id, last: charge.last ?? charge.a, top: null, away: null, end: null, due: false, wrote: true }; if (c.state === 'charging' && t - c.charge.last < LOST) missed = false; else closeCharge(c, null); }
    if (missed) gap(c, t);
    if (c.state === 'driving' && !c.drive) openDrive(c, t);
    if (c.state === 'charging' && !c.charge) openCharge(c, t);
    remember(c, c.state, t); c.dirty = t;
  }
  const JOBS = [['drive', 'driving', openDrive, closeDrive], ['charge', 'charging', openCharge, closeCharge]], POINT = { drive: drivePoint, charge: chargePoint };
  function setState(c, state, t) {
    if (state === c.state) return;
    c.state = state;
    if (c.first !== null) return; // still collecting after the start
    for (const [job, name, open, close] of JOBS) {
      const x = c[job];
      if (x && state === name && x.end === null && (x.away === null || t - x.last < LOST)) { x.away = null; if (job === 'drive') afresh(x, t); continue; } // back after a short time
      if (x?.end != null) close(c, x.end);
      else if (x && AWAY.has(state)) { if (x.away === null) { if (x.due) POINT[job](c, t); x.away = t; } continue; }
      else if (x && x.away !== null && t - x.last >= LOST) { close(c, null); c.missed = true; }
      else if (x) x.end = t; // its last values may still arrive
      if (state === name) open(c, t);
    }
    remember(c, state, t); c.dirty ??= t;
  }

  const going = c => ['drive', 'charge'].find(k => c[k] && c[k].away === null && c[k].end === null);
  function look(c, t) {
    if (c.first !== null) { if (c.state && t - c.first >= 2 * STEP) resume(c, c.first + 2 * STEP); else return; }
    for (const [job, , , close] of JOBS) {
      const x = c[job]; if (!x) continue;
      if (x.end !== null) { if (t - x.end >= STEP) { close(c, x.end); c.line = null; c.dirty ??= x.end; } }
      else if (t - Math.max(x.last, c.heard) >= LOST || x.away !== null && t - x.last >= LOST) { close(c, null); c.missed = true; c.line = null; } // the source or the car fell silent
    }
    if (c.dirty !== null && t - c.dirty >= STEP) {
      const at = c.dirty + STEP; c.dirty = null;
      if (c.missed && !AWAY.has(c.state) && c.state) { c.missed = false; gap(c, (c.drive ?? c.charge)?.last + 1 || at); }
      const job = going(c);
      if (job) { c[job].due = true; if (!c[job].wrote || every(job) <= STEP || at - c[job].last >= every(job)) POINT[job](c, at); }
      else if (!c.drive && !c.charge && !AWAY.has(c.state)) reading(c, at);
      return;
    }
    const job = going(c); if (!job) return;
    if (c[job].due && t - c[job].last >= every(job)) POINT[job](c, t);
    else if (job === 'drive' && t - c.drive.last >= Math.max(BEAT, every(job)) && t - c.heard < MIN) drivePoint(c, t);
  }

  // One value from the source. `v` is already checked by clean() in source/fields.js.
  function feed(id, name, v, t = Date.now()) {
    const c = car(id); look(c, t);
    c.heard = t;
    if (name === 'state') { if (c.state === null && c.first === null) c.first = t; setState(c, v, t); return; }
    if (c.v[name] === v) return;
    if (name === 'power' && c.drive && c.drive.away === null) weigh(c.drive, num(c.v.power), t);
    // The end of a charge: what was charged since the last line counts with the power it had until now.
    if (['charger_power', 'charger_actual_current', 'charger_voltage'].includes(name) && !v && c.v[name] > 0 && c.charge && c.charge.away === null && every('charge') > STEP && t - c.charge.last > STEP) chargePoint(c, t);
    c.v[name] = v;
    if (name === 'speed' && c.drive && c.drive.end === null) c.drive.top = Math.max(c.drive.top ?? 0, v ?? 0);
    if (name === 'charger_power' && c.charge && c.charge.end === null) c.charge.top = Math.max(c.charge.top ?? 0, num(v) ?? 0);
    if (CAR[name]) { run('INSERT OR IGNORE INTO cars (id) VALUES (?)', id); run(`UPDATE cars SET ${CAR[name]} = ? WHERE id = ?`, v, id); return; }
    if (name === 'version') { if (v && one('SELECT version FROM versions WHERE car = ? ORDER BY at DESC LIMIT 1', id)?.version !== v) insert('versions', { car: id, at: t, version: v }); return; }
    c.dirty ??= t;
  }
  // To be called about twice a second.
  const tick = (t = Date.now()) => { for (const c of cars.values()) look(c, t); };
  // Forgets the values in memory, because the tables have other content after a restore or an import. The caller then
  // sends all values again (fresh() in database.js), and the first state is looked at as after a start: see resume().
  function restart() { cars.clear(); }

  // The newest values since the start of this app.
  const values = id => cars.get(id)?.v ?? {};

  return { feed, tick, restart, values, all, one, run, together, db, close: () => db.close() };
}

const sumOf = (l, k) => l.reduce((s, x) => s + x[k], 0);
// Energy from the measured power, piece by piece between two lines. Longer gaps are left out together with their
// distance, so they do not distort the average. An average power belongs to a step of up to a minute, and a line can
// come a little late.
export function measured(points) {
  const p = points.filter(x => x.power !== null && x.km !== null), out = [];
  for (let i = 1; i < p.length; i++) { const gap = p[i].at - p[i - 1].at; if (gap <= (p[i].mean ? 90e3 : 60e3)) out.push({ at: p[i - 1].km, from: p[i - 1].at, to: p[i].at, km: p[i].km - p[i - 1].km, kwh: (p[i].mean ? p[i].power : (p[i].power + p[i - 1].power) / 2) * gap / 36e5 }); }
  return out;
}
// The car counts what was added since it was plugged in, sometimes from an earlier charge, and starts again at 0.
export function energyAdded(p) {
  let sum = 0, was = null;
  for (const { kwh } of p) { if (kwh === null) continue; if (was !== null) sum += kwh >= was ? kwh - was : kwh; was = kwh; }
  return was === null ? null : sum;
}
// Energy from the plug. The power is only given in whole kW; voltage and current are finer, but the number of
// phases the car names is not always the number in use, so the one that fits the power best is taken.
export function energyUsed(p) {
  const fits = p.filter(x => x.phases > 0 && x.volts > 0 && x.amps > 0 && x.kw > 0), va = fits.reduce((s, x) => s + x.volts * x.amps / 1000, 0), kw = fits.reduce((s, x) => s + x.kw, 0);
  const best = va ? [1, Math.sqrt(3), 2, 3].reduce((a, b) => Math.abs(b - kw / va) < Math.abs(a - kw / va) ? b : a) : null;
  const power = x => x.phases > 0 && best && x.volts !== null && x.amps !== null ? best * x.volts * x.amps / 1000 : x.kw;
  let sum = 0; for (let i = 1; i < p.length; i++) { const w = power(p[i]); if (w > 0) sum += w * (p[i].at - p[i - 1].at) / 36e5; }
  return sum || null;
}
