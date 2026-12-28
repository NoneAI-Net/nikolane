// The newest values of every car, passed on to the recorder and, as server-sent events, to open pages.
// Where they come from is the business of source/.
// onState(car, values, reliable) is called after every change and once a minute, onValue(car, name, value) for every
// value that arrives. `linked`: whether the values can be relied on from the beginning, as in the sandbox; otherwise
// link(true) says so.
export default function live({ linked = false, onState, onValue } = {}) {
  const cars = new Map(), clients = new Set();
  const tell = id => { try { onState?.(id, car(id).values, linked); } catch (e) { console.error('sentry record:', e.message); } };
  const tellAll = () => { for (const id of cars.keys()) tell(id); };
  const car = id => { if (!cars.has(id)) cars.set(id, { values: {}, changed: {}, own: new Set(), at: null, timer: null }); return cars.get(id); };
  const packet = (c, values) => `data: ${JSON.stringify({ link: linked, age: c.at === null ? null : Date.now() - c.at, v: values })}\n\n`;
  // What attach() has added goes only to pages that asked for it.
  const plain = (c, values) => c.own.size ? Object.fromEntries(Object.entries(values).filter(([name]) => !c.own.has(name))) : values;
  const flush = id => {
    const c = car(id), all = c.changed, own = plain(c, all), s = packet(c, all), less = own === all ? s : Object.keys(own).length ? packet(c, own) : null; c.timer = null; c.changed = {};
    for (const x of clients) if (x.id === id) { if (x.more) x.write(s); else if (less) x.write(less); }
    tell(id);
  };
  const link = v => { if (v === linked) return; linked = v; tellAll(); for (const x of clients) x.write(packet(car(x.id), {})); };

  function take(id, name, v, old = false) {
    const c = car(id), was = c.values[name]; if (was && typeof was === 'object' && JSON.stringify(was) === JSON.stringify(v)) v = was;
    try { onValue?.(id, name, v); } catch (e) { console.error('record:', e.message); }
    if (v !== was) c.values[name] = c.changed[name] = v;
    if (!old) c.at = Date.now();
    c.timer ??= setTimeout(flush, 250, id);
  }

  // A value that does not come from the car, such as the road to its destination: shown, but neither recorded nor a sign of life.
  function attach(id, name, v) { const c = car(id); c.values[name] = c.changed[name] = v; c.own.add(name); c.timer ??= setTimeout(flush, 250, id); }

  const minute = setInterval(tellAll, 60e3); minute.unref();

  // One open page. `more`: also with what attach() adds. `valid` is asked again regularly, so signing out also ends the stream.
  function stream(res, id, user, valid, headers, more = false) {
    // Connections that broke without a word stay here for a while, so the oldest one of the same user makes room.
    const own = [...clients].filter(x => x.user === user); if (own.length >= 20) own[0].end();
    if (clients.size >= 100) return false;
    res.writeHead(200, { ...headers, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    const x = { id, user, more, write: s => { if (res.writableLength > 262144) res.destroy(); else res.write(s); }, end: () => { clients.delete(x); res.end(); } };
    clients.add(x);
    x.write('retry: 4000\n' + packet(car(id), more ? car(id).values : plain(car(id), car(id).values)));
    const beat = setInterval(() => { let ok = false; try { ok = !!valid(); } catch {} if (ok) x.write(packet(car(id), {})); else res.end(); }, 15000);
    res.on('close', () => { clearInterval(beat); clients.delete(x); });
    return true;
  }
  // Says every known value again, for a record that starts afresh. Without a connection they may be out of date, and
  // the source sends them again once it is back.
  const replay = () => { if (linked) for (const [id, c] of cars) for (const [name, v] of Object.entries(c.values)) if (!c.own.has(name)) onValue?.(id, name, v); };
  return { stream, replay, take, attach, link, open: () => clients.size, wanted: () => [...clients].some(x => x.more), close: () => { clearInterval(minute); for (const c of cars.values()) clearTimeout(c.timer); for (const x of clients) x.end(); } };
}
