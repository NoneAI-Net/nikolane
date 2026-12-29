// The source of the demo (see server/source/index.js): an invented car that drives on and on in real time, day and night.
// Between two drives it stands for half a minute. Charging is played fast, about a minute and a half, so that there is
// nearly always a drive to watch.
import fs from 'node:fs';
import { drive, rng } from './drive.mjs';
import { cabin, outside } from './warmth.mjs';
// P: positions of the places, R: the routes between them, named 'home>office'.
const { P, R } = JSON.parse(fs.readFileSync(new URL('routes.json', import.meta.url)));
// CAP: the battery's capacity in kWh. The past (past.mjs) has left the rest in car.json: at: where the car is, odo: odometer,
// E: energy in the battery in kWh, FULL: range of the full battery in km, sent: the values told last.
const CAP = 75, rand = rng(Date.now()), was = {}, wait = ms => new Promise(r => setTimeout(r, ms));
let say = () => {};
const NAMES = { home: 'Home', office: 'Office', market: 'Marktstraße', climb: 'Kletterhalle', lake: 'Seepromenade', super: 'Supercharger Irschenberg', salzburg: 'Salzburg', friends: 'Augsburg', innsbruck: 'Innsbruck', bolzano: 'Bolzano', garda: 'Riva del Garda', memmingen: 'Memmingen', zurich: 'Zürich', regensburg: 'Regensburg', plzen: 'Plzeň', prague: 'Praha', linz: 'Linz', vienna: 'Wien', villach: 'Villach', ljubljana: 'Ljubljana' };
let { at, odo, E, FULL, sent } = JSON.parse(fs.readFileSync('/data/car.json'));

const tell = o => { const news = {}; for (const [k, v] of Object.entries(o)) { const t = JSON.stringify(v); if (was[k] !== t) { was[k] = t; news[k] = v; } } say(news); };
const two = v => Math.round(v * 100) / 100;
const energy = () => { const r = E / CAP * FULL, l = Math.round(E / CAP * 100); return { rated_battery_range_km: two(r), ideal_battery_range_km: two(r), est_battery_range_km: two(r * .86), battery_level: l, usable_battery_level: l }; };
// Charging is played fast, so the clock of the temperatures runs ahead by `ahead`.
const inside = cabin(sent.inside_temp, Date.now()); let high = sent.elevation, ahead = 0;
const warmth = heated => { const o = outside(Date.now(), Date.now(), high); return { outside_temp: o, inside_temp: inside(Date.now() + ahead, o, heated) }; };
const all = v => Object.fromEntries(['driver_front', 'driver_rear', 'passenger_front', 'passenger_rear'].flatMap(k => [[k + '_door_open', v], [k + '_window_open', v]]));

async function go(to) {
  const pts = drive(R[`${at}>${to}`], 1, rand, warmth(false).outside_temp), end = pts.at(-1), e0 = E, o0 = odo;
  tell({ locked: false, is_user_present: true, center_display_state: 3, sentry_mode: false, driver_front_door_open: true, doors_open: true, is_climate_on: true }); await wait(6000);
  tell({ driver_front_door_open: false, doors_open: false, locked: true, ...warmth(true) }); await wait(4000);
  const t0 = Date.now();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], left = Math.max(0, end.x - p.x); E = e0 - p.kwh; odo = o0 + p.x; high = p.h;
    tell({ ...(i === 0 && { state: 'driving', shift_state: 'D' }), location: { lat: p.la, lon: p.lo }, speed: p.v, power: p.kw, elevation: p.h, odometer: two(odo), ...(i < pts.length - 1 && { heading: p.hd }), ...(i % 5 === 0 && warmth(true)), ...energy(),
      ...(i % 5 === 0 && { active_route: { name: NAMES[to], km: left, min: (end.t - p.t) / 60, eta: Date.now() + (end.t - p.t) * 1000, level: Math.round((e0 - end.kwh) / CAP * 100), delay: 0, lat: P[to][0], lon: P[to][1] } }) });
    await wait(Math.max(0, t0 + (p.t + 1) * 1000 - Date.now()));
  }
  at = to; tell({ state: 'online', shift_state: 'P', speed: null, power: 0, active_route: null, is_climate_on: false }); await wait(5000);
  tell({ is_user_present: false, center_display_state: 0, sentry_mode: at !== 'home' });
}
async function charge(target, dc) {
  let added = 0; const volts = dc ? 382 : 231; tell({ plugged_in: true, charge_port_door_open: true, charging_state: 'Starting' }); await wait(5000);
  const part = (target * CAP - E) / 28;
  while (E / CAP < target - .001) {
    const s = E / CAP, kw = dc ? s < .12 ? 120 + s * 400 : s < .3 ? 172 - (s - .12) * 120 : Math.max(38, 150 - (s - .3) * 190) : 11;
    tell({ state: 'charging', charging_state: 'Charging', charger_phases: dc ? null : 3, supercharger: at === 'super', charger_voltage: volts, charger_actual_current: dc ? Math.round(kw * 1000 / volts) : 16, charge_current_request: dc ? 500 : 16, charge_current_request_max: dc ? 500 : 16, charger_power: Math.round(kw),
      charge_energy_added: two(added), time_to_full_charge: two(Math.max(0, .8 - s) * CAP / kw), ...warmth(dc), ...energy() });
    await wait(3000); added += part; E += part; ahead += part / kw * 36e5;
  }
  tell({ charge_energy_added: two(added), ...energy(), charger_power: 0, charger_actual_current: 0, time_to_full_charge: 0 }); await wait(3000); tell({ state: 'online', charging_state: 'Complete' }); await wait(5000);
  tell({ plugged_in: false, charge_port_door_open: false, charging_state: 'Disconnected' });
}

async function live() {
  tell({ ...Object.fromEntries(['display_name', 'model', 'trim_badging', 'exterior_color', 'wheel_type', 'version', 'tpms_pressure_fl', 'tpms_pressure_fr', 'tpms_pressure_rl', 'tpms_pressure_rr'].map(k => [k, sent[k]])),
    state: 'online', shift_state: 'P', speed: null, power: 0, heading: 20, elevation: sent.elevation, odometer: two(odo), location: sent.location, active_route: null, ...energy(),
    update_available: false, update_version: null, charge_limit_soc: 80, locked: true, sentry_mode: at !== 'home', windows_open: false, doors_open: false, trunk_open: false, frunk_open: false, is_climate_on: false, is_preconditioning: false,
    plugged_in: false, charging_state: 'Disconnected', charge_port_door_open: false, is_user_present: false, climate_keeper_mode: 'off', center_display_state: 0, ...warmth(false), ...all(false),
    tpms_soft_warning_fl: false, tpms_soft_warning_fr: false, tpms_soft_warning_rl: false, tpms_soft_warning_rr: false });
  await wait(500);
  // From every place on to the neighbour it has not seen for the longest time.
  const seen = { [at]: 1 };
  for (let n = 2; ; n++) {
    await wait(10e3);
    const to = Object.keys(R).filter(k => k.startsWith(at + '>')).map(k => k.split('>')[1]).sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0) || rand() - .5)[0], need = R[`${at}>${to}`].km * .23 + 7;
    if (E < need) await charge(Math.min(.95, Math.max(.8, (need + 3) / CAP)), at !== 'home');
    await go(to); seen[to] = n; await wait(10e3);
  }
}

export default { id: 'demo', ready: true, official: false, lacks: [], create: ({ say: tellApp, status }) => ({
  start() { say = tellApp; status('ok'); live().catch(e => { console.error('car:', e); process.exit(1); }); }, // Docker starts the demo again
  stop() { say = () => {}; },
}) };
