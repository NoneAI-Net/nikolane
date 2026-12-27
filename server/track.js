// Leaves out points of a route that lie less than `tolerance` metres beside the line (Douglas-Peucker).
export function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const k = Math.cos(points[0][0] * Math.PI / 180) * 111320, xy = points.map(p => [p[1] * k, p[0] * 111320]);
  const keep = new Uint8Array(points.length), todo = [[0, points.length - 1]], limit = tolerance ** 2;
  keep[0] = keep[points.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay] = xy[a], dx = xy[b][0] - ax, dy = xy[b][1] - ay, len = dx * dx + dy * dy;
    let far = limit, at = -1;
    for (let i = a + 1; i < b; i++) {
      const px = xy[i][0] - ax, py = xy[i][1] - ay, t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0, d = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (d > far) { far = d; at = i; }
    }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

// The recorded track as a file for other programs: KML for Google My Maps and Google Earth, GPX with times and heights.
const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const TRACKS = { kml: 'application/vnd.google-earth.kml+xml', gpx: 'application/gpx+xml' };
export function trackFile(format, { name, from, to, points }) {
  const at = x => `${x.lon.toFixed(6)},${x.lat.toFixed(6)}`, head = '<?xml version="1.0" encoding="UTF-8"?>\n';
  if (format === 'gpx') return `${head}<gpx version="1.1" creator="Nikolane" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${xml(name)}</name><trkseg>\n${points.map(x => `<trkpt lat="${x.lat.toFixed(6)}" lon="${x.lon.toFixed(6)}">${x.elevation === null ? '' : `<ele>${x.elevation}</ele>`}<time>${new Date(x.at).toISOString()}</time></trkpt>\n`).join('')}</trkseg></trk>\n</gpx>\n`;
  const line = points.map(at).filter((x, i, l) => x !== l[i - 1]), pin = (text, x) => `<Placemark><name>${xml(text)}</name><Point><coordinates>${at(x)}</coordinates></Point></Placemark>\n`;
  return `${head}<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(name)}</name>\n<Style id="way"><LineStyle><color>ffe07d25</color><width>5</width></LineStyle></Style>\n<Placemark><name>${xml(name)}</name><styleUrl>#way</styleUrl><LineString><tessellate>1</tessellate><coordinates>${line.join(' ')}</coordinates></LineString></Placemark>\n${pin(from ?? 'A', points[0])}${pin(to ?? 'B', points.at(-1))}</Document></kml>\n`;
}
