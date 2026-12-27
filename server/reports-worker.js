// The thread behind reports.js. It only reads. Every question sees the file as it was at one moment.
import { DatabaseSync } from 'node:sqlite';
import { parentPort, workerData } from 'node:worker_threads';
import { readSentry } from './sentry.js';
import createPlaces from './places.js';
import queries from './queries.js';

const db = new DatabaseSync(workerData.history, { readOnly: true }); db.exec('PRAGMA busy_timeout = 3000');
const cache = new Map(), sql = s => { let q = cache.get(s); if (!q) cache.set(s, q = db.prepare(s)); return q; };
const rec = { db, one: (s, ...a) => sql(s).get(...a) ?? null, all: (s, ...a) => sql(s).all(...a), values: () => ({}) };
let now = null; const spots = new Set();
const places = createPlaces(rec, { allowed: () => false, usual: () => now.options.price, want: s => spots.add(s) });
const q = queries(rec, readSentry(db), places, () => now.options, () => now.car);

parentPort.on('message', m => {
  const answer = { id: m.id }; now = m; spots.clear(); places.reload();
  try {
    db.exec('BEGIN'); try { answer.text = JSON.stringify(q[m.name](m.choice)); } finally { db.exec('COMMIT'); }
    answer.spots = [...spots].slice(0, 200);
  } catch (e) { answer.error = e.message; }
  parentPort.postMessage(answer);
});
