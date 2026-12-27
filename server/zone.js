// Days and hours in the time zone of the person who looks at the page. The names of the IANA database carry every
// change to summer time and back, so nothing here counts in fixed offsets. Without a zone the one in TZ is used.
const DAY = 864e5, made = new Map(), pad = n => String(n).padStart(2, '0');

// The name of a time zone as this computer writes it, or null when it does not know it.
export function zoneName(v) {
  if (typeof v !== 'string' || !/^[A-Za-z][A-Za-z0-9_+/-]{0,63}$/.test(v)) return null;
  try { return new Intl.DateTimeFormat('en', { timeZone: v }).resolvedOptions().timeZone; } catch { return null; }
}
// What calendar and clock show at a moment. `utc` is the same reading taken as if it were UTC.
export function wall(t, zone) {
  let f = made.get(zone);
  if (!f) made.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const p = {}; for (const { type, value } of f.formatToParts(t)) p[type] = Number(value);
  const utc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, weekday: new Date(utc).getUTCDay(), day: `${p.year}-${pad(p.month)}-${pad(p.day)}`, utc };
}
export const dayOf = (t, zone) => wall(t, zone).day;
// Days are 'YYYY-MM-DD'. Counting them needs no time zone.
export const plusDays = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
export const gapDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
// The moment a day begins. Where the clocks go forward at midnight, it begins at one o'clock.
export function midnight(day, zone) {
  const want = Date.parse(day), offset = t => wall(t, zone).utc - Math.floor(t / 1e3) * 1e3;
  const before = want - offset(want - DAY), after = want - offset(want + DAY);
  return [before, after].sort((a, b) => a - b).find(t => wall(t, zone).utc === want) ?? before;
}
