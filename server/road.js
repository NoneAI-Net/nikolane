// The road to the destination of the car's navigation, for the Cockpit's map. The car tells only where it is going, not
// how, so a routing service (OSRM) is asked. That tells the service the position and the destination, therefore only if
// the administrator allows it, and only while a page of the web app is looking. The apps find the road themselves.
import { simplify } from './track.js';
import { metres, onward } from './geo.js';

const OFF = 80, MOVED = 150; // metres beside the road until another one is asked for, and metres driven since the last question
const REST = 10e3, FAILED = 60e3, REFUSED = 10 * 60e3; // the public service must not be asked often
const has = v => typeof v === 'number' && Number.isFinite(v);

// Of the ways the service knows, the one whose length fits best to what the car says is most likely the car's own.
export function choose(routes, km) {
  const l = (routes ?? []).filter(r => r?.geometry?.coordinates?.length > 1); if (!l.length) return null;
  const r = has(km) ? l.reduce((a, b) => Math.abs(b.distance / 1000 - km) < Math.abs(a.distance / 1000 - km) ? b : a) : l[0];
  const line = r.geometry.coordinates.map(([lon, lat]) => [Number(lat.toFixed(5)), Number(lon.toFixed(5))]);
  return simplify(line, Math.min(25, Math.max(4, r.distance / 20000))); // long ways would be hundreds of kilobytes
}

// say(car, line) passes the road on; null takes it away.
export default function createRoad({ url, version = '0', allowed, watched, say, ask = fetch, now = Date.now }) {
  const cars = new Map();
  async function fetchLine(from, to, heading, km) {
    const at = p => `${p[1].toFixed(5)},${p[0].toFixed(5)}`, base = `${url}/route/v1/driving/${at(from)};${at(to)}?overview=full&geometries=geojson&alternatives=true`;
    // The direction keeps the car off the opposite carriageway. Where no road leads that way, for example in a car park, it is left out.
    for (const extra of has(heading) ? [`&bearings=${Math.round(heading + 360) % 360},60;`, ''] : ['']) {
      const r = await ask(base + extra, { headers: { 'User-Agent': `Nikolane/${version}` }, signal: AbortSignal.timeout(10000) }), d = await r.json().catch(() => null);
      if (d?.code === 'Ok') return choose(d.routes, km);
      if (d?.code === 'NoRoute' || d?.code === 'NoSegment') { if (extra) { await new Promise(ok => setTimeout(ok, 1100)); continue; } return null; }
      throw Object.assign(new Error('status ' + r.status), { refused: r.status === 429 || r.status === 403 });
    }
  }
  // To be called whenever values of the car have changed.
  async function update(id, v) {
    if (!cars.has(id)) cars.set(id, { goal: null, line: null, i: 0, asked: null, next: 0, busy: false });
    const c = cars.get(id), r = v.active_route, at = v.location && [v.location.lat, v.location.lon];
    const goal = allowed() && r && has(r.lat) && has(r.lon) && at && !['asleep', 'suspended', 'offline'].includes(v.state) ? [r.lat, r.lon] : null;
    if (!goal || !c.goal || metres(goal, c.goal) > 30) {
      if (c.line) say(id, null);
      Object.assign(c, { goal, line: null, i: 0, asked: null }); if (!goal) return;
    }
    if (c.line) { const o = onward(c.line, at, c.i); c.i = o.i; if (o.off <= OFF) return; }
    if (c.busy || now() < c.next || !watched() || c.asked && metres(c.asked, at) < MOVED) return;
    c.busy = true; c.asked = at;
    try {
      const line = await fetchLine(at, goal, v.heading, r.km); c.next = now() + REST;
      if (c.goal === goal || c.goal && metres(c.goal, goal) <= 30) { if (line) { Object.assign(c, { line, i: 0 }); say(id, line); } }
    } catch (e) { c.next = now() + (e.refused ? REFUSED : FAILED); c.asked = null; console.error('road:', e.cause?.code ?? e.message); }
    finally { c.busy = false; }
  }
  return { update };
}
