// Three months of an invented car up to this minute, told to the app's own recorder the way a source would, and two accounts.
// start.mjs runs it once before the app. It goes through the days from the oldest to today; each drive, charge and time
// of parking moves the clock (`last`) on. What the car is like at the end goes to car.json, where car.mjs carries on.
import fs from 'node:fs';
import { drive, rng } from './drive.mjs';
import { cabin, outside } from './warmth.mjs';
// The app's own parts, from the folder this is started in (start.mjs).
const [createAuth, createRecorder, createSentry, createPlaces] = await Promise.all(['auth', 'recorder', 'sentry', 'places'].map(async n => (await import(process.cwd() + `/${n}.js`)).default));
// P: positions of the places, R: the routes between them, named 'home>office' (routes.json).
const { P, R } = JSON.parse(fs.readFileSync(new URL('routes.json', import.meta.url))), SEC = 1e3, MIN = 6e4, H = 36e5;
// CAP: the battery's capacity in kWh, FULL: the range of the full battery in km.
const CAP = 75, rand = rng(7), DAYS = 92; let FULL = 505; // the battery ages a little
const file = '/data/history.db', sentry = createSentry(file), rec = createRecorder(file, id => places.price(id)), places = createPlaces(rec, { allowed: () => false, usual: () => .45 });
rec.db.exec('PRAGMA synchronous=OFF');

/* places with a name, and addresses for the others */
const names = { home: ['Home', 120, .31, null], office: ['Office', 150, 0, null], super: ['Supercharger Irschenberg', 150, .49, null] }; // name, radius, price per kWh, fee
for (const [k, [name, radius, price, fee]] of Object.entries(names)) places.save(null, { name, lat: P[k][0], lon: P[k][1], radius, price, fee });
const addr = {
  market: 'Marktstraße, München', climb: 'Kletterhalle, München', lake: 'Seepromenade, Starnberg', salzburg: 'Altstadt, Salzburg', friends: 'Maximilianstraße, Augsburg',
  innsbruck: 'Maria-Theresien-Straße, Innsbruck', bolzano: 'Waltherplatz, Bozen', garda: 'Lungolago, Riva del Garda', memmingen: 'Ladepark, Memmingen', zurich: 'Bahnhofstrasse, Zürich',
  regensburg: 'Ladepark, Regensburg', plzen: 'Náměstí Republiky, Plzeň', prague: 'Staré Město, Praha', linz: 'Hauptplatz, Linz', vienna: 'Ringstraße, Wien', villach: 'Hauptplatz, Villach', ljubljana: 'Stari trg, Ljubljana',
};
// Addresses are kept by position with four decimals. A route may begin or end a little beside its place, so all these
// ends and the spots around them get the address.
for (const [k, v] of Object.entries(addr)) {
  const ends = [P[k], ...Object.entries(R).flatMap(([n, r]) => [...(n.startsWith(k + '>') ? [r.c[0]] : []), ...(n.endsWith('>' + k) ? [r.c.at(-1)] : [])])];
  for (const [la, lo] of ends) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) rec.run('INSERT OR REPLACE INTO addresses VALUES (?,?)', `${(la + dx * 1e-4).toFixed(4)},${(lo + dy * 1e-4).toFixed(4)}`, v);
}

/* the state of the car */
const now = Date.now(), D0 = new Date(now), day = (n, h, m = 0) => +new Date(D0.getFullYear(), D0.getMonth(), D0.getDate() - n, h, m); // n days ago at h:m
// sent: the values told last, odo: odometer in km, E: energy in the battery in kWh, at: where the car is, last: the time reached so far
const sent = {}; let odo = 18342.6, E = CAP * .78, at = 'home', last = 0;
// Tells the recorder what has changed, as a source does, and lets it write that down.
const tell = (t, o) => { for (const [k, v] of Object.entries(o)) if (JSON.stringify(sent[k]) !== JSON.stringify(v)) { sent[k] = v; rec.feed(1, k, v, t); } rec.tick(t + 1000); rec.tick(t + 2000); last = t + 2000; };
// The values that follow from the energy in the battery.
const en = () => { const r = E / CAP * FULL; return { rated_battery_range_km: +r.toFixed(2), ideal_battery_range_km: +r.toFixed(2), battery_level: Math.round(E / CAP * 100), usable_battery_level: Math.round(E / CAP * 100) }; };
const temp = (t, height) => outside(t, now, height);
// The tyres have more pressure when it is warmer.
const press = t => { const p = 2.82 + (temp(t) - 8) * .008; return { tpms_pressure_fl: +p.toFixed(2), tpms_pressure_fr: +(p + .02).toFixed(2), tpms_pressure_rl: +(p - .02).toFixed(2), tpms_pressure_rr: +p.toFixed(2) }; };
let ver = ['2026.26.8', '2026.32.6', '2026.38.10', '2026.44.3'], done = false; // done: the present is reached, nothing more may happen
const start = day(DAYS, 6), inside = cabin(12, start); let high = 515; // height of the place where the car stands
const warmth = (t, heated, height = high) => { const o = temp(t, height); return { outside_temp: o, inside_temp: inside(t, o, heated) }; };
tell(start, { display_name: 'Nikola (Demo)', model: 'Y', trim_badging: '74D', exterior_color: 'DeepBlue', wheel_type: 'Gemini19', version: ver[0], state: 'online', shift_state: 'P', speed: null, power: 0, odometer: odo, elevation: 515, location: { lat: P.home[0], lon: P.home[1] }, ...warmth(start), ...press(start), ...en() });

function park(from, to) { // what happens between two drives
  const watch = at !== 'home', t0 = from; let t = from;
  // Away from home Sentry Mode is on: the car stays awake and uses .2 kWh per hour.
  if (watch) { for (; t < to; t += 4 * MIN) sentry.note(1, true, t); sentry.note(1, true, to - 1000); E -= (to - from) / H * .2; for (let k = from + 5 * MIN; k < to - 5 * MIN; k += 10 * MIN) tell(k, { ...en0(from, to, k), ...warmth(k) }); }
  // At home it falls asleep after 22 minutes and then uses .35 kWh per day.
  else { const z = Math.min(from + 22 * MIN, to); for (; t < z; t += 4 * MIN) sentry.note(1, false, t); for (let k = from + MIN; k < z - MIN; k += 5 * MIN) tell(k, warmth(k)); if (z < to) { tell(z, { state: 'asleep' }); for (; t < to - 1; t += 4 * MIN) sentry.note(1, false, t); E -= (to - from) / 864e5 * .35; } sentry.note(1, false, to - 1000); }
}
// The battery at the time k while the car is watching. E already has the value for the end b.
const en0 = (a, b, k) => { const keep = E; E += (b - k) / H * .2; const r = en(); E = keep; return r; };

// Drives to a place, starting at t. The time before it is filled with parking. false: this drive does not happen.
function go(to, t) {
  if (done || to === at) return false; const tp = temp(t), pts = drive(R[at + '>' + to], 5, rand, tp), o0 = odo; if (t + pts.at(-1).t * SEC + 3 * MIN > now) { done = true; return false; } park(last + 1000, t - 90 * SEC); tell(t - 60 * SEC, { state: 'online', ...warmth(t - 60 * SEC), ...en() });
  const e1 = E; pts.forEach((p, i) => { E = e1 - p.kwh; odo = o0 + p.x; tell(t + p.t * 1000, { ...(i === 0 && { state: 'driving', shift_state: 'D', ...press(t) }), location: { lat: p.la, lon: p.lo }, speed: p.v, power: p.kw, odometer: +odo.toFixed(2), elevation: p.h, ...warmth(t + p.t * 1000, true, p.h), ...en() }); }); high = pts.at(-1).h;
  const e = t + pts.at(-1).t * 1000 + 4000; tell(e, { state: 'online', shift_state: 'P', speed: null, power: 0 }); at = to; last = e + 2000; return true;
}
// Charges until the battery is filled to `target` (0…1). dc: at a fast charger, where the power falls as the battery
// fills; otherwise 11 kW from the wall. 97 % or 92 % of the energy reaches the battery.
function charge(t, target, dc) {
  if (done || t + 10 * MIN > now) return; let k = 0, add = 0, first = true; const volts = dc ? 382 : 231; let tt = Math.max(t, last + 2000); if (!dc && tt > last + 30 * MIN) { park(last + 1000, tt - 60 * SEC); }
  while (E / CAP < target && tt < now - 6 * MIN) {
    const s = E / CAP, kw = dc ? (s < .12 ? 120 + s * 400 : s < .3 ? 172 - (s - .12) * 120 : Math.max(38, 150 - (s - .3) * 190)) : 11; const st = dc ? 15 : 60; // st: seconds until the next values
    tell(tt, { ...(first && { state: 'charging', charging_state: 'Charging', plugged_in: true, charger_phases: dc ? null : 3, supercharger: at === 'super' }), charger_voltage: volts, charger_actual_current: dc ? Math.round(kw * 1000 / volts) : 16, charger_power: Math.round(kw), charge_energy_added: +add.toFixed(2), ...warmth(tt, dc), ...en() }); first = false;
    const d = kw * (dc ? .97 : .92) * st / 3600; add += d; E += d; tt += st * 1000;
  }
  tell(tt, { charge_energy_added: +add.toFixed(2), ...en(), charger_power: 0, charger_actual_current: 0 }); tell(tt + 4000, { state: 'online', charging_state: 'Complete' }); last = tt + 6000;
}

/* the three months, day by day */
const j = () => Math.round((rand() - .5) * 16); // nobody leaves at exactly the same minute
// Long trips at weekends (week counted from today): the way there on Saturday, back on Sunday.
const TRIPS = { 11: ['innsbruck', 'bolzano', 'garda'], 9: ['regensburg', 'plzen', 'prague'], 8: ['memmingen', 'zurich'], 6: ['super', 'salzburg', 'linz', 'vienna'], 4: ['innsbruck', 'bolzano'], 3: ['super', 'salzburg', 'villach', 'ljubljana'], 1: ['innsbruck', 'bolzano', 'garda'] };
// Drives from place to place and charges first wherever the battery would not last to the next one (.23 kWh per km and 7 kWh to spare).
function tour(t, path) { for (const to of path) { if (done) return; const need = R[at + '>' + to].km * .23 + 7; let s = Math.max(t, last + 5 * MIN); t = 0; if (E < need) { charge(s, Math.min(.95, Math.max(.8, (need + 3) / CAP)), at !== 'home'); s = last + 5 * MIN; } go(to, s); } }
for (let n = DAYS - 1; n >= 0; n--) { // n: days ago, w: day of the week (0 = Sunday), k: weeks ago
  const w = new Date(day(n, 12)).getDay(), k = Math.floor(n / 7); FULL -= .12;
  for (const [v, at] of [[1, 70], [2, 40], [3, 9]]) if (n === at) tell(Math.max(last + 1000, day(n, 3)), { version: ver[v] });
  // sat: the week of the Saturday this weekend began with, trip: the long trip of this weekend
  const sat = w === 6 ? k : w === 0 && n < DAYS - 1 ? Math.floor((n + 1) / 7) : -1, trip = n + w % 6 < DAYS - 2 && TRIPS[sat];
  if (trip && w === 6) { if (at === 'home') tour(day(n, 8, 10 + j()), trip); continue; }
  if (trip && w === 0 && at === trip.at(-1)) { tour(day(n, 12, 30 + j()), [...trip.slice(0, -1).reverse(), 'home']); if (E / CAP < .5 && at === 'home') charge(Math.max(last + 35 * MIN, day(n, 21, 30)), .8, false); continue; }
  if (w === 6 && k === 5) { tour(day(n, 8, 10), ['super', 'salzburg']); tour(day(n, 17, 20), ['super', 'home']); continue; }
  if (w === 0 && (k === 2 || k === 7 || k === 10)) { go('friends', day(n, 10, 14 + j())); charge(last + 10 * MIN, .8, false); go('home', day(n, 18, 30)); }
  else if (w === 5 && k % 3 === 0) { go('market', day(n, 12, 30 + j())); go('home', last + 38 * MIN); } // works at home
  else if (w >= 1 && w <= 5) { go('office', day(n, 7, 50 + j())); if (w === 4 && E / CAP < .65) charge(last + 10 * MIN, .8, false); if (w === 4 || w === 2) { go('market', day(n, 17, 15 + j())); go('home', last + 34 * MIN); } else go('home', day(n, 17, 20 + j())); if (w === 3) { go('climb', day(n, 19, 20)); go('home', last + 105 * MIN); } }
  else if (w === 6) { go('market', day(n, 10, 30)); go('home', last + 41 * MIN); if (k % 2 === 0) { go('climb', day(n, 15)); go('home', last + 120 * MIN); } }
  else { go('lake', day(n, 11, 10)); go('home', day(n, 15, 40)); }
  const away = w === 5 && TRIPS[Math.floor((n - 1) / 7)]; // full enough for the trip tomorrow
  if (at === 'home' && E / CAP < (away ? .85 : .5)) charge(Math.max(last + 35 * MIN, day(n, 21, 30)), away ? .95 : .8, false);
}
if (now - last > 4 * MIN) park(last + 1000, now - MIN); tell(now - 30 * SEC, { state: 'online', ...warmth(now - 30 * SEC), ...en() });

/* the accounts, and the state for car.mjs */
const accounts = await createAuth('/data/auth.db'), night = JSON.parse(fs.readFileSync(new URL('cockpit.json', import.meta.url))); // night: a Cockpit layout of the demo's own
await accounts.addUser({ name: 'demo', password: process.env.DEMO_PASS, role: 'user' }); await accounts.addUser({ name: 'admin', password: process.env.ADMIN_PASS, role: 'admin' });
accounts.setOptions({ price: .45, capacity: CAP }); accounts.setPace({ drive: 1, charge: 1, pause: 0 }); /* the car only stands for half a minute between two drives: with pause they would become a single endless one */ for (const u of accounts.users()) { accounts.saveCockpit(u, null, night); accounts.chooseCockpit(u, 0); }
const sum = k => rec.all(`select count(*) n,round(sum(${k})) s from ${k === 'km' ? 'drives' : 'charges'}`)[0];
console.log('past:', JSON.stringify({ drives: sum('km').n, km: sum('km').s, charges: sum('kwh').n, kwh: sum('kwh').s, points: rec.all('select count(*) n from points')[0].n, at, level: Math.round(E / CAP * 100) }));
fs.writeFileSync('/data/car.json', JSON.stringify({ at, odo, E, FULL, sent })); process.exit(0);
