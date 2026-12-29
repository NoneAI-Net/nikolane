// The one language in which every source of data speaks to the rest of the app. A source turns what it gets into these
// names and units; nothing outside this folder knows where the values come from.
//   km, km/h, kW, kWh, °C, bar, %, V, A, hours (time_to_full_charge); null = unknown at the moment
const DOORS = ['driver_front', 'driver_rear', 'passenger_front', 'passenger_rear'].flatMap(k => [`${k}_door_open`, `${k}_window_open`]);
export const NUMBERS = ['power', 'speed', 'heading', 'elevation', 'inside_temp', 'outside_temp', 'odometer', 'est_battery_range_km', 'rated_battery_range_km', 'ideal_battery_range_km',
  'battery_level', 'usable_battery_level', 'charge_energy_added', 'charge_limit_soc', 'charger_power', 'charger_voltage', 'charger_actual_current', 'time_to_full_charge',
  'charger_phases', 'charge_current_request', 'charge_current_request_max', 'center_display_state', 'tpms_pressure_fl', 'tpms_pressure_fr', 'tpms_pressure_rl', 'tpms_pressure_rr'];
export const FLAGS = ['locked', 'sentry_mode', 'windows_open', 'doors_open', 'trunk_open', 'frunk_open', 'is_climate_on', 'is_preconditioning', 'plugged_in', 'charge_port_door_open', 'supercharger', 'is_user_present', 'update_available', ...DOORS,
  'tpms_soft_warning_fl', 'tpms_soft_warning_fr', 'tpms_soft_warning_rl', 'tpms_soft_warning_rr'];
export const TEXTS = ['shift_state', 'charging_state', 'climate_keeper_mode', 'version', 'update_version', 'scheduled_charging_start_time', 'display_name', 'model', 'trim_badging', 'exterior_color', 'wheel_type'];
// What the car is doing. The recorder begins and ends drives, charges and parking with it.
export const STATES = ['online', 'driving', 'charging', 'updating', 'asleep', 'offline'];
export const FIELDS = ['state', ...NUMBERS, ...FLAGS, ...TEXTS, 'location', 'active_route'];

const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const spot = v => num(v?.lat) !== null && num(v?.lon) !== null && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180;
const KIND = new Map([...NUMBERS.map(k => [k, num]), ...FLAGS.map(k => [k, v => typeof v === 'boolean' ? v : null]), ...TEXTS.map(k => [k, v => typeof v === 'string' && v ? v.slice(0, 200) : null]),
  ['state', v => STATES.includes(v) ? v : undefined],
  ['location', v => spot(v) ? { lat: v.lat, lon: v.lon } : undefined],
  ['active_route', v => v && typeof v.name === 'string' && v.name ? { name: v.name.slice(0, 200), km: num(v.km), min: num(v.min), eta: num(v.eta), level: num(v.level), delay: num(v.delay), lat: num(v.lat), lon: num(v.lon) } : null],
]);
// The value as the app may use it; undefined when it must not be passed on at all.
export const clean = (name, v) => KIND.get(name)?.(v);
