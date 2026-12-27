// Source: Tesla's Owner API, the one behind Tesla's own phone app. It is not documented or supported for others and may
// stop at any time. This app only reads: it sends no commands and never wakes the car.
import { createHash } from 'node:crypto';
import request from './http.js';
import createStream from './stream.js';
import { doing, values } from './tesla.js';

const SEC = 1e3, MIN = 60 * SEC;
export const REGIONS = {
  world: { auth: 'https://auth.tesla.com', api: 'https://owner-api.teslamotors.com', stream: 'wss://streaming.vn.teslamotors.com/streaming/' },
  china: { auth: 'https://auth.tesla.cn', api: 'https://owner-api.vn.cloud.tesla.cn', stream: 'wss://streaming.vn.cloud.tesla.cn/streaming/' },
};
const PARTS = 'charge_state;climate_state;closures_state;drive_state;location_data;vehicle_config;vehicle_state';
export const PACE = { asleep: 30 * SEC, driving: 5 * SEC, streamed: 15 * SEC, charging: 10 * SEC, parked: 20 * SEC, watching: MIN, idle: 10 * MIN, quiet: 20 * MIN };
const PUSHED = ['shift_state', 'speed', 'power', 'odometer', 'heading', 'location']; // newer in the stream than in an answer

export class SourceError extends Error { constructor(code, extra = {}) { super(code); Object.assign(this, extra); } }
const keyOf = vin => createHash('sha256').update('nikolane:' + vin).digest('hex').slice(0, 16);

// The questions themselves. `secrets` = { refresh, access, until }; keep(secrets) must store them before they are used,
// because Tesla may make the old refresh token worthless as soon as it hands out a new one.
export function createApi({ region, secrets, keep, ask = request, agent, now = Date.now }) {
  const at = REGIONS[region]; let s = secrets, renewing = null;
  async function renew() {
    const r = await ask(at.auth + '/oauth2/v3/token', { method: 'POST', headers: { 'user-agent': agent }, body: { grant_type: 'refresh_token', client_id: 'ownerapi', refresh_token: s.refresh, scope: 'openid email offline_access' } });
    if (r.status === 429) throw new SourceError('limit', { wait: after(r) });
    if (r.status >= 500) throw new SourceError('unreachable'); if (r.status === 403) throw new SourceError('refused');
    if (r.status !== 200 || typeof r.json?.access_token !== 'string') throw new SourceError('login');
    s = { refresh: r.json.refresh_token ?? s.refresh, access: r.json.access_token, until: now() + (Number(r.json.expires_in) || 3600) * SEC }; await keep(s);
  }
  const fresh = () => renewing ??= renew().finally(() => { renewing = null; });
  const after = r => Math.min(6 * 60 * MIN, Math.max(5 * MIN, (Number(r.headers?.['retry-after']) || 0) * SEC));
  async function get(path) {
    if (!s.access || now() > s.until - 10 * MIN) await fresh();
    for (let again = false; ; again = true) {
      const r = await ask(at.api + path, { headers: { authorization: 'Bearer ' + s.access, 'user-agent': agent } });
      if (r.status === 401 && !again) { await fresh(); continue; }
      if (r.status === 200 && r.json?.response) return r.json.response;
      throw new SourceError({ 401: 'login', 403: 'refused', 404: 'no_car', 408: 'away', 429: 'limit' }[r.status] ?? 'unreachable', r.status === 429 ? { wait: after(r) } : {});
    }
  }
  const cars = async () => (await get('/api/1/products')).filter(c => c.vin && c.id_s).map(c => ({ key: keyOf(c.vin), id: c.id_s, stream: String(c.vehicle_id), state: c.state, name: c.display_name || 'Tesla' }));
  return { cars, state: async id => (await get(`/api/1/vehicles/${id}`)).state, data: id => get(`/api/1/vehicles/${id}/vehicle_data?endpoints=${encodeURIComponent(PARTS)}`), token: () => s.access };
}

// What an administrator enters: { token, region }. Answers with what is to be kept and the cars of the account.
async function check({ token, region = 'world' }, { ask, agent }) {
  const t = typeof token === 'string' ? token.replace(/\s+/g, '') : ''; if (!Object.hasOwn(REGIONS, region)) throw new SourceError('bad_input'); if (t.length < 20 || t.length > 5000 || !/^[\w.~+/=-]+$/.test(t)) throw new SourceError('login');
  let secrets = { refresh: t }; const cars = await createApi({ region, secrets, keep: v => { secrets = v; }, ask, agent }).cars();
  return { config: { region }, secrets, cars: cars.map(({ key, name }) => ({ key, name })) };
}

function create({ config, secrets, car, keep, say, status, ask, agent, now = Date.now, Socket }) {
  const api = createApi({ region: config.region, secrets, keep, ask, agent, now }), known = {}; let me = null, awake = false, calm = null, quiet = 0, failed = 0, pushed = 0, timer = null, on = false, over = false, busy = false, hurry = false, stream = null;
  const listen = () => { if (!over) stream?.start(); }; // an answer may still arrive after stop()
  function tell(v) { Object.assign(known, v); const { installing, ...rest } = v; say({ ...rest, state: doing(known) }); }
  // The stream may be the first to notice that the car sets off; then everything else is asked for at once.
  function push(v) {
    const was = doing(known); pushed = now(); if (!awake) return; // the state comes first
    tell(v); if (doing(known) !== was) { calm = null; quiet = 0; poke(); }
  }
  function sleeps(state) { awake = false; calm = null; quiet = 0; stream?.stop(); say({ state: state === 'asleep' ? 'asleep' : 'offline' }); }
  // Asks once and says how long to wait before the next time; null means that somebody has to do something first.
  async function step() {
    try {
      if (!me) { const l = await api.cars(); me = l.find(c => c.key === car); if (!me) throw new SourceError('no_car'); stream = config.stream === false ? null : createStream({ url: REGIONS[config.region].stream, tag: me.stream, token: api.token, onValues: push, Socket }); }
      const resting = now() < quiet;
      if (!awake || resting) { // this question lets a sleeping car sleep
        const state = await api.state(me.id); failed = 0; status('ok'); if (state !== 'online') { sleeps(state); return PACE.asleep; }
        if (resting) { listen(); return PACE.asleep; }
      }
      const v = values(await api.data(me.id), now()); awake = true; failed = 0; status('ok'); listen();
      if (now() - pushed < 5 * SEC) for (const k of PUSHED) delete v[k];
      tell(v); return pace();
    } catch (e) {
      if (!(e instanceof SourceError) && e.code !== 'no_answer') console.error('car data:', e.message); // never the request itself
      if (e.message === 'away') { failed = 0; awake = false; return 5 * SEC; }
      const code = e instanceof SourceError ? e.message : 'unreachable'; failed++;
      if (code === 'unreachable') { if (failed > 1) status(code); return Math.min(10 * MIN, 15 * SEC * 2 ** Math.min(failed, 6)); }
      status(code); if (code !== 'limit') stream?.stop();
      return { limit: e.wait, refused: 60 * MIN, no_car: 60 * MIN }[code] ?? null;
    }
  }
  function pace() {
    const doingNow = doing(known); if (doingNow === 'driving') { calm = null; return stream?.ready() ? PACE.streamed : PACE.driving; }
    if (doingNow === 'charging') { calm = null; return PACE.charging; }
    if (known.sentry_mode) { calm = null; return PACE.watching; } // it does not sleep anyway
    if (doingNow === 'updating' || known.is_user_present || known.is_climate_on || known.is_preconditioning || known.doors_open || known.trunk_open || known.frunk_open || known.locked === false) { calm = null; return PACE.parked; }
    // Questions about its values keep a car awake. When nothing goes on they pause, so that it can fall asleep.
    calm ??= now(); if (now() - calm >= PACE.idle) { quiet = now() + PACE.quiet; calm = now() - PACE.idle; return PACE.asleep; }
    return PACE.parked;
  }
  async function loop() {
    if (!on || busy) return; busy = true; hurry = false; const wait = await step(); busy = false;
    if (on && wait !== null) timer = setTimeout(loop, hurry ? 0 : wait);
  }
  function poke() { hurry = true; if (on && !busy) { clearTimeout(timer); timer = setTimeout(loop, 0); } }
  return { start() { on = true; over = false; status('connecting'); loop(); }, stop() { on = false; over = true; clearTimeout(timer); stream?.stop(); }, step, push };
}
export default { id: 'owner', ready: true, official: false, lacks: [], check, create };
