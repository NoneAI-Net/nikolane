// The time zone all times are shown in: the one chosen in the settings, kept with the account, or the one of this
// browser. Only names of zones are used, so the browser itself takes care of summer time.
const ask = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
const known = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
let saved = null, own = ask();
export const zone = () => saved ?? own, savedZone = () => saved, browserZone = () => own;
export const setZone = z => { saved = z && known(z) ? z : null; };
// After a journey the computer may be in another zone. Says whether the times on the pages change with it.
export function moved() { const now = ask(); if (now === own) return false; own = now; return saved === null; }

export const dayKey = (t, z = zone()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: z });
export const hourOfDay = t => { const [h, m] = new Date(t).toLocaleTimeString('sv-SE', { timeZone: zone(), hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return h + m / 60; };
// 'GMT+2' at that moment, and the same in minutes.
export const offsetText = (z, t = Date.now()) => new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: 'shortOffset' }).formatToParts(t).find(p => p.type === 'timeZoneName').value;
const minutes = (z, t) => { const [, s, h, m = 0] = /GMT(?:([+-])(\d+)(?::(\d+))?)?/.exec(offsetText(z, t)) ?? []; return h ? (s === '-' ? -1 : 1) * (Number(h) * 60 + Number(m)) : 0; };
// Whether a zone changes its clocks in the year of `t`, and whether summer time is on at `t`.
export function summer(z, t = Date.now()) {
  const y = new Date(t).getUTCFullYear(), a = minutes(z, Date.UTC(y, 0, 1)), b = minutes(z, Date.UTC(y, 6, 1));
  return a === b ? null : minutes(z, t) === Math.max(a, b);
}
// All zones in groups by continent, with the difference that counts today.
let list = null, made = '';
export function zones() {
  const today = new Date().toISOString().slice(0, 13); if (made === today) return list;
  const l = new Set(['UTC', ...Intl.supportedValuesOf?.('timeZone') ?? []]), groups = new Map(); made = today;
  for (const id of l) { const [g, ...rest] = id.split('/'), k = rest.length ? g : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([id, `${(rest.join(', ') || id).replaceAll('_', ' ')} · ${offsetText(id)}`]); }
  return list = [...groups].sort(([a], [b]) => a < b ? -1 : 1);
}
