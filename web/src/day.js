// What the car did in the last 24 hours, for the car page and the Cockpit.
import { hourOfDay } from './zone.js';

const DAY = 864e5, share = v => Math.max(0, Math.min(1, v));
export const STATES = ['driving', 'charging', 'online', 'asleep', 'offline']; // where two overlap, the earlier one is shown

// more: the answer of /extras; wall: the present moment.
// list: [state, from, to] as shares of the 24 hours, sum: the share of each state. Times without a record are in neither.
export function dayOf(more, wall) {
  const sum = Object.fromEntries(STATES.map(k => [k, 0])), start = wall - DAY, list = [];
  // What was still going on when the server answered goes on until now.
  const all = (more.day ?? []).filter(x => STATES.includes(x[0])).map(([k, a, b]) => [k, share((a - start) / DAY), share(((b >= more.now - 1000 ? wall : b) - start) / DAY)]).filter(x => x[2] > x[1]);
  const cuts = [...new Set(all.flatMap(x => [x[1], x[2]]))].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const mid = (cuts[i - 1] + cuts[i]) / 2, here = STATES.find(k => all.some(x => x[0] === k && x[1] <= mid && x[2] > mid)); if (!here) continue;
    sum[here] += cuts[i] - cuts[i - 1]; const l = list.at(-1); if (l && l[0] === here && l[2] === cuts[i - 1]) l[2] = cuts[i]; else list.push([here, cuts[i - 1], cuts[i]]);
  }
  // On the clock face the time of day decides the place.
  const at = hourOfDay(start) / 24;
  return { list, sum, at, clock: list.map(([k, a, b]) => [k, a + at, b + at]), key: `${Math.floor(wall / 60e3)} ${more.now} ${list.length}` };
}
