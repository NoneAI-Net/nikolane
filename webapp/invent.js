// Days of an invented car, told to the recorder the way a source does: only values that change, in any order.
// 500 km of range are 75 kWh; every kilometre costs 1.1 km of range, every stay 2 km. Charged at home for 0.30 per kWh.
const SEC = 1e3, MIN = 60 * SEC;
export const HOME = { name: 'Home', lat: 48.85, lon: 2.3, radius: 100, price: .3, fee: null };

export default function invent(record, sentry, now = Date.now(), days = 60) {
  const sent = {}, today = new Date(now); let odo = 10000, range = 400, away = false, t = 0, last = 0;
  const tell = (at, o) => { t = at; for (const [k, v] of Object.entries(o).sort(() => Math.random() - .5)) if (JSON.stringify(sent[k]) !== JSON.stringify(v)) { sent[k] = v; record.feed(1, k, v, at); } record.tick(at + 1 * SEC); record.tick(at + 2 * SEC); };
  const energy = () => ({ rated_battery_range_km: range, ideal_battery_range_km: range, battery_level: Math.round(range / 5), usable_battery_level: range / 5 });
  const start = +new Date(today.getFullYear(), today.getMonth(), today.getDate() - days, 6);
  tell(start, { display_name: 'Demo', model: '3', trim_badging: '74D', exterior_color: 'DeepBlue', wheel_type: 'Pinwheel18', version: '2026.44.1', state: 'online', shift_state: 'P', speed: null, power: 0,
    odometer: odo, elevation: 40, location: { lat: 48.85, lon: 2.3 }, inside_temp: 21, outside_temp: 8, tpms_pressure_fl: 2.9, tpms_pressure_fr: 2.9, tpms_pressure_rl: 2.8, tpms_pressure_rr: 2.8, ...energy() });
  for (let i = 0; i < days * 2; i++) { // twice a day, there and back
    const d = new Date(start); t = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + (i >> 1), i % 2 ? 16 : 7); if (t + 5 * 60 * MIN > now) break;
    const km = 12 + ((i >> 1) % 5) * 6, o = odo, r = range, t0 = t;
    for (let g = 0; g <= 180; g++) {
      const f = away ? 1 - g / 180 : g / 180; odo = o + km * g / 180; range = r - km * 1.1 * g / 180;
      tell(t0 + g * 10 * SEC, { ...(g === 0 && { state: 'driving', shift_state: 'D' }), location: { lat: 48.85 + .05 * f, lon: 2.3 + .1 * f + .01 * Math.sin(f * 9) }, speed: Math.round(60 + 40 * Math.sin(g / 9)), power: Math.round(14 + 22 * Math.sin(g / 7)), odometer: odo, elevation: Math.round(40 + 30 * Math.sin(g / 30)), ...energy() });
    }
    tell(t0 + 1805 * SEC, { state: 'online', shift_state: 'P', speed: null, power: 0 }); away = !away; last = t0 + 1805 * SEC;
    if (!away && range < 200) { // charging at home
      const a = range, t1 = t0 + 90 * MIN, kwh = (400 - a) * .15;
      for (let g = 0; g <= 180; g++) { range = a + (400 - a) * g / 180; tell(t1 + g * MIN, { ...(g === 0 && { state: 'charging', charger_phases: 3, charger_voltage: 230 }), charger_actual_current: kwh / .9 / 3 / .69, charger_power: Math.round(kwh / .9 / 3), charge_energy_added: kwh * g / 180, ...energy() }); }
      tell(t1 + 180 * MIN + 5 * SEC, { state: 'online', charger_power: 0, charger_actual_current: 0 }); last = t1 + 180 * MIN + 5 * SEC;
    }
    for (let k = 0; k < 10; k++) sentry?.note(1, k < 6, last + k * MIN);
    range -= 2; tell(last + 60 * MIN, energy()); // lost while parked
  }
  tell(Math.max(last + 61 * MIN, now - 3 * MIN), { inside_temp: 19 });
  return { odo, range, away };
}
