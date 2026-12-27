// Runs the demo: makes the past, then starts the app with the invented car as its source. Every night at 4 all of it begins anew, so the dates stay
// recent and whatever visitors changed is gone. If a part ends by itself the container ends too, and Docker starts it again.
import { spawn } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
const { DEMO_PASS, ADMIN_PASS, ...env } = process.env, NODE = '--disable-warning=ExperimentalWarning', here = f => new URL(f, import.meta.url).pathname;
const run = (file, more = {}, stdio = 'inherit') => spawn(process.execPath, [NODE, file], { cwd: '/app', env: { ...env, ...more }, stdio });
const ended = p => new Promise(r => p.once('exit', code => r(code ?? 1))), running = new Set();
const stop = () => Promise.all([...running].map(p => { running.delete(p); const e = p.exitCode === null && p.signalCode === null ? ended(p) : null; p.kill(); const t = setTimeout(() => p.kill('SIGKILL'), 5000); return e?.then(() => clearTimeout(t)) ?? clearTimeout(t); }));
const keep = p => { running.add(p); p.once('exit', async () => { if (running.has(p)) { console.error('a part of the demo ended'); await stop(); process.exit(1); } }); return p; };
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { await stop(); process.exit(0); });

async function begin() {
  await stop();
  for (const f of readdirSync('/data')) rmSync('/data/' + f, { recursive: true, force: true });
  if (await ended(run(here('past.mjs'), { DEMO_PASS, ADMIN_PASS }))) throw new Error('the past could not be made');
  keep(run('/app/server.js', { SOURCE_MODULE: here('car.mjs') }));
}
for (;;) {
  await begin();
  const d = new Date(), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() >= 4), 4);
  while (Date.now() < next) await new Promise(r => setTimeout(r, 30e3));
}
