// A drive along a route: speed, power, height and energy, one point every STEP seconds. The same seed gives the same drive.
// It is a simple physical model, worked out second by second. Lengths are in metres, speeds in m/s, times in seconds.

// Random numbers from 0 to 1 that depend only on the seed (the generator known as mulberry32).
export function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Rough heights: known ones of towns and passes [latitude, longitude, metres], blended by distance, and some hills.
const H = [
  [48.17, 11.58, 515], [48.25, 11.65, 480], [48, 11.34, 590], [47.83, 11.91, 720], [48.35, 10.89, 490], [47.27, 11.4, 575],
  [47, 11.5, 1370], [46.5, 11.35, 262], [46.07, 11.12, 195], [45.89, 10.84, 70], [47.99, 10.18, 600], [47.5, 9.74, 400],
  [47.38, 8.54, 408], [49.01, 12.1, 340], [49.6, 12.55, 520], [49.75, 13.38, 310], [50.08, 14.44, 200], [47.8, 13.03, 425],
  [48.31, 14.29, 266], [48.21, 16.37, 170], [47.08, 13.45, 1200], [46.61, 13.86, 500], [46.45, 14, 640], [46.06, 14.51, 295],
];
const hgt = (la, lo) => {
  let s = 0, w = 0;
  // The closer a known height is, the more it counts. At this latitude a degree of longitude is .68 as long as one of latitude.
  for (const [a, b, h] of H) { const q = 1 / ((la - a) ** 2 + ((lo - b) * .68) ** 2 + .002) ** 1.5; s += q * h; w += q; }
  return s / w + 14 * Math.sin(la * 140) + 12 * Math.cos(lo * 95) + 4 * Math.sin(lo * 600);
};

/* route: { c: positions [latitude, longitude], d: length of each piece between them, v: usual speed on it } (routes.json)
   step: seconds between two points, rand: random numbers from rng(), temp: °C outside
   Returns points { t: seconds, la, lo, v: km/h, kw, x: km driven, h: height, kwh: used so far, hd: heading in degrees } */
export function drive(route, step, rand, temp) {
  // target speed along distance, smoothed, with stops in town
  const D = [0]; route.d.forEach(d => D.push(D.at(-1) + d)); // the distance from the start to each position
  const tot = D.at(-1);
  // The piece of the route that lies x metres from the start.
  const seg = x => { let lo = 0, hi = route.d.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (D[m + 1] < x) lo = m + 1; else hi = m; } return lo; };
  // Traffic lights and the like, only where people drive slowly: [where, how long].
  const stops = [];
  for (let x = 300; x < tot - 200; x += 250 + rand() * 900) if (route.v[seg(x)] < 14.5 && rand() < .55) stops.push([x, 5 + rand() * 28]);
  // si: the next stop, mood: how briskly this driver goes, next: when the next point is due, h0: the height a second ago
  const out = []; let x = 0, v = 0, t = 0, wait = 0, kwh = 0, si = 0, mood = .95 + rand() * .12, next = 0, h0 = hgt(...route.c[0]);
  while (x < tot - 3 && t < 4 * 3600) {
    // Nobody keeps exactly the same speed. On motorways (above 27 m/s) a little faster than the route says, up to 37 m/s.
    let target = route.v[seg(x)] * mood * (1 + .06 * Math.sin(t / 23) + .04 * Math.sin(t / 9)); if (route.v[seg(x)] > 27) target = Math.min(37, target * 1.13);
    // look ahead for slower parts, stops and the end: v² = w² + 2 · braking · distance, braking with 1.3 m/s²
    for (const a of [20, 50, 90, 140, 200, 280, 380]) { if (x + a < tot) { const w = route.v[seg(x + a)] * mood; target = Math.min(target, Math.sqrt(w * w + 2 * 1.3 * a)); } }
    target = Math.min(target, Math.sqrt(2 * 1.3 * Math.max(.5, tot - x)));
    const s = stops[si]; if (s) { if (x < s[0]) target = Math.min(target, Math.sqrt(2 * 1.4 * Math.max(0, s[0] - x))); }
    // One second further: a is the acceleration, weaker at high speed; braking is limited to 2.2 m/s².
    let a = 0;
    if (wait > 0) { wait--; v = 0; if (!wait) si++; }
    else { const nv = v < target ? Math.min(target, v + 1.7 * (1 - v / 70)) : Math.max(target, v - 2.2); a = nv - v; v = Math.max(0, nv); if (s && s[0] - x < 3) { v = 0; wait = Math.round(s[1]) || 1; x = s[0]; } else if (v < .6) v = .6; }
    x += v;
    // The position between the two ends p and q of the piece, and how far it went up in this second.
    const i = seg(x), f = route.d[i] ? Math.min(1, (x - D[i]) / route.d[i]) : 0, p = route.c[i], q = route.c[i + 1] ?? p, la = p[0] + (q[0] - p[0]) * f, lo = p[1] + (q[1] - p[1]) * f, h = hgt(la, lo), climb = (h - h0); h0 = h;
    // Power at the wheels for a car of 1950 kg: acceleration + rolling resistance + air resistance + climbing.
    let kw = (1950 * a * v + 190 * v + .40 * v * v * v + 1950 * 9.81 * climb) / 1000;
    // Losses: 90 % of the battery's power reaches the wheels, 75 % comes back when braking, with 68 kW at most.
    kw = kw > 0 ? kw / .9 : Math.max(-68, kw * .75);
    // Electronics always, heating the more the colder it is.
    kw += .35 + Math.max(0, (18 - temp)) * .055; kwh += kw / 3600;
    if (t >= next) {
      next += step; const hd = (Math.atan2((q[1] - p[1]) * Math.cos(la * Math.PI / 180), q[0] - p[0]) * 180 / Math.PI + 360) % 360;
      out.push({ t, la: +la.toFixed(6), lo: +lo.toFixed(6), v: Math.round(v * 3.6), kw: Math.round(kw), x: x / 1000, h: Math.round(h), kwh, hd: Math.round(hd) });
    }
    t++;
  }
  out.push({ t, la: route.c.at(-1)[0], lo: route.c.at(-1)[1], v: 0, kw: 0, x: tot / 1000, h: Math.round(hgt(...route.c.at(-1))), kwh, hd: 0 }); return out;
}
