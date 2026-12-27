// Names and prices of places. A name comes from, in this order: a place entered in Nikolane, a name kept with an older
// record, and, if the administrator allows it, the address found by OpenStreetMap. Tables are in the recorder's file.
import { AuthError } from './auth.js';

const RAD = Math.PI / 180;
export const metres = (a, b, c, d) => Math.hypot((c - a) * 111320, (d - b) * 111320 * Math.cos(a * RAD));
const WAIT = 1500, REST = 10 * 60e3, TRIES = 6; // the public service allows one question per second; after a refusal, or when it is out of reach, it is left alone for a while

// `want`: only names and estimates are needed, in a second thread that cannot write (reports.js); a spot without an address is
// handed to it instead of being looked up here.
export default function createPlaces(rec, { allowed, usual = () => null, version = '0', ask = fetch, wait = WAIT, want = null }) {
  if (!want) rec.db.exec(`CREATE TABLE IF NOT EXISTS places (id INTEGER PRIMARY KEY, name TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, radius REAL NOT NULL, price REAL, fee REAL);
    CREATE TABLE IF NOT EXISTS addresses (spot TEXT PRIMARY KEY, name TEXT) WITHOUT ROWID;`);
  // `standard`: the cost was worked out with the default price, because no place was found.
  if (!want && !rec.all('PRAGMA table_info(charges)').some(c => c.name === 'standard')) rec.run('ALTER TABLE charges ADD COLUMN standard INTEGER NOT NULL DEFAULT 0');
  let kept = null; const list = () => kept ??= rec.all('SELECT * FROM places ORDER BY name, id').map(p => ({ ...p }));
  const own = (lat, lon) => lat === null || lon === null ? null : list().map(p => ({ p, d: metres(p.lat, p.lon, lat, lon) })).filter(x => x.d <= x.p.radius).sort((a, b) => a.d - b.d)[0]?.p ?? null;

  /* addresses: asked for one after the other when a page needs them, and kept for good */
  const queue = new Map(); let busy = false, rest = 0, failed = 0;
  async function work() {
    if (busy) return; busy = true;
    while (queue.size && allowed() && Date.now() >= rest) {
      const [spot] = queue.keys(); const [lat, lon] = spot.split(',');
      try {
        const r = await ask(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lon}`, { headers: { 'User-Agent': `Nikolane/${version}` }, signal: AbortSignal.timeout(10000) });
        if (!r.ok) { failed = TRIES; throw new Error('status ' + r.status); }
        rec.run('INSERT OR REPLACE INTO addresses (spot, name) VALUES (?, ?)', spot, addressText(await r.json()));
        queue.delete(spot); failed = 0;
      } catch (e) { if (++failed >= TRIES) { rest = Date.now() + REST; failed = 0; queue.clear(); console.error('address:', e.cause?.code ?? e.message); } } // looking up the server's name in Docker fails now and then
      await new Promise(ok => setTimeout(ok, wait));
    }
    busy = false;
  }
  function name(lat, lon, fence) {
    const p = own(lat, lon); if (p) return p.name;
    if (fence) return fence;
    if (lat === null || lon === null) return null;
    const spot = `${lat.toFixed(4)},${lon.toFixed(4)}`, a = rec.one('SELECT name FROM addresses WHERE spot = ?', spot);
    if (a) return a.name;
    (want ?? seek)(spot);
    return null;
  }
  function seek(spot) { if (allowed() && queue.size < 200 && Date.now() >= rest) { queue.set(spot, true); work(); } }

  /* prices */
  const costAt = (p, kwh, used) => p?.price == null || kwh === null ? null : Math.round((Math.max(kwh, used ?? 0) * p.price + (p.fee ?? 0)) * 100) / 100; // the meter counts what leaves the plug
  // The place's price; outside all places the default price, where 0 means free. A place without a price stays without a cost.
  function estimate(c) {
    const p = own(c.lat, c.lon), price = p ? null : usual();
    return { cost: costAt(p ?? { price }, c.kwh, c.used), standard: !p && price !== null };
  }
  // A charge gets its price when it ends. A price entered later also counts for earlier charges without a cost, and
  // the price of a place replaces the default price.
  function price(id) {
    const c = rec.one('SELECT * FROM charges WHERE id = ? AND (cost IS NULL OR standard = 1)', id); if (!c) return;
    const { cost, standard } = estimate(c); if (cost === null || standard && c.cost !== null) return;
    rec.run('UPDATE charges SET cost = ?, standard = ? WHERE id = ?', cost, standard ? 1 : 0, id);
  }
  const fill = () => { for (const c of rec.all('SELECT id FROM charges WHERE (cost IS NULL OR standard = 1) AND b IS NOT NULL')) price(c.id); };
  // After the default price was changed: costs already worked out stay; without a default price they go.
  function usualChanged() { if (usual() === null) rec.run('UPDATE charges SET cost = NULL, standard = 0 WHERE standard = 1'); else fill(); }
  const number = (v, min, max) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new AuthError('bad_place'); return v; };
  const money = (v, max) => v === null || v === undefined ? null : number(v, 0, max);
  function save(id, b) {
    const n = typeof b.name === 'string' ? b.name.trim() : ''; if (!n || n.length > 60) throw new AuthError('bad_place');
    const v = [n, number(b.lat, -90, 90), number(b.lon, -180, 180), number(b.radius, 10, 2000), money(b.price, 1e6), money(b.fee, 1e6)];
    if (id === null) { if (list().length >= 200) throw new AuthError('bad_place'); rec.run('INSERT INTO places (name, lat, lon, radius, price, fee) VALUES (?, ?, ?, ?, ?, ?)', ...v); }
    else if (!rec.run('UPDATE places SET name = ?, lat = ?, lon = ?, radius = ?, price = ?, fee = ? WHERE id = ?', ...v, id).changes) throw new AuthError('missing_place', 404);
    kept = null;
    fill();
    return list();
  }
  function remove(id) { rec.run('DELETE FROM places WHERE id = ?', id); kept = null; return list(); }
  // The cost of one charge, entered by hand; null removes it.
  function setCost(id, v) { if (!rec.run('UPDATE charges SET cost = ?, standard = 0 WHERE id = ? AND b IS NOT NULL', money(v, 1e9), id).changes) throw new AuthError('missing_place', 404); }
  const reload = () => { kept = null; }; // after the file was changed by others
  return { list, own, name, price, estimate, usualChanged, save, remove, setCost, reload, seek };
}

export function addressText(j) {
  const a = j?.address ?? {}, street = [a.road, a.house_number].filter(Boolean).join(' '), town = a.city ?? a.town ?? a.village ?? a.municipality ?? a.suburb;
  return [j?.name && j.name !== a.road ? j.name : street, town].filter(Boolean).join(', ').slice(0, 200) || null;
}
