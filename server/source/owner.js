// Source: Tesla's Owner API, the one behind Tesla's own phone app. It is not documented or supported for others and may
// stop at any time. This app only reads: it sends no commands and never wakes the car.
import { createHash } from 'node:crypto';
import request from './http.js';
import { CLIENT, SCOPE, answer, start } from './signin.js';
import createStream from './stream.js';
import { doing, values } from './tesla.js';
import { FIELDS } from './fields.js';

const SEC = 1e3, MIN = 60 * SEC;
export const REGIONS = {
  world: { auth: 'https://auth.tesla.com', api: 'https://owner-api.teslamotors.com', stream: 'wss://streaming.vn.teslamotors.com/streaming/' },
  china: { auth: 'https://auth.tesla.cn', api: 'https://owner-api.vn.cloud.tesla.cn', stream: 'wss://streaming.vn.cloud.tesla.cn/streaming/' },
};
const PARTS = 'charge_state;climate_state;closures_state;drive_state;location_data;vehicle_config;vehicle_state';
// How long it waits between two questions. `pull` tells the choice of the administrators: { saving, drive }. SAVING asks less
// often where little is lost. While driving without the stream, the questions follow the recording interval (`drive`,
// seconds): what is not written need not be asked for. More often than every five seconds it never asks.
export const SAVING = { asleep: MIN, streamed: 30 * SEC, slow: MIN };
export const PACE = { asleep: 30 * SEC, driving: 5 * SEC, streamed: 15 * SEC, charging: 10 * SEC, slow: 10 * SEC, parked: 20 * SEC, watching: MIN, idle: 10 * MIN, quiet: 20 * MIN };
const PUSHED = ['shift_state', 'speed', 'power', 'odometer', 'heading', 'location']; // newer in the stream than in an answer

export class SourceError extends Error { constructor(code, extra = {}) { super(code); Object.assign(this, extra); } }
const keyOf = vin => createHash('sha256').update('nikolane:' + vin).digest('hex').slice(0, 16);

const after = r => Math.min(6 * 60 * MIN, Math.max(5 * MIN, (Number(r.headers?.['retry-after']) || 0) * SEC));

// For the log when there is no car in Tesla's list: how many entries it has and what their fields are called, never a value.
const shape = (all, region) => { const names = o => Object.keys(o ?? {}).filter(k => /^[a-z_]{1,40}$/i.test(k)).slice(0, 60).join(' '); return `car data: no car in Tesla's list (${region}), ` + (Array.isArray(all) ? `${all.length} entries${all.slice(0, 5).map(o => `; ${names(o)}`).join('')}` : `which is no list: ${names(all)}`); };

// For the log, once after each start: the names of what the car's first answer has no value for. Some are normal, such as the speed of a parked car.
const gaps = v => `car data: first answer received; without a value: ${FIELDS.filter(k => k !== 'state' && (v[k] ?? null) === null).join(' ') || 'nothing'}`;
const KNOWN = ['online', 'asleep', 'offline'];

// Asks for tokens: with a refresh token, or with the code of a sign-in.
async function tokens({ region, ask = request, agent, now = Date.now }, body, old) {
  const r = await ask(REGIONS[region].auth + '/oauth2/v3/token', { method: 'POST', headers: { 'user-agent': agent }, body: { client_id: CLIENT, ...body } });
  if (r.status === 429) throw new SourceError('limit', { wait: after(r) });
  if (r.status >= 500) throw new SourceError('unreachable'); if (r.status === 403) throw new SourceError('refused');
  const refresh = r.json?.refresh_token ?? old; if (r.status !== 200 || typeof r.json?.access_token !== 'string' || typeof refresh !== 'string') throw new SourceError('login');
  return { refresh, access: r.json.access_token, until: now() + (Number(r.json.expires_in) || 3600) * SEC };
}

// The questions themselves. `secrets` = { refresh, access, until }; keep(secrets) must store them before they are used,
// because Tesla may make the old refresh token worthless as soon as it hands out a new one.
export function createApi({ region, secrets, keep, ask = request, agent, now = Date.now }) {
  const at = REGIONS[region]; let s = secrets, renewing = null;
  async function renew() {
    s = await tokens({ region, ask, agent, now }, { grant_type: 'refresh_token', refresh_token: s.refresh, scope: SCOPE }, s.refresh); await keep(s);
  }
  const fresh = () => renewing ??= renew().finally(() => { renewing = null; });
  async function get(path) {
    if (!s.access || now() > s.until - 10 * MIN) await fresh();
    for (let again = false; ; again = true) {
      const r = await ask(at.api + path, { headers: { authorization: 'Bearer ' + s.access, 'user-agent': agent } });
      if (r.status === 401 && !again) { await fresh(); continue; }
      if (r.status === 200 && r.json?.response) return r.json.response;
      const known = [401, 403, 408, 429].includes(r.status) || r.status === 404 && path.startsWith('/api/1/vehicles/'); if (!known) console.error(`car data: Tesla answered ${r.status} to ${path.includes('/vehicles/') ? 'a question about the car' : 'the list of cars'}`);
      throw new SourceError(!known ? 'unreachable' : { 401: 'login', 403: 'refused', 404: 'no_car', 408: 'away', 429: 'limit' }[r.status] ?? 'unreachable', r.status === 429 ? { wait: after(r) } : {});
    }
  }
  // The list also has energy products, which have no VIN. Where a car comes without its number, Tesla takes the VIN instead.
  async function cars() {
    const all = await get('/api/1/products'), list = Array.isArray(all) ? all.filter(c => c?.vin) : []; if (!list.length) console.error(shape(all, region));
    return list.map(c => ({ key: keyOf(c.vin), id: c.id_s || c.vin, stream: c.vehicle_id ? String(c.vehicle_id) : null, state: c.state, name: c.display_name || c.vehicle_name || 'Tesla' }));
  }
  return { cars, state: async id => (await get(`/api/1/vehicles/${id}`)).state, data: id => get(`/api/1/vehicles/${id}/vehicle_data?endpoints=${encodeURIComponent(PARTS)}`), token: () => s.access };
}

// What an administrator enters: { token, region }. Answers with what is to be kept and the cars of the account.
async function check({ token, region = 'world' }, { ask, agent }) {
  const t = typeof token === 'string' ? token.replace(/\s+/g, '') : ''; if (!Object.hasOwn(REGIONS, region)) throw new SourceError('bad_input'); if (t.length < 20 || t.length > 5000 || !/^[\w.~+/=-]+$/.test(t)) throw new SourceError('login');
  return carsOf({ region, secrets: { refresh: t } }, { ask, agent });
}
async function carsOf(box, { ask, agent }) {
  const cars = await createApi({ region: box.region, secrets: box.secrets, keep: v => { box.secrets = v; }, ask, agent }).cars();
  return { config: { region: box.region }, secrets: box.secrets, cars: cars.map(({ key, name }) => ({ key, name })) };
}
// The sign-in at Tesla's page. begin() makes what is remembered until Tesla's answer comes; finish() turns the answer into
// the same as check(). The code works only once, so the tokens are kept in `box` in case the next question fails.
function begin({ region = 'world' }) {
  if (!Object.hasOwn(REGIONS, region)) throw new SourceError('bad_input'); return { region, ...start(REGIONS[region].auth) };
}
async function finish(box, back, { ask, agent }) {
  if (!box.secrets) {
    const { code, back: redirect_uri, issuer } = answer(back) ?? {}; if (!code) throw new SourceError('cancelled');
    const real = Object.keys(REGIONS).find(k => issuer?.startsWith(REGIONS[k].auth + '/')); if (real) box.region = real; // Tesla says where the account belongs
    box.secrets = await tokens({ region: box.region, ask, agent }, { grant_type: 'authorization_code', code, code_verifier: box.verifier, redirect_uri });
  }
  return carsOf(box, { ask, agent });
}

function create({ config, secrets, car, keep, say, status, ask, agent, now = Date.now, Socket, pull = () => ({}) }) {
  const api = createApi({ region: config.region, secrets, keep, ask, agent, now }), known = {}; let me = null, awake = false, calm = null, quiet = 0, failed = 0, pushed = 0, timer = null, on = false, over = false, busy = false, hurry = false, stream = null, first = true, odd = false;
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
      if (!me) { const l = await api.cars(); me = l.find(c => c.key === car); if (!me) throw new SourceError('no_car'); stream = config.stream === false || !me.stream ? null : createStream({ url: REGIONS[config.region].stream, tag: me.stream, token: api.token, onValues: push, Socket }); }
      const resting = now() < quiet;
      if (!awake || resting) { // this question lets a sleeping car sleep
        let state = await api.state(me.id);
        if (!KNOWN.includes(state)) { state = (await api.cars()).find(c => c.key === car)?.state; if (!KNOWN.includes(state) && !odd) { odd = true; console.error('car data: Tesla does not say whether the car is online'); } } // the list says it too
        failed = 0; status('ok'); if (state !== 'online') { sleeps(state); return every('asleep'); }
        if (resting) { listen(); return every('asleep'); }
      }
      const v = values(await api.data(me.id), now()); awake = true; failed = 0; status('ok'); listen(); if (first) { first = false; console.log(gaps(v)); }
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
  const every = k => (pull().saving && SAVING[k]) || PACE[k];
  function pace() {
    const doingNow = doing(known); if (doingNow === 'driving') { calm = null; return stream?.ready() ? every('streamed') : Math.max(PACE.driving, (pull().drive ?? 0) * SEC); }
    if (doingNow === 'charging') { calm = null; return known.charger_phases > 0 ? every('slow') : PACE.charging; } // only alternating current has phases
    if (known.sentry_mode) { calm = null; return PACE.watching; } // it does not sleep anyway
    if (doingNow === 'updating' || known.is_user_present || known.is_climate_on || known.is_preconditioning || known.doors_open || known.trunk_open || known.frunk_open || known.locked === false) { calm = null; return PACE.parked; }
    // Questions about its values keep a car awake. When nothing goes on they pause, so that it can fall asleep.
    calm ??= now(); if (now() - calm >= PACE.idle) { quiet = now() + PACE.quiet; calm = now() - PACE.idle; return every('asleep'); }
    return PACE.parked;
  }
  async function loop() {
    if (!on || busy) return; busy = true; hurry = false; const wait = await step(); busy = false;
    if (on && wait !== null) timer = setTimeout(loop, hurry ? 0 : wait);
  }
  function poke() { hurry = true; if (on && !busy) { clearTimeout(timer); timer = setTimeout(loop, 0); } }
  return { start() { on = true; over = false; status('connecting'); loop(); }, stop() { on = false; over = true; clearTimeout(timer); stream?.stop(); }, step, push };
}
export default { id: 'owner', ready: true, official: false, lacks: [], check, begin, finish, create };
