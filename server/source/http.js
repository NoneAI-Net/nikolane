// One question to a server over HTTP/2. Answers { status, headers, json }; throws only when there is no answer.
// Messages of errors never contain what was sent, so no token can end up in a log.
import http2 from 'node:http2';

export default function request(url, { method = 'GET', headers = {}, body, timeout = 30e3, most = 4e6 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url), s = http2.connect(u.origin); let over = false;
    const end = (f, v) => { if (over) return; over = true; clearTimeout(limit); s.destroy(); f(v); }, fail = why => end(reject, Object.assign(new Error(`${u.host}: ${why}`), { code: 'no_answer' }));
    const limit = setTimeout(fail, timeout, 'no answer in time');
    s.on('error', e => fail(e.code ?? 'connection failed')); s.on('goaway', () => {});
    const text = body === undefined ? null : JSON.stringify(body);
    // Without :authority Node names the port as well (host:443), and Tesla's servers answer that with 404.
    const q = s.request({ ':method': method, ':authority': u.host, ':path': u.pathname + u.search, accept: 'application/json', ...(text !== null && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) }), ...headers });
    let status = 0, got = {}, size = 0; const parts = [];
    q.on('response', h => { status = h[':status']; got = h; }); q.on('data', d => { size += d.length; if (size > most) fail('answer too large'); else parts.push(d); });
    q.on('error', e => fail(e.code ?? 'request failed'));
    q.on('end', () => { let json = null; try { json = JSON.parse(Buffer.concat(parts).toString()); } catch { /* not every error is JSON */ } if (status) end(resolve, { status, headers: got, json }); else fail('no status'); });
    q.end(text ?? undefined);
  });
}
