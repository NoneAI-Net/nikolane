// Lists and statistics over a period can take long once there are many years of data. They are worked out in a thread of
// their own (reports-worker.js), which reads the same file; the server goes on recording and answering in the meantime.
import { Worker } from 'node:worker_threads';
import { AuthError } from './auth.js';

export const NAMES = ['drives', 'charges', 'parking', 'stats', 'routes'];
const MOST = 50; // questions waiting at once

// options, chosen: as for queries.js. seek(spot): a place without an address was found.
export default function createReports({ history, options, chosen, seek }) {
  let worker = null, no = 0; const waiting = new Map();
  function begin() {
    const w = worker = new Worker(new URL('reports-worker.js', import.meta.url), { workerData: { history } });
    // If the thread ends, as when a question needs too much memory, its questions fail and the next one starts a new thread.
    const lost = e => { if (worker !== w) return; worker = null; console.error('reports:', e.message); for (const x of waiting.values()) x.no(e); waiting.clear(); };
    w.on('message', ({ id, text, error, spots }) => {
      const x = waiting.get(id); waiting.delete(id); if (!waiting.size) w.unref();
      for (const s of spots ?? []) seek(s);
      if (error) x?.no(new Error(error)); else x?.ok(text);
    });
    w.on('error', lost); w.on('exit', code => lost(new Error('the thread ended with ' + code))); w.unref();
  }
  const ask = (name, choice) => new Promise((ok, fail) => {
    if (waiting.size >= MOST) return fail(new AuthError('busy', 503));
    if (!worker) begin();
    const id = ++no; waiting.set(id, { ok, no: fail }); worker.ref();
    worker.postMessage({ id, name, choice, car: chosen(), options: options() });
  });
  return { ask: Object.fromEntries(NAMES.map(n => [n, choice => ask(n, choice)])), close: () => { const w = worker; worker = null; for (const x of waiting.values()) x.no(new Error('closed')); waiting.clear(); return w?.terminate(); } };
}
