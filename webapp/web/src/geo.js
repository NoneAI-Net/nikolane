// Geometry on the ground.
const has = v => typeof v === 'number' && Number.isFinite(v);
export const RAD = Math.PI / 180;
export function metres(a, b) { const x = (b[1] - a[1]) * RAD * Math.cos((a[0] + b[0]) / 2 * RAD), y = (b[0] - a[0]) * RAD; return Math.hypot(x, y) * 6371000; }
// Where a position is along a line. `from`: the piece it was on before; pieces already passed do not count again, so a
// road that is driven twice is not cut short. i: the piece it is on now, foot: the nearest point there, off: metres beside it.
export function onward(line, at, from = 0) {
  const k = Math.cos(at[0] * RAD), near = i => {
    const a = line[i], b = line[i + 1], ax = (a[1] - at[1]) * k, ay = a[0] - at[0], dx = (b[1] - a[1]) * k, dy = b[0] - a[0], len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0; return { i, foot: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], off: Math.hypot(ax + t * dx, ay + t * dy) * RAD * 6371000 };
  };
  const l = []; let least = Infinity; for (let i = Math.min(from, line.length - 2); i < line.length - 1; i++) { const n = near(i); l.push(n); least = Math.min(least, n.off); }
  const at0 = l.findIndex(n => n.off <= least + 15); let n = l[at0];
  for (let j = at0 + 1; j < l.length && l[j].off <= n.off; j++) n = l[j]; // on to the nearest piece of this stretch
  return n;
}
// Road gradient over roughly the last 400 m. Elevation comes in whole metres, so shorter stretches say nothing.
export function gradient(track) {
  const pts = []; let d = 0;
  for (let i = track.length - 1; i >= 0 && d <= 400; i--) { if (i < track.length - 1) d += metres(track[i], track[i + 1]); if (has(track[i][2])) pts.push([-d, track[i][2]]); }
  if (pts.length < 4 || pts[0][0] - pts.at(-1)[0] < 200) return null;
  const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const g = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0) * 100;
  return Math.abs(g) > 30 ? null : g;
}
