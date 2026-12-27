// Solves the small puzzle the server asks for before a login: find a number so that
// SHA-256(challenge:number) starts with the given count of zero bits.
const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
const frac = x => (x - Math.floor(x)) * 2 ** 32 | 0;
const K = Int32Array.from(primes, p => frac(Math.cbrt(p))), H0 = Int32Array.from(primes.slice(0, 8), p => frac(Math.sqrt(p))), w = new Int32Array(64);
function block(h, m, at) {
  for (let i = 0; i < 16; i++) w[i] = m[at + i * 4] << 24 | m[at + i * 4 + 1] << 16 | m[at + i * 4 + 2] << 8 | m[at + i * 4 + 3];
  for (let i = 16; i < 64; i++) {
    const a = w[i - 15], b = w[i - 2];
    w[i] = w[i - 16] + w[i - 7] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10) | 0;
  }
  let [a, b, c, d, e, f, g, k] = h;
  for (let i = 0; i < 64; i++) {
    const t = k + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + w[i] | 0;
    const u = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0;
    k = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0;
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
}
onmessage = ({ data: { challenge, bits } }) => {
  const head = new TextEncoder().encode(challenge + ':'), done = head.length - head.length % 64, start = H0.slice(), h = new Int32Array(8);
  for (let i = 0; i < done; i += 64) block(start, head, i);
  const rest = head.subarray(done), buf = new Uint8Array(128);
  for (let n = 0; ; n++) {
    const s = String(n), len = rest.length + s.length, size = len + 9 > 64 ? 128 : 64, total = (done + len) * 8;
    buf.fill(0); buf.set(rest);
    for (let i = 0; i < s.length; i++) buf[rest.length + i] = s.charCodeAt(i);
    buf[len] = 128; buf[size - 4] = total >>> 24; buf[size - 3] = total >>> 16; buf[size - 2] = total >>> 8; buf[size - 1] = total;
    h.set(start); for (let i = 0; i < size; i += 64) block(h, buf, i);
    if (h[0] >>> (32 - bits) === 0) return postMessage(s);
  }
};
