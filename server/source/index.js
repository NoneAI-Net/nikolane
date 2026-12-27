// Chooses and runs the source of the car's data, and keeps what it needs to sign in. A source is an object with
//   id, ready, official, lacks   what it is, and the fields of fields.js it cannot deliver
//   check(input, tools)          tries what an administrator entered: { config, secrets, cars: [{ key, name }] }
//   begin(input), finish(box, address, tools)   optional: the sign-in at Tesla's page. begin makes what is remembered for
//                                it, { state, urls: { app, page }, … }; finish answers like check
//   create(options)              makes { start(), stop() }, which asks as often as options.pull() says. It reports with say(values) and status(code), and hands
//                                changed secrets to keep(secrets)
// Codes: connecting, ok, unreachable, limit, login, refused, no_car; `off` when nothing is set up.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AuthError } from '../auth.js';
import { clean } from './fields.js';
import owner from './owner.js';
import fleet from './fleet.js';
import { LASTS, answer, script } from './signin.js';

export const KINDS = { owner, fleet };

// Sealed with a key in a file of its own. Neither of the two is part of a backup, so a backup gives nobody access to the car.
export function createVault(dir) {
  const keyFile = join(dir, 'source.key'), file = join(dir, 'source.sealed');
  const write = (f, data) => { writeFileSync(f + '.partial', data, { mode: 0o600 }); chmodSync(f + '.partial', 0o600); renameSync(f + '.partial', f); };
  const key = () => { if (!existsSync(keyFile)) write(keyFile, randomBytes(32)); return readFileSync(keyFile); };
  function load() {
    if (!existsSync(file)) return null;
    try { const b = readFileSync(file), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString()); } catch { console.error('car data: the stored connection cannot be read; please connect again'); return null; }
  }
  function save(o) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), body = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); write(file, Buffer.concat([iv, c.getAuthTag(), body])); }
  return { load, save, drop: () => rmSync(file, { force: true }) };
}

// carId() tells the car already on record, if any. `only`: a source that is given from outside, as in the demo.
export default function createSource({ vault, live, carId, version, kinds = KINDS, only = null, tools = {}, now = Date.now, pull }) {
  const agent = `Nikolane/${version}`; let kept = only ? { kind: only.id, cars: [{ key: 'only', name: '', id: 1 }], car: 'only' } : vault.load(), run = null, code = 'off', since = Date.now(), turn = 0;
  const mine = () => kept?.cars.find(c => c.key === kept.car);
  function set(c) { if (c === code) return; code = c; since = Date.now(); live.link(c === 'ok'); if (!['ok', 'connecting', 'off'].includes(c)) console.error('car data:', c); }
  function stop() { turn++; run?.stop(); run = null; }
  function start() {
    stop(); if (!kept) { set('off'); return; }
    const own = turn, box = kept, id = mine().id, here = f => (...a) => { if (own === turn) return f(...a); }; // a stopped source has no say any more
    set('connecting');
    run = (only ?? kinds[kept.kind]).create({ ...tools, agent, pull, config: kept.config, secrets: kept.secrets, car: kept.car, status: here(set),
      keep: s => { box.secrets = s; if (kept === box) vault.save(box); }, // also from one just stopped: the old token may be worthless by now
      say: here(o => { for (const [name, v] of Object.entries(o)) { const c = clean(name, v); if (c !== undefined) live.take(id, name, c); } }) });
    run.start();
  }
  const about = () => ({ kind: kept?.kind ?? null, state: code, since, fixed: !!only, car: mine()?.key ?? null, cars: only ? [] : kept?.cars.map(({ key, name }) => ({ key, name })) ?? [], region: kept?.config?.region ?? null, connected: kept?.connected ?? null, kinds: Object.values(kinds).map(({ id, ready, official, lacks }) => ({ id, ready, official, lacks })) });
  // A car keeps its number when it comes back, also with another source. The first one continues what is on record.
  function number(cars, before) { const had = new Map(before.map(c => [c.key, c.id])); let next = Math.max(0, ...had.values(), carId() ?? 0) + 1; const taken = new Set(had.values()); return cars.map(c => { let id = had.get(c.key); if (id === undefined) { const old = carId(); id = old !== null && !taken.has(old) ? old : next++; taken.add(id); } return { ...c, id }; }); }

  let busy = false;
  const failed = e => { throw new AuthError({ login: 'source_login', refused: 'source_refused', limit: 'source_limit', no_car: 'source_no_car', bad_input: 'bad_request' }[e.message] ?? 'source_unreachable', 502); };
  function allowed(b) {
    if (only) throw new AuthError('source_fixed', 409); if (b.agree !== true) throw new AuthError('no_consent', 403);
    const kind = Object.hasOwn(kinds, String(b.kind)) ? kinds[b.kind] : null; if (!kind) throw new AuthError('bad_request'); if (!kind.ready) throw new AuthError('source_not_ready', 409); return kind;
  }
  async function connect(b) { const kind = allowed(b); return accept(kind, () => kind.check(b, { ...tools, agent }).catch(failed)); }
  async function accept(kind, find) {
    if (busy) throw new AuthError('source_busy', 409); busy = true;
    try {
      const r = await find();
      if (!r.cars.length) throw new AuthError('source_no_car', 409);
      const before = [...(kept?.cars ?? []), ...(kept?.gone ?? [])], cars = number(r.cars, before), keys = new Set(cars.map(c => c.key));
      stop(); kept = { kind: kind.id, config: r.config, secrets: r.secrets, cars, gone: before.filter(c => !keys.has(c.key)), car: keys.has(kept?.car) ? kept.car : cars[0].key, connected: now() }; vault.save(kept); start(); return about();
    } finally { busy = false; }
  }
  // Sign-ins that wait for Tesla's answer, by their state. They are only in memory and end after ten minutes. `id` is for the
  // helper's script, which is fetched without a login; it gives access to nothing else.
  const waiting = new Map(), tidy = () => { for (const [k, w] of waiting) if (now() >= w.until) waiting.delete(k); };
  function signIn(b) {
    const kind = allowed(b); let box; if (!kind.begin) throw new AuthError('bad_request'); try { box = kind.begin(b); } catch { throw new AuthError('bad_request'); }
    tidy(); while (waiting.size >= 5) waiting.delete(waiting.keys().next().value);
    const w = { kind, box, id: randomBytes(18).toString('base64url'), until: now() + LASTS }; waiting.set(box.state, w); return { id: w.id, seconds: LASTS / 1e3, page: box.urls.page };
  }
  function helper(id, system, nikolane, lang) {
    tidy(); const w = [...waiting.values()].find(x => x.id === id); return w ? script(system, { tesla: w.box.urls.app, nikolane, lang, seconds: (w.until - now()) / 1e3 }) : null;
  }
  // `back`: the address Tesla opened after the sign-in. Its state tells which source, region and consent it belongs to.
  async function signedIn({ back }) {
    if (only) throw new AuthError('source_fixed', 409); tidy(); const a = answer(back); if (!a) throw new AuthError('signin_address');
    const w = waiting.get(a.state); if (!w) throw new AuthError('signin_over', 409); const end = () => waiting.delete(a.state);
    const r = await accept(w.kind, () => w.kind.finish(w.box, back, { ...tools, agent }).catch(e => { if (!['login', 'cancelled'].includes(e.message)) failed(e); end(); throw new AuthError('signin_failed', 502); }));
    end(); return r;
  }
  function choose(key) { if (only) throw new AuthError('source_fixed', 409); if (!kept?.cars.some(c => c.key === key)) throw new AuthError('bad_request'); if (key !== kept.car) { stop(); kept.car = key; vault.save(kept); start(); } return about(); }
  // The recorded data stays. The number of the car is forgotten with the rest; the next connection continues the record.
  function drop() { if (only) throw new AuthError('source_fixed', 409); stop(); kept = null; vault.drop(); set('off'); return about(); }
  return { start, about, carId: () => mine()?.id ?? null, connect, signIn, signedIn, helper, choose, drop, state: () => code, close: stop };
}
