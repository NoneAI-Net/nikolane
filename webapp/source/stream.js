// The values that change every second while driving, pushed by Tesla over a WebSocket. It only listens: it neither
// wakes the car nor keeps it awake.
import { gearOf } from './tesla.js';
const MILE = 1.609344, COLUMNS = ['speed', 'odometer', 'elevation', 'est_heading', 'est_lat', 'est_lng', 'power', 'shift_state'];
const num = s => s === undefined || s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s);

// One line of values, or null when it does not have the form that was asked for.
export function line(text) {
  const p = String(text).split(','); if (p.length !== COLUMNS.length + 1 || num(p[0]) === null) return null;
  const v = Object.fromEntries(COLUMNS.map((k, i) => [k, p[i + 1]])), raw = v.shift_state.trim(), gear = gearOf(raw); if (raw && !gear) return null;
  const lat = num(v.est_lat), lon = num(v.est_lng), odo = num(v.odometer), speed = num(v.speed); if (lat !== null && Math.abs(lat) > 90 || lon !== null && Math.abs(lon) > 180) return null;
  const moving = gear !== null && gear !== 'P';
  return { shift_state: gear ?? 'P', speed: moving ? Math.round((speed ?? 0) * MILE) : null, power: num(v.power), ...(odo !== null && { odometer: odo * MILE }), ...(num(v.elevation) !== null && { elevation: num(v.elevation) }), ...(num(v.est_heading) !== null && { heading: num(v.est_heading) }), ...(lat !== null && lon !== null && { location: { lat, lon } }) };
}

export default function createStream({ url, tag, token, onValues, Socket = globalThis.WebSocket, wait = [5e3, 15e3, 60e3] }) {
  let ws = null, on = false, tries = 0, timer = null, watch = null, ready = false;
  const again = () => { ready = false; clearTimeout(watch); clearTimeout(timer); if (on) timer = setTimeout(open, wait[Math.min(tries++, wait.length - 1)]); };
  const shut = () => { const w = ws; ws = null; try { w?.close(); } catch { /* already closed */ } };
  const alive = () => { clearTimeout(watch); watch = setTimeout(() => { shut(); again(); }, 45e3); }; // the server says something every few seconds
  function open() {
    if (!on) return; shut(); let w; try { w = new Socket(url); } catch { again(); return; } ws = w; w.binaryType = 'arraybuffer'; alive();
    w.onopen = () => w.send(JSON.stringify({ msg_type: 'data:subscribe_oauth', token: token(), value: COLUMNS.join(','), tag }));
    w.onmessage = ({ data }) => {
      if (w !== ws) return; let m; try { m = JSON.parse(typeof data === 'string' ? data : Buffer.from(data).toString()); } catch { return; } alive();
      if (m.msg_type === 'data:update') { const v = line(m.value); if (v) { tries = 0; ready = true; onValues(v); } }
      else if (m.msg_type === 'control:hello') ready = true;
      else if (m.msg_type === 'data:error') { shut(); again(); }
    };
    w.onclose = w.onerror = () => { if (w === ws) { ws = null; again(); } };
  }
  return { start() { if (!on) { on = true; tries = 0; open(); } }, stop() { on = ready = false; clearTimeout(timer); clearTimeout(watch); shut(); }, ready: () => ready };
}
