// Tesla's own answer about a car (vehicle_data) in the language of fields.js. Tesla counts in miles.
const MILE = 1.609344, num = v => typeof v === 'number' && Number.isFinite(v) ? v : null, km = v => num(v) === null ? null : v * MILE, open = v => num(v) === null ? null : v !== 0;
const MODELS = { models: 'S', models2: 'S', lychee: 'S', modelx: 'X', tamarind: 'X', model3: '3', modely: 'Y', cybertruck: 'Cybertruck' };
const any = l => l.some(v => v === true) ? true : l.every(v => v === false) ? false : null;

export const gearOf = v => ['D', 'R', 'N', 'P'].includes(v) ? v : null;
// What the car is doing, from the few values that tell it.
export const doing = v => ['D', 'R', 'N'].includes(v.shift_state) ? 'driving' : ['Charging', 'Starting'].includes(v.charging_state) ? 'charging' : v.installing ? 'updating' : 'online';

export function place(d) {
  // In China the usual position is shifted on purpose; the native one is the true one when it is marked as such.
  const own = d?.native_type === 'wgs' && num(d.native_latitude) !== null && num(d.native_longitude) !== null, lat = num(own ? d.native_latitude : d?.latitude), lon = num(own ? d.native_longitude : d?.longitude);
  return lat === null || lon === null ? undefined : { lat, lon };
}
export function route(d, now) {
  if (typeof d?.active_route_destination !== 'string' || !d.active_route_destination) return null;
  const min = num(d.active_route_minutes_to_arrival);
  return { name: d.active_route_destination, km: km(d.active_route_miles_to_arrival), min, eta: min === null ? null : now + min * 60e3, level: num(d.active_route_energy_at_arrival), delay: num(d.active_route_traffic_minutes_delay), lat: num(d.active_route_latitude), lon: num(d.active_route_longitude) };
}

// Whether the car hangs on a Tesla Supercharger; null when it does not say. Other fast chargers often come without a brand.
const supercharger = c => [c.fast_charger_brand, c.fast_charger_type].some(x => /^(tesla|supercharger)$/i.test(x)) ? true : c.fast_charger_present === false ? false : null;

// Parts that are missing in an answer are left out, so they do not wipe what is known.
export function values(data, now = Date.now()) {
  const { drive_state: d, charge_state: c, climate_state: k, vehicle_state: s, vehicle_config: g } = data, out = {};
  if (d) {
    const at = place(d);
    Object.assign(out, { shift_state: gearOf(d.shift_state) ?? 'P', speed: gearOf(d.shift_state) && d.shift_state !== 'P' ? num(d.speed) === null ? 0 : Math.round(d.speed * MILE) : null, power: num(d.power), active_route: route(d, now), ...(num(d.heading) !== null && { heading: d.heading }), ...(at && { location: at }) });
  }
  if (c) Object.assign(out, {
    battery_level: num(c.battery_level), usable_battery_level: num(c.usable_battery_level), rated_battery_range_km: km(c.battery_range), ideal_battery_range_km: km(c.ideal_battery_range), est_battery_range_km: km(c.est_battery_range),
    charging_state: c.charging_state ?? null, plugged_in: c.charging_state ? c.charging_state !== 'Disconnected' : null, charge_energy_added: num(c.charge_energy_added), charge_limit_soc: num(c.charge_limit_soc), charger_power: num(c.charger_power), charger_voltage: num(c.charger_voltage),
    charger_actual_current: num(c.charger_actual_current), charger_phases: num(c.charger_phases), charge_current_request: num(c.charge_current_request), charge_current_request_max: num(c.charge_current_request_max), time_to_full_charge: num(c.time_to_full_charge),
    charge_port_door_open: c.charge_port_door_open ?? null, supercharger: supercharger(c), scheduled_charging_start_time: num(c.scheduled_charging_start_time) ? new Date(c.scheduled_charging_start_time * 1000).toISOString() : null,
  });
  if (k) Object.assign(out, { inside_temp: num(k.inside_temp), outside_temp: num(k.outside_temp), is_climate_on: k.is_climate_on ?? null, is_preconditioning: k.is_preconditioning ?? null, climate_keeper_mode: k.climate_keeper_mode ?? null });
  if (s) {
    const doors = { driver_front: open(s.df), driver_rear: open(s.dr), passenger_front: open(s.pf), passenger_rear: open(s.pr) }, windows = { driver_front: open(s.fd_window), driver_rear: open(s.rd_window), passenger_front: open(s.fp_window), passenger_rear: open(s.rp_window) }, soft = s.software_update ?? {};
    Object.assign(out, {
      ...(s.vehicle_name && { display_name: s.vehicle_name }), ...(s.car_version && { version: s.car_version.split(' ')[0] }), ...(num(s.odometer) !== null && { odometer: km(s.odometer) }), locked: s.locked ?? null, sentry_mode: s.sentry_mode ?? null, is_user_present: s.is_user_present ?? null, center_display_state: num(s.center_display_state),
      ...Object.fromEntries(Object.entries(doors).map(([n, v]) => [n + '_door_open', v])), ...Object.fromEntries(Object.entries(windows).map(([n, v]) => [n + '_window_open', v])), doors_open: any(Object.values(doors)), windows_open: any(Object.values(windows)), frunk_open: open(s.ft), trunk_open: open(s.rt),
      ...Object.fromEntries(['fl', 'fr', 'rl', 'rr'].flatMap(n => [['tpms_pressure_' + n, num(s['tpms_pressure_' + n])], ['tpms_soft_warning_' + n, s['tpms_soft_warning_' + n] ?? null]])),
      update_available: soft.status === undefined ? null : ['available', 'scheduled', 'downloading', 'downloading_wifi_wait'].includes(soft.status), update_version: soft.version?.trim() || null, installing: soft.status === 'installing',
    });
  }
  if (g) for (const [name, v] of Object.entries({ model: MODELS[g.car_type] ?? (/^model([sxy3])/.exec(g.car_type ?? '')?.[1].toUpperCase()), trim_badging: g.trim_badging?.toUpperCase(), exterior_color: g.exterior_color, wheel_type: g.wheel_type })) if (v) out[name] = v;
  return out;
}
