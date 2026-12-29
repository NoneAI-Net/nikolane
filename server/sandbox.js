// The sandbox of the API documentation (/docs): the same questions as in api.js, answered from three weeks of an
// invented car that goes on driving. Everything is in memory and apart from the real record. It is made when somebody
// needs it, forgotten after half an hour without a question, and begins anew after six hours at the latest.
import createAccounts from './auth.js';
import createRecorder from './recorder.js';
import createSentry, { watching } from './sentry.js';
import createPlaces from './places.js';
import createLive from './live.js';
import queries from './queries.js';
import createApi from './api.js';
import invent, { HOME } from './invent.js';

export const LOGIN = { name: 'sandbox', password: 'sandbox' };
const MIN = 60e3, IDLE = 30 * MIN, MOST = 6 * 60 * MIN, DAYS = 21, WORK = { lat: 48.9, lon: 2.4 }, WAY = 9.2;

async function make(version) {
  const accounts = await createAccounts(':memory:'), sentry = createSentry(':memory:'), record = createRecorder(':memory:', id => places.price(id));
  await accounts.addUser({ ...LOGIN, role: 'admin' }); accounts.setOptions({ capacity: 75, price: .45 });
  accounts.setPace({ pause: 0 }); // time is played fast here: the car stands for a minute only, and all its drives would become one
  // Looking up addresses would ask a real service, so it stays off here whatever the option says.
  const places = createPlaces(record, { allowed: () => false, usual: () => accounts.options().price, version }), q = queries(record, sentry, places, () => ({ ...accounts.options(), pause: accounts.pace().pause }));
  places.save(null, HOME); places.save(null, { name: 'Office', ...WORK, radius: 400, price: 0, fee: null });
  let { odo, range, away } = invent(record, sentry, Date.now(), DAYS);
  const live = createLive({ linked: true, onState: (car, values, reliable) => sentry.note(car, watching(values, reliable)), onValue: (car, name, v) => record.feed(car, name, v) });
  const tell = (o, old) => { for (const [k, v] of Object.entries(o)) live.take(1, k, v, old); };
  // The road is invented like the car itself; nobody is asked for it.
  const spot = g => [Number((HOME.lat + .05 * g).toFixed(6)), Number((HOME.lon + .1 * g + .01 * Math.sin(g * 9)).toFixed(6))], road = () => Array.from({ length: 61 }, (_, i) => spot(away ? 1 - i / 60 : i / 60));
  const energy = () => ({ rated_battery_range_km: Number(range.toFixed(2)), ideal_battery_range_km: Number(range.toFixed(2)), battery_level: Math.round(range / 5), usable_battery_level: Math.round(range / 5) });
  tell({ ...record.values(1), ...energy(), state: 'online', heading: 53, locked: true, sentry_mode: false, plugged_in: false, charging_state: 'Disconnected', charge_limit_soc: 80, is_climate_on: false, is_user_present: false, doors_open: false, windows_open: false, trunk_open: false, frunk_open: false, update_available: false, active_route: null }, true);

  // One second in the life of the car: it stands for a minute, drives for about eight, and charges in between, played fast.
  let job = 'stand', left = 5, x = 0, added = 0;
  function second() {
    if (job === 'stand') {
      if (--left > 0) return;
      if (range < 200) { job = 'charge'; added = 0; tell({ state: 'charging', charging_state: 'Charging', plugged_in: true, charger_phases: 3, charger_voltage: 230, charger_actual_current: 16, charger_power: 11, charge_energy_added: 0 }); return; }
      job = 'drive'; x = 0; live.attach(1, 'road', road()); tell({ state: 'driving', shift_state: 'D', is_user_present: true, is_climate_on: true, heading: away ? 233 : 53 }); return;
    }
    if (job === 'charge') {
      if (range < 400) { range += 2; added += .3; tell({ ...energy(), charge_energy_added: Number(added.toFixed(2)), time_to_full_charge: Number(((400 - range) * .15 / 11).toFixed(2)) }); return; }
      job = 'stand'; left = 30; tell({ state: 'online', charging_state: 'Complete', charger_power: 0, charger_actual_current: 0, plugged_in: false }); return;
    }
    const f = x / WAY, speed = Math.round(Math.min(72 + 26 * Math.sin(x * 2.2), 20 + x * 200, 8 + (WAY - x) * 200)), step = speed / 3600; x = Math.min(WAY, x + step); odo += step; range -= step * 1.1;
    const g = away ? 1 - x / WAY : x / WAY, goal = away ? HOME : { name: 'Office', ...WORK };
    tell({ speed, power: Math.round(12 + 24 * Math.cos(x * 2.2)), odometer: Number(odo.toFixed(2)), elevation: Math.round(40 + 30 * Math.sin(f * 6)), location: { lat: spot(g)[0], lon: spot(g)[1] }, ...energy(),
      active_route: { name: goal.name, km: Number((WAY - x).toFixed(1)), min: Math.round((WAY - x) / 1.2), eta: Date.now() + Math.round((WAY - x) / 1.2) * MIN, level: Math.round((range - (WAY - x) * 1.1) / 5), delay: 0, lat: goal.lat, lon: goal.lon } });
    if (x >= WAY) { away = !away; job = 'stand'; left = 60; live.attach(1, 'road', null); tell({ state: 'online', shift_state: 'P', speed: null, power: 0, active_route: null, is_user_present: false, is_climate_on: false }); }
  }
  const beat = setInterval(() => { try { second(); record.tick(); } catch (e) { console.error('sandbox:', e.message); } }, 1000); beat.unref();
  const box = { began: Date.now(), used: Date.now(), live, api: createApi({ name: 'nikolane_sandbox', accounts, places, q, live }), close: () => { clearInterval(beat); live.close(); accounts.close(); sentry.close(); record.close(); } };
  return box;
}

export default function createSandbox(version) {
  let box = null, making = null;
  const drop = () => { box?.close(); box = null; };
  const look = setInterval(() => { if (box && (Date.now() - box.began > MOST || Date.now() - box.used > IDLE && !box.live.open())) drop(); }, MIN); look.unref();
  async function api() {
    if (!box) box = await (making ??= make(version).finally(() => { making = null; }));
    box.used = Date.now(); return box.api;
  }
  return { api, close: () => { clearInterval(look); drop(); } };
}
