// A source for the test of the installation (see server/source/index.js): it says whatever stack.mjs sends to port 9000.
import http from 'node:http';
export default { id: 'test', ready: true, official: false, lacks: [], create: ({ say, status }) => { let s; return {
  start() { status('ok'); s = http.createServer(async (q, r) => { let t = ''; for await (const x of q) t += x; const o = JSON.parse(t); if (o.status) status(o.status); else say(o); r.end(); }).listen(9000); }, stop() { s?.close(); },
}; } };
