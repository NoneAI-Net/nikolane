// Choosing, copying and changing Cockpit layouts. Layouts belong to the signed-in user and are stored on the
// server together with the choice, so all devices of a user show the same one. The browser keeps a copy for the
// time without a connection, and unsaved changes in case the page is closed.
import { TYPES, COLORS, mount, styleOf } from './widgets.js';
import { widgetGroups, initialStyle, DEFAULT, SIMPLE, SIMPLE_ID, GRID, SCREENS, listOf, rowsOf, settle, insert, same, merged } from './layouts.js';
import { local } from './pager.js';
import { withIds } from './cockpit.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const ICON = { edit: 'M4 20l1-4L16.500 4.500l3 3L8 19zM14 7l3 3', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', remove: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', add: 'M12 5v14M5 12h14', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 0 0 0 12h3', reset: 'M4 5v5h5M5 10a8 8 0 1 1-1 5', close: 'M6 6l12 12M18 6L6 18', minus: 'M5 12h14', check: 'M5 12.500l5 5L20 7', l: 'M3 5h18v11H3zM9 20h6M12 16v4', p: 'M7 3h10v18H7zM11 18h2', s: 'M3 7h18v10H3zM18 11v2' };
const NATIVE = { l: [1280, 720], p: [380, 690], s: [820, 300] }; // the size a screen is drawn at while editing it on another one
const strip = list => list.map(({ id, ...w }) => w), clone = v => JSON.parse(JSON.stringify(v));

let draft = null, cache = null; // unsaved changes survive a visit to another page
addEventListener('beforeunload', e => { if (draft?.dirty) e.preventDefault(); });
const store = user => { const k = 'cockpit:' + user; return { get() { try { const v = JSON.parse(localStorage.getItem(k)); return v?.id && v.data ? v : null; } catch { return null; } }, set(v) { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* private mode */ } } }; };

const drafts = user => { const k = 'cockpit-draft:' + user; return {
  get() { try { const v = JSON.parse(localStorage.getItem(k)); return v?.data && typeof v.name === 'string' && Date.now() - v.at < 7 * 864e5 ? { ...v, user, dirty: true } : null; } catch { return null; } },
  set(v) { try { if (v) localStorage.setItem(k, JSON.stringify({ id: v.id, name: v.name, data: v.data, orig: v.orig, at: Date.now() })); else localStorage.removeItem(k); } catch { /* private mode */ } } }; };
export default function createEditor(o) {
  const { W, T, app: A, user, env, ck, root, stage, board, get, send, reason, screenNow, show } = o, mine = store(user), kept = drafts(user), grid = stage.firstElementChild;
  let list = cache?.user === user ? cache.list : null, now = mine.get(), E = null, dialog = null, closed = false, native = null, turn = 0, owed = false;
  // The two built-in layouts. The detailed one is in use until another is chosen (now = null).
  const simple = { id: SIMPLE_ID, name: W.simple, data: SIMPLE }, detailed = { id: 0, name: W.detailed, data: DEFAULT };
  if (now?.id === SIMPLE_ID) now = simple;
  const display = () => show((now ?? detailed).data, now === simple);
  // Before, the simple view was a switch of this browser beside the layouts.
  const old = 'cockpit-mode:' + user; let wasSimple = false;
  try { wasSimple = localStorage.getItem(old) === 'simple'; if (!wasSimple) localStorage.removeItem(old); } catch { /* private mode */ }
  const keep = l => { list = l; cache = { user, list: l }; };
  const put = x => { now = x; mine.set(x); if (!E) display(); };
  const use = x => { o.picked?.(); turn++; owed = true; put(x); tell(); };
  // Tells the server which layout is in use. Without a connection it is tried again with the next sync.
  async function tell() { const at = turn; try { await send('usecockpit', { id: now?.id ?? 0 }); } catch (e) { if (e.message !== 'missing_layout') return; } if (at === turn) owed = false; }
  // Takes over what was saved or chosen on another device.
  async function sync() {
    if (closed || E) return; if (owed) await tell(); if (owed) return;
    const at = turn; let r; try { r = await get('cockpits'); } catch { return; } // offline: the layout kept in this browser is used
    if (closed || E || at !== turn) return;
    keep(r.list); const want = r.chosen === null ? now?.id : r.chosen, x = want === SIMPLE_ID ? simple : list.find(c => c.id === want) ?? null;
    if (wasSimple) { wasSimple = false; try { localStorage.removeItem(old); } catch { /* private mode */ } if (!x) return use(simple); }
    if (!same(x, now)) put(x);
  }
  const btn = (act, icon, label, cls = '', extra = '') => `<button class="tool ${cls}" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${ic(ICON[icon])}</button>`;

  async function start() {
    if (now) display();
    if (draft?.user === user) return open(draft);
    draft = null; const d = kept.get(); if (d) { open(d); return say(W.draftBack); }
    await sync();
  }

  /* dialogs: a sheet on phones, a window elsewhere */
  function openDialog(label, html, cls = '') {
    dialog?.close(); const x = document.createElement('dialog'), views = [], from = document.activeElement;
    x.className = `ck-dialog ${cls}`; x.setAttribute('aria-label', label);
    x.innerHTML = `<header><h2>${label}</h2>${btn('close', 'close', A.close)}</header>${html}`;
    const shut = () => { if (!x.isConnected) return; for (const v of views) v.close(); x.remove(); if (dialog?.x === x) dialog = null; if (from?.isConnected) from.focus({ preventScroll: true }); };
    x.addEventListener('close', shut); x.addEventListener('keydown', e => e.stopPropagation());
    x.addEventListener('click', e => { if (e.target === x) { const r = x.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(); } else if (e.target.closest('[data-act=close]')) shut(); });
    root.append(x); x.showModal(); dialog = { x, close: shut, views }; return dialog;
  }
  const preview = (box, w) => { const e = document.createElement('section'); box.append(e); const v = mount(e, w, env); e.dataset.color = w.c ?? 'blue'; e.firstElementChild.inert = true; const d = o.demo(); v.update(['sentry', 'charging', 'doors'].includes(w.t) ? d.m.still : d.m); v.frame(d.F); return v; };

  /* the list of layouts */
  const thumb = data => { const scr = screenNow(), l = listOf(data, scr); return `<span class="thumb" data-screen="${scr}" style="grid-template:repeat(${rowsOf(l, scr)},1fr)/repeat(${GRID[scr].cols},1fr)">${l.map(w => `<i class="k-${w.t}" style="grid-area:${w.y + 1}/${w.x + 1}/span ${w.h}/span ${w.w}"></i>`).join('')}</span>`; };
  function menu(fresh = false) {
    const own = list ?? (now && now !== simple ? [now] : []), all = [simple, detailed, ...own], used = now?.id ?? 0;
    const row = (x, on) => `<li ${on ? 'class="on"' : ''}><button class="pick" data-use="${x.id}" aria-pressed="${on}">${thumb(x.data)}<span><b>${esc(x.name)}</b><small>${on ? W.inUse : x.id > 0 ? W.own : W.standard}</small></span></button>${x.id > 0 ? btn('edit', 'edit', `${W.edit}: ${x.name}`, '', `data-id="${x.id}"`) : ''}${btn('copy', 'copy', `${W.copy}: ${x.name}`, '', `data-id="${x.id}"`)}${x.id > 0 ? btn('remove', 'remove', `${W.remove}: ${x.name}`, '', `data-id="${x.id}"`) : ''}</li>`;
    const rows = all.map(l => [l, l.id === used]);
    const { x, close } = openDialog(W.layouts, `<div class="laybox"><ul class="lay pgrows"></ul><div class="pgfoot"></div></div><p class="sub">${W.synced}</p><p class="msg" role="alert"></p><footer><button class="btn go" data-act="${used > 0 ? 'edit' : 'copy'}" data-id="${used}">${W.change}</button><button class="btn" data-act="blank">${W.blank}</button></footer>`);
    const l = local({ kind: 'layouts', box: x.querySelector('.laybox'), total: rows.length, T: A, html: (a, b) => rows.slice(a, b).map(r => row(...r)).join('') }); if (!fresh) l.reveal(rows.findIndex(r => r[1]));
    const drawn = JSON.stringify([list, now?.id]); if (!fresh) sync().then(() => { if (dialog?.x === x && !E && JSON.stringify([list, now?.id]) !== drawn) menu(true); });
    const byId = id => all.find(l => l.id === +id);
    x.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const { act, id } = b.dataset;
      if (b.dataset.use) { close(); use(+b.dataset.use ? byId(b.dataset.use) : null); }
      else if (act === 'edit') { const l = byId(id); close(); use(l); open({ id: l.id, name: l.name, data: clone(l.data) }); }
      else if (act === 'copy') { const l = byId(id); close(); open({ id: null, name: [...W.copyOf(l.name)].slice(0, 40).join(''), data: clone(l.data), dirty: true }); }
      else if (act === 'blank') { close(); open({ id: null, name: W.newName, data: { bar: true, l: null, p: null, s: null }, dirty: true }); }
      else if (act === 'remove') {
        if (!('sure' in b.dataset)) { b.dataset.sure = ''; b.classList.add('sure'); b.textContent = W.sure; return; }
        b.disabled = true;
        try { keep((await send('cockpits/' + id, {}, 'DELETE')).list); if (closed) return; if (now?.id === +id) use(null); menu(); } catch (err) { b.disabled = false; x.querySelector('.msg').textContent = reason(err); }
      }
    });
  }

  /* editing */
  let bar, side, empty, views = [], drag = null;
  const el = id => board.get(id), item = () => E.list.find(w => w.id === E.sel), typeName = t => W.type[t];
  function open(d) {
    o.beforeEdit(); // A recovered draft needs the grid visible before measuring it.
    const r = grid.getBoundingClientRect(); native = { scr: screenNow(), w: r.width, h: r.height };
    draft = E = { user, undo: [], redo: [], dirty: false, scr: screenNow(), sel: null, orig: { name: d.name, data: clone(d.data) }, ...d }; E.list = withIds(listOf(E.data, E.scr)); E.sel = null;
    document.querySelector('.app').classList.add('ck-editing'); ck.classList.add('editing');
    bar = document.createElement('div'); bar.className = 'ed-bar'; side = document.createElement('aside'); side.className = 'ed-side'; ck.append(bar, side);
    empty = document.createElement('button'); empty.className = 'ed-empty'; empty.onclick = gallery;
    empty.setAttribute('aria-label', W.add); empty.innerHTML = `${ic(ICON.add)}${W.empty}`; stage.append(empty);
    bar.innerHTML = `<div class="ed-name">${btn('cancel', 'close', W.cancel)}<input type="text" maxlength="40" autocomplete="off" aria-label="${W.name}" value="${esc(E.name)}"><button class="btn go" data-act="save">${A.save}</button></div>
      <div class="ed-tools"><button class="btn go" data-act="add" aria-label="${W.add}">${ic(ICON.add)}<span class="full-label">${W.add}</span><span class="short-label">${W.addShort}</span></button><div class="ed-history">${btn('undo', 'undo', W.undo)}${btn('redo', 'redo', W.redo)}${btn('reset', 'reset', W.reset)}</div><div class="ed-screens" role="group" aria-label="${W.screen}">${SCREENS.map(k => `<button data-scr="${k}" aria-label="${W.scr[k]}" title="${W.scr[k]}">${ic(ICON[k])}<span>${W.scr[k]}</span></button>`).join('')}</div></div><p class="msg" role="alert"></p>`;
    bar.onclick = tool; side.onclick = tool; bar.querySelector('input').oninput = e => { E.name = e.target.value; E.dirty = true; kept.set(E); };
    stage.addEventListener('pointerdown', down); stage.addEventListener('keydown', keys); stage.addEventListener('focusin', focused);
    redraw(); inspect();
  }
  function leave() {
    for (const v of views) v.close(); views = []; E = draft = null; kept.set(null); bar.remove(); side.remove(); empty.remove(); stage.removeEventListener('pointerdown', down); stage.removeEventListener('keydown', keys); stage.removeEventListener('focusin', focused);
    document.querySelector('.app').classList.remove('ck-editing'); ck.classList.remove('editing'); grid.removeAttribute('style'); stage.classList.remove('grid-on'); board.close(); display();
    ck.querySelector('[data-act=layouts]').focus({ preventScroll: true });
  }
  // The arrangement is drawn at its real size and scaled down to the room there is.
  function fit() {
    if (!E) return; const [w, h] = native.scr === E.scr ? [native.w, native.h] : NATIVE[E.scr], W0 = stage.clientWidth, H0 = stage.clientHeight, k = Math.min(1, (W0 - 24) / w, (H0 - 24) / h); // room for the handles at the edge
    Object.assign(grid.style, { position: 'absolute', width: `${w}px`, height: `${h}px`, transformOrigin: '0 0', transform: `translate(${Math.max(0, (W0 - w * k) / 2)}px,${Math.max(0, (H0 - h * k) / 2)}px) scale(${k})` });
    grid.style.setProperty('--k', k); grid.style.setProperty('--cols', GRID[E.scr].cols); grid.style.setProperty('--rows', rowsOf(E.list, E.scr));
  }
  const room = new ResizeObserver(fit); room.observe(stage);
  function redraw() {
    ck.dataset.screen = E.scr; ck.classList.toggle('plain', E.data.bar === false); board.set(E.list, E.scr); stage.dataset.none = ''; empty.hidden = !!E.list.length;
    for (const w of E.list) {
      const e = el(w.id), on = w.id === E.sel; e.tabIndex = 0; e.firstElementChild.inert = true; e.classList.toggle('sel', on); e.setAttribute('aria-label', `${typeName(w.t)}, ${W.at(w.x + 1, w.y + 1, w.w, w.h)}`);
      const had = e.querySelector('.grip'); if (on && !had) e.insertAdjacentHTML('beforeend', '<i class="grip e"></i><i class="grip s"></i><i class="grip se"></i>'); else if (!on && had) e.querySelectorAll('.grip').forEach(g => g.remove());
    }
    bar.querySelectorAll('[data-scr]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scr === E.scr)));
    if (E.dirty) kept.set(E);
    bar.querySelector('[data-act=undo]').disabled = !E.undo.length; bar.querySelector('[data-act=redo]').disabled = !E.redo.length;
    fit();
  }
  const snap = () => JSON.stringify([E.data, E.scr]);
  function remember() { E.undo.push(snap()); if (E.undo.length > 60) E.undo.shift(); E.redo = []; E.dirty = true; }
  function commit(l) { if (!l) return false; remember(); E.data[E.scr] = strip(l); E.list = l;
    // Arrangements for other screens that are still the built-in ones follow the changed one.
    for (const k of SCREENS) if (k !== E.scr && [DEFAULT, SIMPLE].some(d => same(E.data[k], d[k]))) E.data[k] = null;
    redraw(); return true; }
  function back(from, to) { if (!from.length) return; to.push(snap()); [E.data, E.scr] = JSON.parse(from.pop()); E.dirty = true; E.sel = null; board.close(); E.list = withIds(listOf(E.data, E.scr)); redraw(); inspect(); }
  const say = (t, stay) => { bar.querySelector('.msg').textContent = t; if (t && !stay) setTimeout(() => { if (bar.isConnected && bar.querySelector('.msg').textContent === t) bar.querySelector('.msg').textContent = ''; }, 5000); };
  function select(id) { if (E.sel === id) return; E.sel = id; redraw(); inspect(); }
  const focused = e => { const w = e.target.closest?.('.w'); if (w && !drag) select(+w.dataset.id); };

  /* the panel for the selected widget */
  function inspect() {
    for (const v of views) v.close(); views = []; const w = item(), top = side.querySelector('.styles')?.scrollLeft ?? 0, same = side.dataset.for === String(w?.id);
    side.dataset.for = w?.id ?? ''; ck.classList.toggle('picked', !!w);
    if (!same) side.scrollTop = 0;
    if (!w) {
      // Small tiles can be hard to hit on the scaled canvas.
      const shortcuts = E.list.map(x => `<button data-widget="${x.id}" data-color="${esc(x.c ?? 'blue')}" aria-label="${esc(typeName(x.t))}, ${W.at(x.x + 1, x.y + 1, x.w, x.h)}">
        <b>${typeName(x.t)}</b><small>${x.w} × ${x.h}</small></button>`).join('');
      side.innerHTML = `<p class="hint">${W.hint}</p><label class="sw"><input type="checkbox" data-bar ${E.data.bar === false ? '' : 'checked'}> ${W.bar}</label>
        <div class="ed-shortcuts">${shortcuts}</div>`;
      side.querySelector('[data-bar]').onchange = e => { remember(); E.data.bar = e.target.checked; redraw(); };
      return;
    }
    const s = styleOf(w.t, w.s), step = (k, label, v) => `<div class="step"><span>${label}</span><button data-size="${k}-" aria-label="${label} −">${ic(ICON.minus)}</button><b>${v}</b><button data-size="${k}+" aria-label="${label} +">${ic(ICON.add)}</button></div>`;
    side.innerHTML = `<header><h2 data-color="${esc(w.c ?? 'blue')}">${typeName(w.t)}</h2>${btn('twin', 'copy', W.duplicate)}${btn('delete', 'remove', W.deleteWidget)}${btn('done', 'check', W.done)}</header>
      <div class="styles" role="group" aria-label="${W.style}">${Object.keys(TYPES[w.t].styles).map(k => `<button class="pv" data-style-pick="${k}" aria-pressed="${k === s}"><span class="pvbox" aria-hidden="true" data-t="${w.t}"></span><span class="style-name">${W.styles[k]}${k === s ? ic(ICON.check) : ''}</span></button>`).join('')}</div>
      <div class="opts"><div class="colors" role="group" aria-label="${W.color}">${COLORS.map(k => `<button data-color-pick="${k}" data-color="${k}" aria-label="${W.colors[k]}" title="${W.colors[k]}" aria-pressed="${k === (w.c ?? 'blue')}">${ic(ICON.check)}</button>`).join('')}</div>${step('w', W.width, w.w)}${step('h', W.height, w.h)}<label class="sw"><input type="checkbox" data-framed ${w.f === false ? '' : 'checked'}> ${W.frame}</label></div>`;
    side.querySelectorAll('[data-style-pick]').forEach(b => { views.push(preview(b.firstElementChild, { t: w.t, s: b.dataset.stylePick, c: w.c })); });
    side.querySelector('[data-framed]').onchange = e => { const { f, ...rest } = item(); change(e.target.checked ? rest : { ...rest, f: false }); };
    const strip = side.querySelector('.styles'), active = strip.querySelector('[aria-pressed=true]');
    strip.scrollLeft = same ? top : active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  }
  const change = w => { commit(E.list.map(x => x.id === w.id ? w : x)); inspect(); };
  const resize = (dw, dh) => { const i = E.list.findIndex(w => w.id === E.sel), w = E.list[i], l = settle(E.list, i, { w: w.w + dw, h: w.h + dh }, E.scr, true); if (!l) return say(W.noRoom); if (l[i].w !== w.w || l[i].h !== w.h) { commit(l); return true; } };
  function add(t, s, extra = {}, size) {
    const l = insert(E.list, { t, s, ...extra, id: withIds([{ t }])[0].id }, E.scr, size); if (!l || l.length > 40) return say(W.noRoom);
    commit(l); select(l.at(-1).id); el(E.sel)?.focus({ preventScroll: true });
  }
  function gallery() {
    const labels = { all: A.all, driving: A.ck.x.st.driving, trips: A.drives, vehicle: A.home, energy: A.ck.energy };
    const tabs = Object.entries(labels).map(([k, label]) => `<button data-group="${k}" aria-pressed="${k === 'all'}">${label}</button>`).join('');
    const cards = Object.keys(TYPES).map(t => `<button class="pv" data-new="${t}"><span class="pvbox" aria-hidden="true" data-t="${t}" data-color="blue"></span><span><b>${typeName(t)}${ic(ICON.add)}</b><small>${W.about[t]}</small></span></button>`).join('');
    const d = openDialog(W.add, `<div class="gal-tabs" role="group" aria-label="${W.add}">${tabs}</div><div class="gal">${cards}</div><p class="sub">${W.example}</p>`, 'wide');
    const grid = d.x.querySelector('.gal'), filters = d.x.querySelectorAll('[data-group]');
    const count = document.createElement('span'); count.className = 'gal-count'; count.textContent = grid.children.length;
    d.x.querySelector('header h2').append(count);
    for (const button of grid.children) {
      const t = button.dataset.new, s = initialStyle(t, E.scr, Object.keys(TYPES[t].styles)[0]);
      d.views.push(preview(button.firstElementChild, { t, s }));
      button.onclick = () => { d.close(); add(t, s); };
    }
    for (const tab of filters) tab.onclick = () => {
      const types = widgetGroups[tab.dataset.group];
      for (const b of filters) b.setAttribute('aria-pressed', String(b === tab));
      for (const card of grid.children) card.hidden = !!types && !types.includes(card.dataset.new);
      count.textContent = types?.length ?? grid.children.length;
      grid.scrollTop = 0;
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
  }
  async function save(b) {
    const name = E.name.trim(); if (!name) { say(W.needName); return bar.querySelector('input').focus(); }
    b.disabled = true; const at = E; let body = { name, data: E.data };
    try {
      if (E.id) { const l = (await get('cockpits')).list.find(c => c.id === at.id); if (l) body = merged(body, at.orig, l); }
      let r; try { r = await send('cockpits' + (at.id ? '/' + at.id : ''), body); } catch (e) { if (e.message !== 'missing_layout') throw e; r = await send('cockpits', body); }
      turn++; owed = false; keep(r.list); mine.set(now = r.list.find(l => l.id === r.id)); if (closed) { if (draft === at) { draft = null; kept.set(null); } return; } leave();
    } catch (e) { if (bar.isConnected) { b.disabled = false; say(reason(e), true); } }
  }
  function tool(e) {
    const b = e.target.closest('button'); if (!b) return; const { act, scr, size, stylePick, colorPick } = b.dataset;
    if (act !== 'cancel') { const c = bar.querySelector('[data-act=cancel]'); if ('sure' in c.dataset) { delete c.dataset.sure; c.classList.remove('sure'); c.innerHTML = ic(ICON.close); } }
    if (act === 'cancel') { if (E.dirty && !('sure' in b.dataset)) { b.dataset.sure = ''; b.classList.add('sure'); b.textContent = W.discard; return; } leave(); }
    else if (act === 'save') save(b);
    else if (act === 'add') gallery();
    else if (act === 'undo') back(E.undo, E.redo);
    else if (act === 'redo') back(E.redo, E.undo);
    else if (act === 'reset') { remember(); E.data = clone(DEFAULT); E.sel = null; board.close(); E.list = withIds(listOf(E.data, E.scr)); redraw(); inspect(); say(W.resetDone); }
    else if (scr) { if (scr !== E.scr) { E.scr = scr; E.sel = null; board.close(); E.list = withIds(listOf(E.data, scr)); redraw(); inspect(); } }
    else if (b.dataset.widget) {
      const id = +b.dataset.widget;
      select(id); el(id).focus({ preventScroll: true });
    }
    else if (act === 'done') select(null);
    else if (act === 'delete') drop();
    else if (act === 'twin') { const w = item(); add(w.t, w.s, { ...(w.c && { c: w.c }), ...(w.f === false && { f: false }) }, [w.w, w.h]); }
    else if (stylePick) { const w = item(); if (w.s !== stylePick) { change({ ...w, s: stylePick }); side.querySelector(`[data-style-pick="${stylePick}"]`)?.focus({ preventScroll: true }); } }
    else if (colorPick) { const { c, ...w } = item(); change(colorPick === 'blue' ? w : { ...w, c: colorPick }); side.querySelector(`[data-color-pick="${colorPick}"]`)?.focus({ preventScroll: true }); }
    else if (size) { resize(size[0] === 'w' ? size[1] === '+' ? 1 : -1 : 0, size[0] === 'h' ? size[1] === '+' ? 1 : -1 : 0); inspect(); side.querySelector(`[data-size="${size}"]`)?.focus({ preventScroll: true }); }
  }
  function drop() { const id = E.sel; if (!id) return; E.sel = null; commit(E.list.filter(w => w.id !== id)); inspect(); }
  function keys(e) {
    if (!E.sel || !e.target.closest('.w')) return; const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (by) { e.preventDefault(); if (e.shiftKey) resize(...by); else { const i = E.list.findIndex(w => w.id === E.sel), w = E.list[i], l = settle(E.list, i, { x: w.x + by[0], y: w.y + by[1] }, E.scr); if (!l) say(W.noRoom); else if (l[i].x !== w.x || l[i].y !== w.y) commit(l); } inspect(); el(E.sel)?.focus({ preventScroll: true }); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(); }
    else if (e.key === 'Escape') { e.target.blur(); select(null); }
  }
  /* moving and sizing with a finger or the mouse: always worked out from the arrangement before the drag */
  function down(e) {
    const w = e.target.closest('.w'); if (!w) { select(null); return; } if (e.button || drag) return;
    e.preventDefault(); const id = +w.dataset.id, mode = e.target.classList.contains('grip') ? e.target.classList[1] : 'move';
    const before = E.list, i = before.findIndex(x => x.id === id), r = grid.getBoundingClientRect(), cw = r.width / GRID[E.scr].cols, ch = r.height / rowsOf(before, E.scr), { clientX: x0, clientY: y0 } = e;
    drag = { best: null, moved: false }; w.setPointerCapture(e.pointerId);
    const move = v => {
      const dx = v.clientX - x0, dy = v.clientY - y0; if (v.pointerId !== e.pointerId || !drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved) { drag.moved = true; stage.classList.add('grid-on'); w.classList.add('drag'); }
      const a = before[i], sx = Math.round(dx / cw), sy = Math.round(dy / ch);
      const l = mode === 'move' ? settle(before, i, { x: a.x + sx, y: a.y + sy }, E.scr) : settle(before, i, { w: a.w + (mode === 's' ? 0 : sx), h: a.h + (mode === 'e' ? 0 : sy) }, E.scr, true);
      w.classList.toggle('bad', !l); if (l) { drag.best = l; board.place(l, E.scr); }
      if (mode === 'move') w.style.translate = `${(dx - (drag.best?.[i].x - a.x || 0) * cw) / (+grid.style.getPropertyValue('--k') || 1)}px ${(dy - (drag.best?.[i].y - a.y || 0) * ch) / (+grid.style.getPropertyValue('--k') || 1)}px`;
    };
    const end = v => {
      if (v.pointerId !== e.pointerId) return; w.removeEventListener('pointermove', move); w.removeEventListener('pointerup', end); w.removeEventListener('pointercancel', end);
      const { best, moved } = drag; drag = null; stage.classList.remove('grid-on'); w.classList.remove('drag', 'bad'); w.style.translate = '';
      if (v.type === 'pointercancel') board.place(before, E.scr);
      else if (moved && best && JSON.stringify(best) !== JSON.stringify(before)) commit(best); else board.place(before, E.scr);
      w.focus({ preventScroll: true }); if (E.sel === id) inspect(); else select(id);
    };
    w.addEventListener('pointermove', move); w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end);
  }

  return { menu, start, sync, fit, editing: () => !!E, close() { closed = true; dialog?.close(); room.disconnect(); for (const v of views) v.close(); document.querySelector('.app').classList.remove('ck-editing'); } };
}
