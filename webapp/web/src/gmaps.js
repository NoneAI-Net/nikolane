// A drive as a link to Google Maps. Google shows no foreign tracks: it works out a route of its own through the points
// it is given, so the few allowed ones are those where the drive bends most.
const LEAST = 50; // metres beside the line; what lies closer needs no point
export function vias(points, most) {
  const p = points.filter(x => x.lat !== null && x.lon !== null); if (p.length < 3) return [];
  const k = Math.cos(p[0].lat * Math.PI / 180) * 111320, xy = p.map(x => [x.lon * k, x.lat * 111320]);
  const far = (a, b) => {
    const [ax, ay] = xy[a], dx = xy[b][0] - ax, dy = xy[b][1] - ay, len = dx * dx + dy * dy; let best = { d: 0, at: -1 };
    for (let i = a + 1; i < b; i++) { const px = xy[i][0] - ax, py = xy[i][1] - ay, t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0, d = Math.hypot(px - t * dx, py - t * dy); if (d > best.d) best = { d, at: i }; }
    return { a, b, ...best };
  };
  const parts = [far(0, p.length - 1)], out = [];
  while (out.length < most) { parts.sort((x, y) => y.d - x.d); const x = parts[0]; if (x.d < LEAST) break; out.push(x.at); parts.splice(0, 1, far(x.a, x.at), far(x.at, x.b)); }
  return out.sort((a, b) => a - b).map(i => p[i]);
}
// Google allows three points on the way in browsers of phones and tablets, nine elsewhere.
const mobile = () => /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
export function mapsLink(points, most = mobile() ? 3 : 9) {
  const p = points.filter(x => x.lat !== null && x.lon !== null), at = x => `${x.lat.toFixed(5)},${x.lon.toFixed(5)}`; if (p.length < 2) return null;
  const way = vias(p, most).map(at).join('%7C');
  return `https://www.google.com/maps/dir/?api=1&origin=${at(p[0])}&destination=${at(p.at(-1))}&travelmode=driving${way ? `&waypoints=${way}` : ''}`;
}
