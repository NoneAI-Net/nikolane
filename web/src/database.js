// The database page: only for administrators. It draws itself inside one element and keeps its own state, so a
// running upload or job goes on while other pages are open.
import { zone } from './zone.js';
import { foot, pageSize, paged } from './pager.js';

export const SECTIONS = ['query', 'backup', 'transfer', 'pace'];
export const isView = id => SECTIONS.includes(id) || /^table-(history|auth)-[a-z_]{1,40}$/.test(id ?? '');
const TIMES = new Set(['a', 'b', 'at', 'created', 'seen']), PART = { 'Content-Type': 'application/octet-stream' };
const fresh = () => ({ info: null, pace: null, backups: null, job: null, seen: 0, up: null, about: null, purpose: null, table: null, sql: '', result: null, restoring: null, msg: {} });
let S = fresh(), timer = null, view = null;
export function forgetDatabase() { S = fresh(); clearTimeout(timer); timer = null; view = null; }

// What belongs together has one colour and one sign on every page.
const GROUPS = { drives: ['drives', 'points'], charging: ['charges', 'charge_points'], parking: ['states', 'readings', 'sentry'], base: ['cars', 'places', 'addresses', 'versions'], accounts: [] };
const groupOf = (file, name) => file === 'auth' ? 'accounts' : Object.keys(GROUPS).find(g => GROUPS[g].includes(name)) ?? 'base';
const SIGN = {
  drives: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500"/>', charging: '<path d="M13 3 5 13.500h6L10.500 21 19 10.500h-6z"/>', parking: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 16.500v-9h2.700a2.700 2.700 0 0 1 0 5.400H10"/>',
  base: '<path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>', accounts: '<circle cx="12" cy="8" r="3.700"/><path d="M4.500 20c.6-3.800 3.500-6 7.500-6s6.900 2.200 7.500 6"/>',
  overview: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>', query: '<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><path d="m7.500 9.500 3 2.500-3 2.500M13 15h3.500"/>', backup: '<path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6z"/><path d="m9 12 2.200 2.200L15.200 10"/>', transfer: '<path d="M8 20V5M4.500 8.500 8 5l3.500 3.500M16 4v15M12.500 15.500 16 19l3.500-3.500"/>', history: '<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500M12 8v4.300l3 1.700"/>',
  pace: '<path d="M5.600 18.500a8.500 8.500 0 1 1 12.800 0"/><path d="m12 13 3.800-4"/><circle cx="12" cy="13" r="1.300"/>', down: '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>', up: '<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>', bin: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 11v5M13.500 11v5"/>', disk: '<rect x="3.500" y="6" width="17" height="12" rx="3"/><path d="M7 14.500h4M16.500 14.500h.100"/>', good: '<circle cx="12" cy="12" r="8.500"/><path d="m8.500 12.200 2.400 2.400 4.700-5"/>', warn: '<path d="M12 4 2.500 20h19zM12 10v4M12 17v.200"/>', no: '<path d="m7 7 10 10M17 7 7 17"/>', yes: '<path d="m5.500 12.500 4.200 4.200L18.500 8"/>', file: '<path d="M13.500 3.500H8a2.500 2.500 0 0 0-2.500 2.500v12A2.500 2.500 0 0 0 8 20.500h8a2.500 2.500 0 0 0 2.500-2.500V8.500zM13.500 3.500v5h5"/>', go: '<path d="m9.500 6 6 6-6 6"/>', data: '<ellipse cx="12" cy="6" rx="7.500" ry="2.800"/><path d="M4.500 6v12c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800V6M4.500 12c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800"/>'
};

class Refused extends Error { constructor(code, extra) { super(code); this.extra = extra; } }
async function call(path, body, method = body === undefined ? 'GET' : 'POST', raw = false) {
  const r = await fetch('/api/v1/db' + path, { method, ...(body !== undefined && { headers: raw ? PART : { 'Content-Type': 'application/json' }, body: raw ? body : JSON.stringify(body) }), signal: AbortSignal.timeout(90000) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Refused(d.error ?? 'other', d); return d;
}

export default function database(el, ctx, id) {
  const { app: T, f, esc, icon, changed, signedOut } = ctx, D = T.db, live = () => view === me, me = {};
  view = me;
  const size = n => { let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return `${f(n, i && n < 100 ? 1 : 0)} ${['B', 'kB', 'MB', 'GB', 'TB'][i]}`; };
  const moment = t => new Date(t).toLocaleString(T.locale, { timeZone: zone(), dateStyle: 'medium', timeStyle: 'short' }), dayOf = t => new Date(t).toLocaleDateString(T.locale, { timeZone: zone(), dateStyle: 'medium' });
  const reason = e => { if (!(e instanceof Refused)) return T.failed; if (e.message === 'signed_out') { signedOut(); return ''; } const t = T.err[e.message]; return (typeof t === 'string' ? t : T.err.other) + (e.extra?.detail ? ` ${e.extra.detail}` : ''); };
  const kv = (k, v) => `<div><div class="k">${k}</div><div class="v">${v}</div></div>`, note = t => `<p class="note">${t}</p>`, tick = (name, label, on, hint = '') => `<label class="tick"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const card = (title, body, cls = '') => `<div class="card part ${cls}">${title ? `<h2>${title}</h2>` : ''}${body}</div>`, wait = `<div class="skel" role="status" aria-label="${T.loading}"><i></i><i></i></div>`;
  const msg = k => { const m = S.msg[k]; return `<p class="msg ${m?.good ? 'good' : ''}" role="alert">${m ? esc(m.text) : ''}</p>`; }, say = (k, text, good = false) => { S.msg[k] = text ? { text, good } : null; };
  const sign = (k, cls = '') => icon(SIGN[k], cls), badge = (k, tone = '') => `<span class="badge2" ${tone ? `data-tone="${tone}"` : ''}>${sign(k)}</span>`;
  const head = (k, title, about = '', extra = '') => `<header class="dbhead">${badge(k)}<div><h2>${title}</h2>${about ? `<p>${about}</p>` : ''}</div>${extra}</header>`;
  const link = (to, text, cls = '') => `<a class="btn ${cls}" href="/api/v1/db/${to}" download>${text}</a>`, busy = () => !!S.job?.running || !!S.up;
  const table = id?.startsWith('table-') ? { file: id.split('-')[1], name: id.split('-')[2] } : null;

  /* parts of the page */
  const what = o => [o.drives !== undefined && `${T.drives}: ${f(o.drives)}`, o.charges !== undefined && `${T.charges}: ${f(o.charges)}`, o.places ? `${T.pl.title}: ${f(o.places)}` : '', o.skipped ? `${D.skipped}: ${f(o.skipped)}` : ''].filter(Boolean).join(' · ');
  function progress() {
    if (S.up) return `<div class="card part jobcard" role="status"><b>${D.uploading}</b><div class="dbbar"><i style="width:${S.up.got / S.up.size * 100}%"></i></div><small>${size(S.up.got)} / ${size(S.up.size)}</small></div>`;
    const j = S.job; if (!j?.running) return '';
    return `<div class="card part jobcard" role="status"><b>${D.job[j.kind]}</b><div class="dbbar ${j.total ? '' : 'any'}"><i ${j.total ? `style="width:${j.done / j.total * 100}%"` : ''}></i></div><div class="row"><small>${j.step ? D.step[j.step] ?? '' : ''}${j.total ? ` · ${f(j.done)} / ${f(j.total)}` : ''}</small>${j.kind === 'import' ? `<button class="btn" data-db="stop">${D.stop}</button>` : ''}</div></div>`;
  }
  const rowsOf = i => i.files.flatMap(x => x.tables.map(t => ({ ...t, file: x.id, all: t.bytes + t.index, group: groupOf(x.id, t.name) })));
  const grouped = i => { const l = rowsOf(i); return Object.keys(GROUPS).map(g => ({ g, tables: l.filter(t => t.group === g).sort((a, b) => b.all - a.all) })).filter(x => x.tables.length).map(x => ({ ...x, bytes: x.tables.reduce((s, t) => s + t.all, 0) })); };
  function overview() {
    const i = S.info; if (!i) return S.msg.info ? msg('info') : wait;
    const groups = grouped(i), all = groups.flatMap(x => x.tables), bytes = i.files.reduce((s, x) => s + x.bytes + x.wal, 0), rest = Math.max(0, bytes - all.reduce((s, t) => s + t.all, 0)), parts = [...groups, { g: 'rest', bytes: rest }], last = S.backups?.[0], ck = S.msg.check;
    const line = (k, tone, title, text, action) => `<div class="dbstate">${badge(k, tone)}<div><b>${title}</b><small>${text}</small></div>${action}</div>`;
    return `<div class="dbtop"><section class="card store"><div class="k">${D.total}</div><div class="dbhuge">${size(bytes)}</div><p class="sub">${D.inTables(f(all.length), f(all.reduce((s, t) => s + t.rows, 0)))}</p>
      <div class="dbstack" aria-hidden="true">${parts.map(p => `<i data-tone="${p.g}" style="flex-grow:${Math.max(p.bytes, 1)}"></i>`).join('')}</div><ul class="dblegend">${parts.map(p => `<li><i data-tone="${p.g}"></i><span>${D.group[p.g]}</span><b>${size(p.bytes)}</b></li>`).join('')}</ul></section>
      <section class="card states">${line('backup', S.backups ? last ? 'good' : 'warn' : '', D.lastBackup, S.backups ? last ? moment(last.at) : D.noBackups : '…', `<button class="btn small" ${last ? 'data-go="database/backup"' : `data-db="backup" ${busy() || !S.backups ? 'disabled' : ''}`}>${last ? D.open : D.backupNow}</button>`)}
      ${line('good', ck ? ck.good ? 'good' : 'bad' : '', D.check, ck ? '' : D.checkAbout, `<button class="btn small" data-db="check" ${busy() ? 'disabled' : ''}>${D.checkNow}</button>`)}${msg('check')}
      ${line('disk', '', D.free, size(i.free), '')}</section></div>
    <h2 class="dbsub">${D.tables}</h2><div class="groups">${groups.map(x => `<section class="card group"><header>${badge(x.g, x.g)}<h3>${D.group[x.g]}</h3><span class="sub">${size(x.bytes)}</span></header>${x.tables.map(t => `<button class="trow" data-go="database/table-${t.file}-${t.name}"><span><b>${D.t[t.name] ?? esc(t.name)}</b><code>${esc(t.name)}</code></span><span class="r"><b>${f(t.rows)}</b><small>${size(t.all)}</small></span>${sign('go', 'go')}</button>`).join('')}</section>`).join('')}</div>
    <details class="card tech"><summary>${D.meta}<span class="sub">SQLite ${esc(i.sqlite)}</span></summary><div class="techs">${i.files.map(x => `<div><h3>${D.file[x.id]}</h3><dl>${[[D.name, esc(x.name)], [D.size, size(x.bytes)], [D.wal, size(x.wal)], [D.unused, size(x.unused)], [D.page, `${f(x.pages)} × ${size(x.page)}`], [D.journal, esc(x.journal).toUpperCase()], [D.encoding, esc(x.encoding)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`).join('')}</div></details>`;
  }
  // The list of all tables beside the content, where there is room for it.
  const explorer = (pick, hint = '') => `<aside class="card explorer"><h2>${D.tables}</h2>${hint ? `<p class="note">${hint}</p>` : ''}${S.info ? grouped(S.info).map(x => `<div class="exgroup" data-tone="${x.g}"><h3><i></i>${D.group[x.g]}</h3>${x.tables.map(t => pick(t)).join('')}</div>`).join('') : ''}</aside>`;
  const cell = (v, name) => v === null || v === undefined ? '<i class="nil">–</i>' : TIMES.has(name) && typeof v === 'number' && v > 1e11 ? `<span title="${v}">${new Date(v).toLocaleString(T.locale, { timeZone: zone(), dateStyle: 'short', timeStyle: 'medium' })}</span>` : typeof v === 'number' ? Number.isInteger(v) ? String(v) : String(Number(v.toFixed(6))) : esc(v);
  const shown = (v, name, secret) => secret ? `<i class="nil">${D.hidden}</i>` : cell(v, name), lines = (rows, names, secret = []) => rows.map((r, n) => `<tr data-n="${n}">${r.map((v, i) => `<td>${i ? shown(v, names[i], secret[i]) : `<button data-db="record" data-n="${n}" aria-haspopup="dialog" aria-label="${D.record} ${n + 1}">${shown(v, names[i], secret[i])}</button>`}</td>`).join('')}</tr>`).join('');
  function tablePage() {
    const t = S.table, meta = S.info?.files.find(x => x.id === table.file)?.tables.find(x => x.name === table.name), names = t?.columns.map(c => c.name), g = groupOf(table.file, table.name);
    return `<div class="dbsplit">${explorer(x => `<button class="exrow" data-go="database/table-${x.file}-${x.name}" ${x.file === table.file && x.name === table.name ? 'aria-current="true"' : ''}><span>${D.t[x.name] ?? esc(x.name)}</span><small>${f(x.rows)}</small></button>`)}<div class="dbmain">
    <button class="back" data-go="database">‹ ${D.tab.overview}</button><header class="dbhead tabhead">${badge(g, g)}<div><h2>${D.t[table.name] ?? esc(table.name)}</h2><p><code>${esc(table.name)}</code>${meta ? ` · ${D.rows(f(meta.rows), meta.rows)} · ${size(meta.bytes)} + ${size(meta.index)} ${D.index}` : ''}</p></div><div class="row">${t ? `<button class="btn small" data-db="columns" aria-expanded="${!!S.cols}">${D.columns(t.columns.length)}</button>` : ''}${table.file === 'history' ? link(`export?table=${table.name}&format=csv`, `${sign('down')}CSV`, 'small') + link(`export?table=${table.name}&format=json`, `${sign('down')}JSON`, 'small') : ''}</div></header>
    ${S.msg.table ? msg('table') : ''}${t ? `${S.cols ? `<div class="card cols">${t.columns.map(c => `<div><code>${esc(c.name)}</code><span class="sub">${esc(c.type || '–')}${c.key ? ` · ${D.key}` : ''}${c.required && !c.key ? ` · ${D.required}` : ''}${c.secret ? ` · ${D.hidden}` : ''}</span></div>`).join('')}</div>` : ''}
    ${t.total ? `<div class="card sheet"><div class="scroller" tabindex="0" role="region" aria-label="${esc(table.name)}"><table><thead><tr>${t.columns.map(c => `<th ${t.sort === c.name ? `aria-sort="${t.desc ? 'descending' : 'ascending'}"` : ''}>${c.secret ? esc(c.name) : `<button data-db="sort" data-col="${esc(c.name)}">${esc(c.name)}<i>${t.sort === c.name ? t.desc ? '↓' : '↑' : ''}</i></button>`}</th>`).join('')}</tr></thead><tbody class="pgrows">${lines(t.rows, names, t.columns.map(c => c.secret))}</tbody></table></div><div class="pgfoot"></div></div>` : `<div class="card blank">${sign('data')}<p>${D.noRows}</p></div>`}` : S.msg.table ? '' : wait}</div></div>`;
  }
  // One record with all its fields, one below the other.
  function record(n) {
    const t = table ? S.table : S.result, columns = table ? t.columns : t.columns.map(name => ({ name })); let x = el.querySelector('.recbox');
    if (!x) { x = document.createElement('dialog'); x.className = 'recbox'; x.addEventListener('close', () => { const k = x.dataset.n; x.remove(); box.querySelector(`button[data-db=record][data-n="${k}"]`)?.focus({ preventScroll: true }); });
      x.addEventListener('keydown', e => { const b = { ArrowLeft: '.prev', ArrowRight: '.next' }[e.key]; if (b) x.querySelector(b + ':enabled')?.click(); }); el.append(x); }
    const top = x.querySelector('dl')?.scrollTop ?? 0, had = x.contains(document.activeElement) && document.activeElement.dataset.n !== undefined && document.activeElement.className; x.dataset.n = n; x.setAttribute('aria-label', D.record);
    x.innerHTML = `<header><div><h2>${table ? D.t[table.name] ?? esc(table.name) : D.result}</h2><p class="sub">${f(n + 1)} / ${f(t.rows.length)}</p></div><button class="btn small prev" data-db="record" data-n="${n - 1}" ${n ? '' : 'disabled'} aria-label="${D.before}">${sign('go')}</button><button class="btn small next" data-db="record" data-n="${n + 1}" ${n + 1 < t.rows.length ? '' : 'disabled'} aria-label="${D.after}">${sign('go')}</button><button class="btn small" data-db="shut" aria-label="${T.close}">${sign('no')}</button></header>
      <dl tabindex="0">${columns.map((c, i) => `<div><dt>${esc(c.name)}</dt><dd>${shown(t.rows[n][i], c.name, c.secret)}</dd></div>`).join('')}</dl>`;
    if (!x.open) { x.showModal(); x.querySelector('dl').focus(); } x.querySelector('dl').scrollTop = top; if (had) (x.querySelector(`.${had.split(' ').at(-1)}:enabled`) ?? x.querySelector('[data-db=shut]')).focus();
  }
  const EXAMPLES = ['SELECT date(a / 1000, \'unixepoch\', \'localtime\') AS day, count(*) AS drives, round(sum(km), 1) AS km\nFROM drives GROUP BY day ORDER BY day DESC LIMIT 30', 'SELECT coalesce(place, \'–\') AS place, count(*) AS charges, round(sum(kwh), 1) AS kwh, round(sum(cost), 2) AS cost\nFROM charges GROUP BY place ORDER BY kwh DESC', 'SELECT name, role FROM accounts.users ORDER BY name'];
  function queryPage() {
    const r = S.result, mac = /Mac|iPhone|iPad/.test(navigator.platform);
    return `<div class="dbsplit">${explorer(x => `<button class="exrow" data-db="insert" data-name="${x.file === 'auth' ? 'accounts.' : ''}${x.name}"><span><code>${x.file === 'auth' ? 'accounts.' : ''}${esc(x.name)}</code></span></button>`, D.insert)}<div class="dbmain">
      <form class="card editor2" data-dbform="query"><header><label for="sql">SQL</label><span class="tag">${D.readOnly}</span><div class="chips">${EXAMPLES.map((_, i) => `<button type="button" class="qchip" data-db="example" data-n="${i}">${D.examples[i]}</button>`).join('')}</div></header>
      <textarea id="sql" name="sql" rows="7" spellcheck="false" autocapitalize="none" autocorrect="off" autocomplete="off" maxlength="8000" required placeholder="SELECT …">${esc(S.sql)}</textarea>${msg('query')}<footer><p>${D.queryAbout}</p><kbd>${mac ? '⌘' : 'Ctrl'} ↵</kbd><button class="btn main">${D.run}</button></footer></form>
      ${r ? `<div class="card sheet"><header class="reshead"><b>${D.rows(f(r.rows.length), r.rows.length)}</b><span class="sub">${f(r.ms)} ms${r.more ? ` · ${D.cut}` : ''}</span></header>${r.rows.length ? `<div class="scroller" tabindex="0" role="region" aria-label="${D.result}"><table><thead><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${lines(r.rows, r.columns)}</tbody></table></div>` : ''}</div>` : `<div class="card blank">${sign('query')}<p>${D.resultHere}</p></div>`}</div></div>`;
  }
  const filePick = purpose => `<label class="dropzone ${busy() ? 'off' : ''}"><input type="file" data-file="${purpose}" accept=".gz,.tar,.ndjson,.tgz" ${busy() ? 'disabled' : ''}>${sign('up')}<b>${D.pick}</b><small>${D.dropHere}</small></label>`;
  const range = o => o.from ? `${dayOf(o.from)} – ${dayOf(o.to)}` : '';
  const amounts = (o, more = '') => `<div class="amounts">${[['drives', T.drives, o.drives], ['charging', T.charges, o.charges], ['base', T.pl.title, o.places || undefined]].filter(x => x[2] !== undefined).map(([k, t, n]) => `<div>${badge(k, k)}<span><b>${f(n)}</b><small>${t}</small></span></div>`).join('')}</div>${range(o) || more ? `<p class="sub">${[range(o), more].filter(Boolean).join(' · ')}</p>` : ''}`;
  // What a file holds, and what may be done with it.
  function restoreBox() {
    const x = S.restoring; if (!x) return ''; const a = x.about;
    return `<form class="card warnbox" data-dbform="restore">${head('history', D.restore, esc(x.name))}${a?.history ? amounts(a.history) : ''}
    <div class="options">${!a || a.history ? tick('car', D.partCar, true, D.partCarHint) : ''}${!a || a.auth ? tick('accounts', D.partAuth, !!a && !a.history, D.partAuthHint) : ''}${tick('backup', D.first, true, D.firstHint)}</div>
    <p class="warn">${sign('warn')}<span>${D.restoreWarn}</span></p>${msg('restore')}<div class="row"><button class="btn main bad">${D.restoreNow}</button><button type="button" class="btn" data-db="cancel">${T.close}</button></div></form>`;
  }
  function backupPage() {
    const l = S.backups, last = l?.[0], has = (k, text, cls = 'in') => `<li class="${cls}">${sign(k)}${text}</li>`;
    return `${restoreBox()}<section class="card dbhero">${badge('backup', l ? last ? 'good' : 'warn' : '')}<div><div class="k">${D.lastBackup}</div><h2>${l ? last ? moment(last.at) : D.noBackups : '…'}</h2><ul class="dbhas">${has('yes', D.partCar)}${has('yes', D.partAuth)}${has('no', D.notSource, 'miss')}</ul></div><button class="btn main" data-db="backup" ${busy() ? 'disabled' : ''}>${D.backupNow}</button></section>${msg('backup')}
      <div class="dbtwo"><section class="card"><h2>${D.backupList}</h2>
      ${l ? l.length ? `<div class="files">${l.map(b => `<div class="filerow">${badge('file')}<span><b>${moment(b.at)}</b><small>${esc(b.name)} · ${size(b.bytes)}</small></span><div class="row">${link('backups/' + b.name, `${sign('down')}${D.download}`, 'small')}<button class="btn small" data-db="pickrestore" data-name="${esc(b.name)}" ${busy() ? 'disabled' : ''}>${sign('history')}${D.restore}</button><button class="btn small bad" data-db="drop" data-name="${esc(b.name)}" aria-label="${D.drop}" title="${D.drop}" ${busy() ? 'disabled' : ''}>${sign('bin')}</button></div></div>`).join('')}</div>` : `<div class="blank">${sign('file')}<p>${D.noBackups}</p></div>` : wait}${note(D.backupAbout)}</section>
      <section class="card">${head('up', D.fromFile, D.fromFileAbout)}${msg('upload-restore')}${filePick('restore')}</section></div>`;
  }
  function transferPage() {
    const a = S.purpose === 'import' && S.about, names = S.info?.files.find(x => x.id === 'history')?.tables.map(t => t.name) ?? [], one = S.one ?? 'drives';
    return `<div class="dbtwo even"><section class="card">${head('down', D.export, D.exportAbout)}${link('export', D.exportAll, 'main wide')}
      <div class="oneTable"><label class="field" for="onetable"><span class="k">${D.oneTable}</span><select id="onetable">${names.map(n => `<option value="${n}" ${n === one ? 'selected' : ''}>${D.t[n] ?? n} (${n})</option>`).join('')}</select></label><div class="formats">${[['csv', 'Excel, Numbers'], ['json', D.otherApps]].map(([k, t]) => `<a href="/api/v1/db/export?table=${one}&format=${k}" download>${sign('file')}<span><b>${k.toUpperCase()}</b><small>${t}</small></span></a>`).join('')}</div>${note(D.oneTableHint)}</div></section>
      <section class="card">${head('up', D.import, D.importAbout)}${a ? `<form data-dbform="import">${amounts(a.history)}<div class="options">${tick('backup', D.first, true, D.firstHint)}</div>${msg('import')}<div class="row"><button class="btn main" ${busy() ? 'disabled' : ''}>${D.importNow}</button><button type="button" class="btn" data-db="cancel">${T.close}</button></div></form>` : `${msg('import')}${filePick('import')}`}</section></div>`;
  }
  // How often a line is written. What it means for the file is worked out from the lines there are.
  function pacePage() {
    const p = S.pace, P = D.pace; if (!p) return S.msg.pace ? msg('pace') : wait;
    const part = (k, g, name, title, about, hours) => {
      const t = S.info?.files.find(x => x.id === 'history')?.tables.find(x => x.name === name), lines = 3600 / p[k], each = t?.rows >= 500 ? (t.bytes + t.index) / t.rows : 65;
      return `<section class="card">${head(g, title, about)}<div class="seg paces" role="group" aria-label="${title}">${p.choices[k].map(n => `<button data-db="pace" data-name="${k}" data-n="${n}" aria-pressed="${n === p[k]}">${P.sec(n)}</button>`).join('')}</div>
        <div class="kvs2">${kv(P.lines, f(lines))}${kv(P.year, '≈ ' + size(lines * hours * 365 * each))}</div>${note(p[k] === 1 ? P.finest : P.coarse[k])}</section>`;
    };
    return `<div class="card pacehead">${head('pace', P.title, P.about)}${msg('pace')}</div><div class="dbtwo even">${part('drive', 'drives', 'points', T.drives, P.drive, 1)}${part('charge', 'charging', 'charge_points', T.charges, P.charge, 1)}</div>
      <section class="card">${head('parking', P.pause.title, P.pause.about)}<div class="seg paces" role="group" aria-label="${P.pause.title}">${p.choices.pause.map(n => `<button data-db="pace" data-name="pause" data-n="${n}" aria-pressed="${n === p.pause}">${n ? P.pause.min(n) : P.pause.off}</button>`).join('')}</div>${note(p.pause ? P.pause.hint : P.pause.none)}</section>`;
  }

  /* drawing */
  const body = () => table ? tablePage() : { query: queryPage, backup: backupPage, transfer: transferPage, pace: pacePage }[id]?.() ?? overview();
  const tabs = [null, ...SECTIONS], now = table ? null : id;
  el.innerHTML = `${ctx.head}<h1>${D.title}</h1><div role="navigation" class="dbtabs" aria-label="${D.title}">${tabs.map(k => `<button data-go="database${k ? '/' + k : ''}" ${k === now ? 'aria-current="page" aria-pressed="true"' : 'aria-pressed="false"'}>${sign(k ?? 'overview')}${D.tab[k ?? 'overview']}</button>`).join('')}</div><div class="dbjob"></div><div class="dbbody"></div>`;
  const jobBox = el.querySelector('.dbjob'), box = el.querySelector('.dbbody'); { const bar = el.querySelector('.dbtabs'), on = bar.querySelector('[aria-current]'); bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }
  // Keeps the place of the keyboard and what was typed.
  function draw() {
    if (!live()) return; jobBox.innerHTML = progress(); const a = document.activeElement, key = box.contains(a) && (a.id || a.dataset.db && `[data-db="${a.dataset.db}"]${['col', 'n', 'name'].map(k => a.dataset[k] === undefined ? '' : `[data-${k}="${a.dataset[k]}"]`).join('')}`), side = box.querySelector('.scroller')?.scrollLeft ?? 0, list = box.querySelector('.explorer')?.scrollTop;
    const open = [...box.querySelectorAll('details')].map(d => d.open); box.innerHTML = body(); box.querySelectorAll('details').forEach((d, i) => { d.open = open[i] ?? false; });
    if (box.querySelector('.scroller')) box.querySelector('.scroller').scrollLeft = side; drawFoot();
    const ex = box.querySelector('.explorer'), on = ex?.querySelector('[aria-current]'); if (ex) ex.scrollTop = list || (on ? on.offsetTop - ex.clientHeight / 2 : 0);
    if (key) (a.id ? document.getElementById(a.id) : box.querySelector(key))?.focus({ preventScroll: true });
  }
  function drawFoot() { const t = S.table, e = box.querySelector('.pgfoot'); if (!e || !t) return; foot(e, { page: t.page, pages: t.pages, total: t.total, count: t.count }, T, { turn: n => loadTable({ page: n }), more: () => loadTable({ page: t.page + 1 }, true) }); }

  /* loading */
  async function load(k, path, m = k) { try { S[k] = await call(path); say(m, ''); } catch (e) { say(m, reason(e)); } draw(); }
  async function loadTable(o = {}, add = false) {
    const key = `${table.file}/${table.name}`, t = S.table?.key === key ? S.table : null, sort = o.sort ?? t?.sort, desc = o.desc ?? t?.desc ?? false, n = pageSize(), page = o.page ?? 1; if (!t) S.table = null;
    try {
      const r = await call(`/rows?file=${table.file}&table=${table.name}&page=${page}&size=${n}${sort ? `&sort=${sort}&desc=${desc ? 1 : 0}` : ''}`), before = add && t && !paged() ? t.rows : [];
      if (!live()) return; S.table = { ...r, key, sort, desc, rows: [...before, ...r.rows], count: paged() ? r.rows.length : Math.min(r.total, before.length + r.rows.length) }; say('table', '');
    } catch (e) { say('table', reason(e)); } draw();
  }
  const RESULT = { check: ['check', r => r.files.every(x => x.good) ? D.checkGood : D.checkBad], backup: ['backup', () => D.backupDone], restore: ['backup', () => D.restoreDone], import: ['import', r => `${D.importDone} ${what(r)}`], inspect: [null, () => ''] };
  function finished(j) {
    let [key, text] = RESULT[j.kind]; if (j.kind === 'inspect') key = S.purpose === 'restore' ? 'upload-restore' : 'import'; if (j.kind === 'restore' && j.error && S.restoring) key = 'restore';
    if (j.error) { say(key, T.err[j.error] ?? T.err.other); } else {
      say(key, text(j.result), j.kind !== 'check' || j.result.files.every(x => x.good));
      if (j.kind === 'inspect') { S.about = j.result.about; if (S.purpose === 'restore') S.restoring = { name: S.fileName, about: S.about }; else if (!S.about.history) { S.about = null; say(key, T.err.not_inside); } }
      if (j.kind === 'restore') S.restoring = S.pace = null; if (j.kind === 'import' || j.kind === 'restore') S.about = null;
    }
    if (['restore', 'import'].includes(j.kind)) { S.info = null; S.table = null; changed(); }
    S.backups = null; begin();
  }
  // Follows a job until it is done, also one that was started before this page was opened.
  async function follow(j) {
    clearTimeout(timer); if (j) S.job = j;
    try { if (!j) S.job = await call('/job'); } catch (e) { reason(e); if (S.job?.running && live()) timer = setTimeout(follow, 2000); return; }
    if (S.job?.running) { S.follow = S.job.id; if (live()) { jobBox.innerHTML = progress(); timer = setTimeout(follow, 700); } return; }
    if (S.job && S.follow === S.job.id) { S.follow = null; finished(S.job); draw(); }
  }
  async function act(key, path, o, method) { say(key, ''); try { await start(await call(path, o, method)); } catch (e) { say(key, reason(e)); draw(); return false; } return true; }
  async function start(j) { S.follow = j.id; await follow(j); draw(); }
  async function send(file, purpose) {
    const key = purpose === 'restore' ? 'upload-restore' : 'import'; say(key, ''); S.purpose = purpose; S.fileName = file.name; S.about = S.restoring = null; S.up = { got: 0, size: file.size || 1 }; draw();
    try {
      const { id: no, part } = await call('/upload', { size: file.size });
      for (let at = 0; at < file.size; at += part) { await call(`/part?id=${no}&at=${at}`, await file.slice(at, at + part).arrayBuffer(), 'POST', true); if (!S.up) return; S.up.got = Math.min(file.size, at + part); if (view) document.querySelector('.dbjob')?.replaceChildren(...new DOMParser().parseFromString(progress(), 'text/html').body.children); }
      S.up = null; await start(await call('/inspect', { id: no }));
    } catch (e) { S.up = null; say(key, reason(e)); draw(); }
  }
  function begin() {
    if (!live()) return; if (!S.info || !id) load('info', ''); if ((id === 'backup' || !id) && !S.backups) load('backups', '/backups', 'backup-list'); if (id === 'pace' && !S.pace) load('pace', '/pace');
    if (table && S.table?.key !== `${table.file}/${table.name}`) loadTable();
  }

  /* events */
  const sure = (b, text = T.removeSure) => { if ('sure' in b.dataset) return true; b.dataset.sure = ''; b.textContent = text; return false; };
  for (const [k, on] of [['dragover', true], ['dragleave', false], ['drop', false]]) el.addEventListener(k, e => e.target.closest?.('.dropzone')?.classList.toggle('over', on));
  el.addEventListener('click', async e => {
    if (e.target.matches('dialog')) return e.target.close(); // beside the box
    const b = e.target.closest('[data-db]') ?? (getSelection().isCollapsed ? e.target.closest('tbody tr')?.querySelector('[data-db=record]') : null); if (!b) return; const d = b.dataset;
    if (d.db === 'check') act('check', '/check', {});
    else if (d.db === 'stop') { b.disabled = true; call('/stop', {}).catch(() => {}); }
    else if (d.db === 'sort') { const t = S.table; loadTable({ sort: d.col, desc: t.sort === d.col ? !t.desc : false }); }
    else if (d.db === 'record') record(Number(d.n));
    else if (d.db === 'shut') b.closest('dialog').close();
    else if (d.db === 'columns') { S.cols = !S.cols; draw(); }
    else if (d.db === 'insert') { const i = el.querySelector('#sql'); i.setRangeText(i.value ? d.name : `SELECT * FROM ${d.name} LIMIT 100`, i.selectionStart, i.selectionEnd, 'end'); S.sql = i.value; i.focus(); }
    else if (d.db === 'pace') { if (Number(d.n) === S.pace[d.name]) return; try { S.pace = await call('/pace', { [d.name]: Number(d.n) }); say('pace', d.name === 'pause' ? D.pace.pause.saved : D.pace.saved, true); if (d.name === 'pause') changed(); } catch (x) { say('pace', reason(x)); } draw(); }
    else if (d.db === 'example') { S.sql = EXAMPLES[d.n]; const i = el.querySelector('#sql'); i.value = S.sql; i.focus(); }
    else if (d.db === 'backup') act('backup', '/backups', {});
    else if (d.db === 'pickrestore') { S.restoring = { name: d.name, server: true }; say('restore', ''); draw(); el.scrollTo({ top: 0 }); box.querySelector('.warnbox input')?.focus({ preventScroll: true }); }
    else if (d.db === 'cancel') { S.restoring = S.about = null; draw(); }
    else if (d.db === 'drop') { if (!sure(b)) return; try { S.backups = await call('/backups/' + d.name, {}, 'DELETE'); say('backup', D.dropped, true); if (S.restoring?.name === d.name) S.restoring = null; } catch (x) { say('backup', reason(x)); } draw(); }
  });
  el.addEventListener('change', e => {
    const t = e.target; if (t.dataset.file && t.files[0]) return void send(t.files[0], t.dataset.file);
    if (t.id === 'onetable') { S.one = t.value; draw(); }
  });
  el.addEventListener('input', e => { const t = e.target; if (t.id === 'sql') S.sql = t.value; });
  el.addEventListener('keydown', e => { if (e.target.id === 'sql' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.target.form.requestSubmit(); } });
  el.addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation(); const form = e.target, kind = form.dataset.dbform, v = new FormData(form), on = k => v.get(k) === 'on', btn = e.submitter ?? form.querySelector('.main'); if (btn.disabled) return;
    if (kind === 'query') { btn.disabled = true; btn.textContent = T.working; say('query', ''); try { S.result = await call('/query', { sql: S.sql = v.get('sql') }); } catch (x) { S.result = null; say('query', reason(x)); } draw(); }
    if (kind === 'restore') { const x = S.restoring; if (!on('car') && !on('accounts')) { form.querySelector('.msg').textContent = D.nothing; return; } if (!sure(btn, D.restoreSure)) return; btn.disabled = true; await act('restore', '/restore', { ...(x.server && { name: x.name }), car: on('car'), accounts: on('accounts'), backup: on('backup'), sure: true }); }
    if (kind === 'import') { btn.disabled = true; await act('import', '/import', { backup: on('backup') }); }
  });
  draw(); begin(); follow();
  return { close() { if (live()) { view = null; clearTimeout(timer); } } };
}
