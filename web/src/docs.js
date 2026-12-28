// The page /docs for developers: shows the description of the interface (contract/openapi.js) and tries it out,
// in the sandbox with an invented car or, only reading, on this server.
import './docs.css';
import L10N from './i18n.js';
import { SITE } from './site.js';
import { folds, inside, pathOf, tree } from './json.js';
import LOCKUP from './brand/lockup-light.svg?raw';

const $ = (s, at = document) => at.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const kept = k => { try { return localStorage.getItem(k); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const wide = matchMedia('(min-width:900px)'); wide.addEventListener('change', () => { const i = $('.index'); if (i) i.open = wide.matches; });
const known = k => Object.hasOwn(L10N, k ?? ''), wish = [kept('docsLang'), kept('lang'), ...navigator.languages.map(l => l.slice(0, 2).toLowerCase()), 'en'];
const lang = wish.find(known), L = L10N[lang], T = L.api, MOST = 30000, ROOM = 2000; // characters of a text, lines of a tree made at once
document.documentElement.lang = L.locale; document.title = `Nikolane · ${T.title}`;

let spec, shown = null, ops = [], target = 'sandbox', who = { sandbox: undefined, server: undefined }, stream = null; // who: undefined = not asked yet, null = signed out; shown: the login a demo shows to everyone
const prefix = () => target === 'sandbox' ? '/sandbox' : '', host = () => location.origin + prefix();
const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const solve = c => new Promise((ok, no) => { const w = new Worker(new URL('./pow.js', import.meta.url), { type: 'module' }); w.onmessage = e => { w.terminate(); ok(e.data); }; w.onerror = () => { w.terminate(); no(new Error('worker')); }; w.postMessage(c); });

/* who is signed in, and signing in where the login is no secret: in the sandbox, and in a demo */
const send = (path, body, at = target) => fetch((at === 'sandbox' ? '/sandbox' : '') + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
const canEnter = () => target === 'sandbox' || !!shown;
async function lookWho(at = target) { const r = await send('/api/v1/me', null, at), d = await r.json(); who[at] = r.ok ? d.user.name : null; if (at === target) showWho(d.error === 'no_sandbox'); return !!who[at]; }
async function enter(at = target) {
  const login = at === 'sandbox' ? { ...spec.paths['/api/v1/login'].post.requestBody.content['application/json'].example } : shown, c = await (await send('/api/v1/challenge', { name: login.name }, at)).json(); if (!c.challenge) return lookWho(at);
  await send('/api/v1/login', { ...login, challenge: c.challenge, nonce: await solve(c) }, at); return lookWho(at);
}
function showWho(closed = false) {
  const name = who[target], box = $('.who'), note = $('.where .note');
  note.textContent = closed ? T.closed : target === 'sandbox' ? T.sandboxNote : shown ? T.demoNote : T.serverNote; note.classList.toggle('bad', closed);
  box.innerHTML = name ? `<span class="on">${esc(T.signedIn(name))}</span>` : `<span>${T.signedOut}</span>${canEnter() && !closed ? `<button class="btn" data-enter>${L.signIn}</button>` : `<a class="btn" href="/">${T.open}</a>`}`;
}

/* what an answer is made of */
function typeName(s) {
  if (s.$ref) return s.$ref.split('/').at(-1); if (s.anyOf) return s.anyOf.map(x => x.type === 'null' ? T.nullable : typeName(x)).join(' · ');
  const l = [s.type ?? 'any'].flat(), main = l[0] === 'array' ? s.prefixItems ? `[${s.prefixItems.map(typeName).join(', ')}]` : `${typeName(s.items)}[]` : s.enum ? s.enum.filter(x => x !== null).join(' · ') : s.format ? `${l[0]} (${s.format})` : l[0];
  return main + (l.includes('null') ? ` · ${T.nullable}` : '');
}
const models = s => s.$ref ? [typeName(s)] : [...s.anyOf ?? [], ...s.prefixItems ?? [], ...s.items ? [s.items] : []].flatMap(models);
const typed = (s, id) => { let h = esc(typeName(s)); for (const n of new Set(models(s))) h = h.replace(new RegExp(`\\b${n}\\b`), `<button class="ref" data-model="${id}-${n}">${n}</button>`); return h; };
// Everything the given models are made of, each once.
function within(names) { const all = new Set(names); for (const n of all) for (const x of Object.values(spec.components.schemas[n].properties)) for (const m of models(x)) all.add(m); return [...all]; }

/* one address */
const codeBox = (text, cls = '') => `<div class="code ${cls}"><button class="copy" data-copy>${T.copy}</button><pre tabindex="0">${text}</pre></div>`;
// JSON to look at: trees that fold, with buttons for all their levels. `text`: what is copied, if it is not the whole answer.
const jsonBox = (trees, foldable, text) => `<div class="code result json" ${text === undefined ? '' : `data-text="${esc(text)}"`}><div class="tools">${foldable ? `<button data-fold="open">${T.unfold}</button><button data-fold="close">${T.fold}</button>` : ''}<button data-copy>${T.copy}</button></div><div class="trees" tabindex="0">${trees}</div></div>`;
const example = v => jsonBox(`<div class="tree">${tree(v, T.entries)}</div>`, folds(v), JSON.stringify(v, null, 2));
function grow(value) { const t = document.createElement('div'); t.className = 'tree'; t.value = value; t.innerHTML = tree(value, T.entries, ROOM); return t; }
function fill(d) { if (!('later' in d.dataset)) return; delete d.dataset.later; $('.in', d).innerHTML = inside(pathOf(d).reduce((v, k) => v[k], d.closest('.tree').value), T.entries, ROOM); }
function foldAll(box, open) { for (const t of box.querySelectorAll('.tree')) { if (open && $('[data-later]', t)) t.innerHTML = tree(t.value, T.entries); for (const d of t.querySelectorAll('details')) d.open = open; } }
document.addEventListener('toggle', e => { if (e.target.open && e.target.closest('.tree')) fill(e.target); }, true);
const field = (p, id) => {
  const list = p.in === 'path' ? `list="ids-${id}"` : '', v = p.example !== undefined && p.name !== 'tz' ? p.example : '', at = `name="${esc(p.name)}"`, hint = p.name === 'tz' ? p.example : p.schema.format === 'date' ? 'YYYY-MM-DD' : typeName(p.schema);
  return `<label class="param"><span><b>${esc(p.name)}</b>${p.required ? ` <i>${T.required}</i>` : ''}</span>${p.schema.enum ? `<select ${at}><option value=""></option>${p.schema.enum.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : `<input ${at} value="${esc(v)}" placeholder="${esc(hint)}" ${list} ${p.schema.type === 'integer' ? 'inputmode="numeric"' : ''} autocomplete="off" autocapitalize="off" spellcheck="false">`}</label>`;
};
const part = (title, inside, about = '') => `<section class="part"><h3>${title}${about && `<small>${about}</small>`}</h3>${inside}</section>`;
const table = (cls, heads, rows) => `<table class="${cls}"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(l => `<tr>${l.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const need = yes => yes ? `<b class="need">${T.required}</b>` : `<span class="soft">${T.optional}</span>`;
const fields = (name, id, asked) => { const o = spec.components.schemas[name]; return table('fields', [T.name, T.type, ...asked ? [T.required] : [], T.about], Object.entries(o.properties).map(([k, x]) => [`<code>${esc(k)}</code>${asked || o.required?.includes(k) ? '' : ` <span class="soft">${T.optional}</span>`}`, `<span class="type">${typed(x, id)}</span>`, ...asked ? [need(o.required?.includes(k))] : [], rich(x.description ?? '')])); };
// A body or an answer: its kind and the fields of its (first) model.
const content = (s, id, asked) => { const l = models(s); return `<p class="kind">${T.type} <span class="type">${typed(s, id)}</span></p>${l.length ? `<div class="top-model" id="${id}-${l[0]}">${fields(l[0], id, asked)}</div>` : ''}`; };
function reference({ o, id }) {
  const [askKind, ask] = Object.entries(o.requestBody?.content ?? {})[0] ?? [], [kind, answer] = Object.entries(o.responses[200].content)[0];
  const tops = [ask, answer].map(x => x ? models(x.schema) : []), above = tops.flatMap(l => l.slice(0, 1)), rest = within(tops.flat()).filter(n => !above.includes(n));
  const bad = Object.entries(o.responses).filter(([k]) => k !== '200').flatMap(([k, r]) => [...r.description.matchAll(/`([^`]+)`/g)].map(([, c]) => [`<b class="status bad">${k}</b>`, `<code>${esc(c)}</code>`, rich(spec['x-errors'].find(e => e.code === c)?.description ?? '')]));
  return (o.description ? `<p>${rich(o.description)}</p>` : '')
    + part(T.params, o.parameters ? table('given', [T.name, T.place, T.type, T.required, T.about], o.parameters.map(p => [`<code>${esc(p.name)}</code>`, p.in === 'path' ? T.inPath : T.inQuery, `<span class="type">${esc(typeName(p.schema))}</span>`, need(p.required), rich(p.description ?? '')])) : `<p class="none">${T.noParams}</p>`)
    + (ask ? part(T.body, `${content(ask.schema, id, true)}${ask.example === undefined ? '' : `<h4>${T.example}</h4>${example(ask.example)}`}`, askKind) : '')
    + part(`${T.answer} <b class="status good">200</b>`, content(answer.schema, id), kind)
    + (bad.length ? part(T.errors, table('bads', [T.status, T.errorCode, T.about], bad)) : '')
    + (rest.length ? part(T.models, `<div class="models">${rest.map(n => `<details class="model" id="${id}-${n}" open><summary>${n}</summary>${fields(n, id)}</details>`).join('')}</div>`, String(rest.length)) : '');
}
function opened(op) {
  const { o, id } = op, body = o.requestBody?.content['application/json'], text = body && JSON.stringify(body.example, null, 2), tab = (k, name) => `<button role="tab" id="${id}-t-${k}" aria-controls="${id}-p-${k}" data-tab="${k}">${name}</button>`, panel = (k, inside) => `<div role="tabpanel" class="panel ${k}" id="${id}-p-${k}" aria-labelledby="${id}-t-${k}">${inside}</div>`;
  return `<div class="body"><div class="tabs" role="tablist">${tab('doc', T.doc)}${tab('try', T.tryIt)}${tab('code', T.code)}</div>
    ${panel('doc', reference(op))}
    ${panel('try', `${o.parameters ? part(T.params, form(o, id)) : ''}${body ? part(`<label for="b-${id}">${T.body}</label>`, `<textarea id="b-${id}" spellcheck="false" autocapitalize="off" rows="${Math.min(18, text.split('\n').length + 1)}">${esc(text)}</textarea>${id === 'postLogin' ? `<p class="note">${T.solves}</p>` : ''}`, 'application/json') : ''}
      <div class="ask"><div class="line"><b>${op.method.toUpperCase()}</b> <code></code></div><div class="go"></div></div><div class="out" aria-live="polite"></div>`)}
    ${panel('code', `<div class="seg small"><button data-code="curl" aria-pressed="true">curl</button><button data-code="js" aria-pressed="false">JavaScript</button><button data-code="py" aria-pressed="false">Python</button></div>${codeBox('')}`)}</div>`;
}
function choose(op, k) {
  op.tab = k; for (const b of op.el.querySelectorAll('[data-tab]')) { b.setAttribute('aria-selected', b.dataset.tab === k); b.tabIndex = b.dataset.tab === k ? 0 : -1; }
  for (const x of op.el.querySelectorAll('.panel')) x.hidden = !x.classList.contains(k);
  if (k !== 'try' && stream?.op === op) halt(); begin(op);
}
const RARE = ['tz', 'before', 'at', 'from', 'to'];
function form(o, id) {
  const rare = o.parameters.filter(p => p.in === 'query' && RARE.includes(p.name)), all = l => l.map(p => field(p, id)).join(''), usual = o.parameters.filter(p => !rare.includes(p)), fold = usual.length && rare.length;
  return `<form class="params"><datalist id="ids-${id}"></datalist>${fold ? `${all(usual)}<details class="more"><summary>${esc(T.moreParams(rare.length))}</summary><div class="params">${all(rare)}</div></details>` : all(o.parameters)}<button hidden></button></form>`;
}
const isFile = op => /octet-stream|gzip/.test(Object.keys(op.o.responses[200].content)[0]);
const hinder = op => target === 'sandbox' ? op.o['x-sandbox'] === false && T.notHere : op.method !== 'get' && T.readOnly;
function requestOf(op, el) {
  let path = op.path; const q = new URLSearchParams();
  for (const i of el.querySelectorAll('.params [name]')) { const v = i.value.trim(); if (path.includes(`{${i.name}}`)) path = path.replace(`{${i.name}}`, encodeURIComponent(v)); else if (v) q.set(i.name, v); }
  return { path: path + (q.size ? `?${q}` : ''), body: $('textarea', el)?.value };
}
function refresh(op) { // the button and the example code follow what is typed and chosen
  const el = op.el; if (!$('.go', el)) return;
  const why = hinder(op), { path, body } = requestOf(op, el), name = $('[data-code][aria-pressed=true]', el).dataset.code, url = host() + path;
  if (!stream || stream.op !== op) $('.go', el).innerHTML = why ? `<p class="note">${why}</p>` : isFile(op) ? `<a class="btn main" href="${esc(prefix() + path)}" download>${T.file}</a>` : `<button class="btn main" data-run>${T.run}</button>`;
  $('.line code', el).textContent = url; $('.code .code pre', el).innerHTML = colour(name, { curl, js: script, py: python }[name](op, url, body));
}
const isRaw = op => 'application/octet-stream' in (op.o.requestBody?.content ?? {}), kindOf = op => isRaw(op) ? 'application/octet-stream' : 'application/json'; // raw: a piece of a file instead of JSON
const quote = s => `'${s.replaceAll("'", `'\\''`)}'`, squeeze = s => { try { return JSON.stringify(JSON.parse(s)); } catch { return s; } };
const curl = (op, url, body) => [`curl ${op.method === 'get' ? '' : `-X ${op.method.toUpperCase()} `}${quote(url)}`, ...(op.id === 'postLogin' ? ['-c cookies.txt'] : op.o['x-role'] === 'all' ? [] : ['-b cookies.txt']), ...(op.method === 'get' ? [] : [`-H 'Origin: ${location.origin}'`, `-H 'Content-Type: ${kindOf(op)}'`, isRaw(op) ? '--data-binary @piece' : `-d ${quote(squeeze(body ?? '{}'))}`]), ...(op.id === 'getLive' ? ['-N'] : [])].join(' \\\n  ');
const script = (op, url, body) => `const r = await fetch(${JSON.stringify(url)}, {${op.method === 'get' ? '' : `\n  method: '${op.method.toUpperCase()}',`}\n  headers: {${op.o['x-role'] === 'all' ? '' : ' Cookie: cookie,'}${op.method === 'get' ? '' : ` Origin: ${JSON.stringify(location.origin)}, 'Content-Type': '${kindOf(op)}'`} },${op.method === 'get' ? '' : `\n  body: ${isRaw(op) ? "await (await import('node:fs/promises')).readFile('piece')" : `JSON.stringify(${squeeze(body ?? '{}')})`},`}\n});\n${op.id === 'getLive' ? 'for await (const part of r.body.pipeThrough(new TextDecoderStream())) console.log(part);' : `console.log(r.status, await r.${op.json ? 'json' : 'text'}());`}`;
const literal = v => v === null ? 'None' : v === true ? 'True' : v === false ? 'False' : Array.isArray(v) ? `[${v.map(literal).join(', ')}]` : typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${literal(x)}`).join(', ')}}` : JSON.stringify(v);
function python(op, url, body) {
  const get = op.method === 'get', open = op.o['x-role'] === 'all'; let data = body ?? '{}'; try { data = literal(JSON.parse(data)); } catch { /* not finished typing */ }
  const head = [...open ? [] : ['"Cookie": cookie'], ...get ? [] : [`"Origin": ${JSON.stringify(location.origin)}`, `"Content-Type": "${kindOf(op)}"`]];
  const answer = op.id === 'getLive' ? 'for line in r:\n        print(line.decode(), end="")' : isFile(op) ? 'open("download", "wb").write(r.read())' : op.json ? 'print(r.status, json.load(r))' : 'print(r.status, r.read().decode())';
  return `import ${get && !op.json ? '' : 'json, '}urllib.request\n\nrequest = urllib.request.Request(\n    ${JSON.stringify(url)},${get ? '' : `\n    method="${op.method.toUpperCase()}",\n    data=${isRaw(op) ? 'open("piece", "rb").read()' : `json.dumps(${data}).encode()`},`}\n    headers={${head.join(', ')}},\n)\nwith urllib.request.urlopen(request) as r:\n    ${answer}`;
}
const LOGIN = { js: () => `// login.mjs
import { createHash } from 'node:crypto';

const site = ${JSON.stringify(location.origin)}, api = site + '/sandbox/api/v1/';
const post = (path, body) => fetch(api + path, {
  method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

const { challenge, bits } = await (await post('challenge', { name: 'sandbox' })).json();
let nonce = 0;
while (createHash('sha256').update(\`\${challenge}:\${nonce}\`).digest().readUInt32BE(0) >>> (32 - bits)) nonce++;

const login = await post('login', { name: 'sandbox', password: 'sandbox', challenge, nonce: String(nonce) });
const cookie = login.headers.get('set-cookie').split(';')[0];
console.log(await (await fetch(api + 'status', { headers: { Cookie: cookie } })).json());`,
py: () => `# login.py
import hashlib, json, urllib.request

site = ${JSON.stringify(location.origin)}
api = site + "/sandbox/api/v1/"

def post(path, body):
    head = {"Origin": site, "Content-Type": "application/json"}
    return urllib.request.urlopen(urllib.request.Request(api + path, json.dumps(body).encode(), head))

c = json.load(post("challenge", {"name": "sandbox"}))
nonce = 0
while int.from_bytes(hashlib.sha256(f"{c['challenge']}:{nonce}".encode()).digest()[:4], "big") >> (32 - c["bits"]):
    nonce += 1

login = post("login", {"name": "sandbox", "password": "sandbox", "challenge": c["challenge"], "nonce": str(nonce)})
cookie = login.headers["Set-Cookie"].split(";")[0]
print(json.load(urllib.request.urlopen(urllib.request.Request(api + "status", headers={"Cookie": cookie}))))` };

// Colours for the examples. The first group that fits wins, so nothing inside a string or a comment is taken for code.
const STRING = String.raw`[fb]?(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')`, NUMBER = String.raw`\b\d+(?:\.\d+)?\b`, CALL = String.raw`\b[A-Za-z_]\w*(?=\()`;
const GRAMMAR = {
  curl: { s: String.raw`'[^']*'|\\'`, w: String.raw`^curl\b`, f: String.raw`(?<=\s)--?[A-Za-z][\w-]*`, d: String.raw`\b(?:POST|DELETE)\b` },
  js: { c: String.raw`\/\/.*`, s: STRING + '|`(?:\\\\.|[^`\\\\])*`', w: String.raw`\b(?:import|from|const|let|await|async|for|of|while|return|new)\b`, d: String.raw`${NUMBER}|\b(?:true|false|null)\b`, f: CALL },
  py: { c: '#.*', s: STRING, w: String.raw`\b(?:import|def|return|while|for|in|with|as)\b`, d: String.raw`${NUMBER}|\b(?:True|False|None)\b`, f: CALL },
};
for (const [k, g] of Object.entries(GRAMMAR)) GRAMMAR[k] = new RegExp(Object.entries(g).map(([n, x]) => `(?<${n}>${x})`).join('|'), 'gm');
function colour(name, text) {
  let out = '', at = 0;
  for (const m of text.matchAll(GRAMMAR[name])) { out += `${esc(text.slice(at, m.index))}<span class="${Object.keys(m.groups).find(k => m.groups[k] !== undefined)}">${esc(m[0])}</span>`; at = m.index + m[0].length; }
  return out + esc(text.slice(at));
}

/* trying it out */
const paint = s => esc(s).replace(/(&#34;(?:\\.|(?!&#34;).)*&#34;)(\s*:)?|\b(true|false|null)\b|(?<![\w#;&])-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi, (m, str, colon, word) => str ? colon ? `<span class="n">${str}</span>${colon}` : `<span class="s">${str}</span>` : word ? `<span class="w">${m}</span>` : `<span class="d">${m}</span>`);
function show(el, status, text, about = '', value) { // value: the same as JSON, if it is
  const json = value !== undefined, long = !json && text.length > MOST, out = $('.out', el);
  out.innerHTML = `<h4>${T.response} ${status ? `<b class="status ${status < 400 ? 'good' : 'bad'}">${status}</b>` : ''}<small>${esc(about)}</small></h4>${json ? jsonBox('', folds(value)) : codeBox(paint(long ? text.slice(0, MOST) : text) || T.empty, 'result')}${long ? `<p class="note">${T.cut(MOST.toLocaleString(L.locale))}</p>` : ''}`;
  if (json) $('.trees', out).append(grow(value)); out.full = text;
}
const say = (el, text) => { $('.out', el).innerHTML = `<p class="note bad">${esc(text)}</p>`; };
const halt = () => { if (!stream) return; const { op, source } = stream; stream = null; source.close(); refresh(op); };
async function run(op) {
  const el = op.el, btn = $('[data-run]', el); halt(); btn.disabled = true; btn.textContent = T.running;
  try {
    if (op.o['x-role'] !== 'all') await prepare(); // the first time without being asked
    if (op.id === 'getLive') { listen(op); return; }
    let { path, body } = requestOf(op, el);
    if (body !== undefined) {
      let b; try { b = JSON.parse(body); } catch { say(el, T.badBody); return; }
      if (op.id === 'postLogin' && b && !b.challenge && !b.nonce) { const c = await (await send('/api/v1/challenge', { name: b.name })).json(); if (c.challenge) { b = { ...b, challenge: c.challenge, nonce: await solve(c) }; body = JSON.stringify(b, null, 2); $('textarea', el).value = body; } }
    }
    const ask = () => fetch(prefix() + path, { method: op.method.toUpperCase(), headers: op.method === 'get' ? {} : { 'Content-Type': 'application/json' }, body: op.method === 'get' ? undefined : body ?? '{}', signal: AbortSignal.timeout(20000) });
    let began = performance.now(), r = await ask();
    if (r.status === 401 && canEnter() && who[target] && op.o['x-role'] !== 'all') { await enter(); began = performance.now(); r = await ask(); } // the sandbox has begun anew meanwhile
    const text = await r.text(), ms = Math.round(performance.now() - began); let nice = text, value; if (/json/.test(r.headers.get('content-type'))) try { value = JSON.parse(text); nice = JSON.stringify(value, null, 2); } catch { /* as it came */ }
    show(el, r.status, nice, `${ms} ms · ${(text.length / 1024).toLocaleString(L.locale, { maximumFractionDigits: 1 })} KB`, value);
    if (r.status === 401 || op.path === '/api/v1/login' || op.path === '/api/v1/logout') { if (op.id === 'postLogin' && $('textarea', el)) $('textarea', el).value = JSON.stringify({ ...JSON.parse($('textarea', el).value), challenge: '', nonce: '' }, null, 2); await lookWho(); } // each puzzle works once
  } catch { say(el, T.failed); } finally { refresh(op); }
}
function listen(op) {
  const source = new EventSource(prefix() + op.path), lines = []; stream = { op, source };
  $('.go', op.el).innerHTML = `<button class="btn" data-stop>${T.stop}</button>`;
  source.onmessage = e => { // the newest on top, folded like the one before it
    const value = JSON.parse(e.data), time = new Date().toLocaleTimeString(L.locale), old = lines.length && $('.trees', op.el); lines.unshift(`${time}\n${JSON.stringify(value, null, 2)}`); lines.length = Math.min(lines.length, 20);
    if (!old) show(op.el, 200, lines[0], '', value);
    else { const was = new Map([...$('.tree', old).querySelectorAll('details')].map(d => [pathOf(d).join('\n'), d.open])), t = grow(value); for (const d of t.querySelectorAll('details')) d.open = was.get(pathOf(d).join('\n')) ?? d.open; old.prepend(t); while (old.children.length > 20) old.lastChild.remove(); }
    $('.out .tree', op.el).insertAdjacentHTML('afterbegin', `<div class="c">${time}</div>`); $('.out', op.el).full = lines.join('\n\n');
  };
  source.onerror = () => { if (source.readyState === EventSource.CLOSED) { halt(); say(op.el, T.failed); lookWho().catch(() => {}); } };
}

// The newest entries fill in the {id}, so that there is something to see.
const LISTS = { drives: 'items', charges: 'items', parking: 'items', cost: 'items', places: '', cockpits: 'list' };
async function fillId(op) {
  const kind = op.path.split('/')[3], input = $('.params [name=id]', op.el); if (!input || !(kind in LISTS) || !who[target] || input.typed) return;
  const r = await send(`/api/v1/${kind === 'cost' ? 'charges' : kind}${LISTS[kind] === 'items' ? '?size=10' : ''}`), d = r.ok ? await r.json() : null, l = d && (LISTS[kind] ? d[LISTS[kind]] : d); if (!l?.length || input.typed) return;
  input.value = l[0].id; $('datalist', op.el).innerHTML = l.map(x => `<option value="${esc(x.id)}">`).join(''); refresh(op);
}
const ready = {}; // one sign-in for all that are opened at the same time
const prepare = (at = target) => { if (!canEnter() || who[at] !== undefined) return Promise.resolve(); return ready[at] ??= lookWho(at).then(on => on || enter(at)).finally(() => { ready[at] = null; }); };
async function begin(op) { // reading shows its answer at once where nothing private can appear
  if (op.tab === 'doc') return; const at = target;
  try { await prepare(); await fillId(op); } catch { return; }
  const role = op.o['x-role']; if (at !== target || !canEnter() || op.method !== 'get' || op.id === 'getLive' || !op.el.open || op.tab !== 'try' || $('.out', op.el).innerHTML || !$('[data-run]', op.el)) return;
  if (role === 'all' || who[at] && (at === 'sandbox' || role !== 'admin')) run(op);
}
function mark(op) { for (const a of document.querySelectorAll('nav a')) if (a.dataset.for === op.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }

/* the page */
function draw() {
  const group = t => ops.filter(x => x.o.tags[0] === t.name), badge = m => `<span class="m ${m}">${m === 'delete' ? 'DEL' : m.toUpperCase()}</span>`;
  document.body.innerHTML = `<header class="top"><a class="logo" href="${SITE}" target="_blank" rel="noopener noreferrer" aria-label="Nikolane">${LOCKUP}</a><b>API</b><span class="version">${esc(spec.info.version)}</span><div class="seg pick"><button data-target="sandbox" aria-pressed="true">${T.sandbox}</button><button data-target="server" aria-pressed="false">${T.server}</button></div><div class="who"></div><a class="home" href="/">${T.back}</a><select data-look aria-label="${L.theme}">${[['auto', L.auto], ['light', L.light], ['dark', L.dark]].map(([k, t]) => `<option value="${k}" ${k === window.theme.get() ? 'selected' : ''}>${t}</option>`).join('')}</select><select data-lang aria-label="${T.language}">${Object.keys(L10N).map(k => `<option value="${k}" ${k === lang ? 'selected' : ''}>${({ zh: '中文', de: 'Deutsch', en: 'English' })[k] ?? k}</option>`).join('')}</select></header>
  <div class="page"><aside><details class="index" ${wide.matches ? 'open' : ''}><summary>${T.list}</summary><input type="search" placeholder="${T.search}" aria-label="${T.search}"><nav>${spec.tags.map(t => `<section><h3>${esc(t['x-title'])}</h3>${group(t).map(x => `<a href="#${x.id}" data-for="${x.id}">${badge(x.method)}<span>${esc(x.o.summary)}</span></a>`).join('')}</section>`).join('')}<p class="note" hidden>${T.none}</p></nav></details></aside>
  <main><h1>${T.title}</h1>
  <section class="start"><h2>${T.start}</h2><ol><li>${T.step1}</li><li>${T.step2}</li><li>${T.step3}</li></ol><div class="where"><p class="note"></p></div>
  <div class="quick">${['getStatus', 'getDrives', 'getStats', 'getLive'].map(id => ops.find(x => x.id === id)).map(x => `<a class="btn" href="#${x.id}" data-for="${x.id}">${esc(x.o.summary)}</a>`).join('')}</div>
  <details class="more login"><summary>${T.login}</summary><div class="seg small"><button data-login="js" aria-pressed="true">JavaScript</button><button data-login="py" aria-pressed="false">Python</button></div>${codeBox(colour('js', LOGIN.js()))}</details>
  <details class="more"><summary>${T.rules}</summary><p>${rich(spec.info.description)}</p></details>
  <p class="file"><a class="btn" href="/api/v1/openapi.json?lang=${lang}" download="nikolane-openapi.json">${T.spec}</a><span class="note">${T.specNote}</span></p></section>
  ${spec.tags.map(t => `<section class="group" data-group><h2>${esc(t['x-title'])}</h2><p>${rich(t.description)}</p>
    <div class="ops">${group(t).map(x => `<details class="op ${x.method}" id="${x.id}"><summary>${badge(x.method)}<code>${esc(x.path).replace(/\//g, '/<wbr>')}</code><span class="sum">${esc(x.o.summary)}</span>${x.o['x-role'] === 'user' ? '' : `<span class="role">${x.o['x-role'] === 'admin' ? T.admin : T.anyone}</span>`}</summary></details>`).join('')}</div></section>`).join('')}
  <section class="group"><h2>${T.errors}</h2><div class="ops errors">${table('bads', [T.status, T.errorCode, T.about], spec['x-errors'].map(e => [`<b class="status bad">${e.status}</b>`, `<code>${esc(e.code)}</code>`, rich(e.description)]))}</div></section></main></div>`;
  new ResizeObserver(([e]) => document.documentElement.style.setProperty('--top', `${Math.round(e.target.offsetHeight)}px`)).observe($('.top')); // its height differs with the language and the width
  for (const x of ops) { x.el = document.getElementById(x.id); x.el.addEventListener('toggle', () => { if (!x.el.open) { if (stream?.op === x) halt(); return; } if (!$('.body', x.el)) { x.el.insertAdjacentHTML('beforeend', opened(x)); refresh(x); choose(x, 'doc'); } else begin(x); mark(x); history.replaceState(null, '', '#' + x.id); }); }
}
const press = (b, k) => { for (const x of b.parentElement.querySelectorAll(`[data-${k}]`)) x.setAttribute('aria-pressed', x === b); };
const opOf = el => ops.find(x => x.el === el.closest('.op'));
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-for]'); if (!b) return; const d = b.dataset;
  if (d.for) { e.preventDefault(); jump(d.for); if (!wide.matches) $('.index').open = false; }
  else if (d.target) { halt(); target = d.target; press(b, 'target'); if (canEnter()) who[target] = undefined; showWho(); for (const x of ops) { if (x.el.open) { $('.out', x.el).innerHTML = ''; } refresh(x); } (canEnter() ? prepare() : lookWho()).catch(() => {}).then(() => { for (const x of ops) if (x.el.open) begin(x); }); }
  else if ('enter' in d) { b.disabled = true; enter().catch(() => { b.disabled = false; }); }
  else if ('run' in d) run(opOf(b)); else if ('stop' in d) halt();
  else if (d.tab) choose(opOf(b), d.tab);
  else if (d.model) { const m = document.getElementById(d.model); if (m.matches('details')) m.open = true; m.scrollIntoView({ block: 'start' }); $('summary', m)?.focus({ preventScroll: true }); }
  else if (d.code) { press(b, 'code'); refresh(opOf(b)); }
  else if (d.login) { press(b, 'login'); $('.login pre').innerHTML = colour(d.login, LOGIN[d.login]()); }
  else if (d.fold) foldAll(b.closest('.code'), d.fold === 'open');
  else if ('copy' in d) { const text = b.closest('.out')?.full ?? b.closest('.code').dataset.text ?? $('pre', b.parentElement).textContent; navigator.clipboard?.writeText(text).then(() => { b.textContent = T.copied; setTimeout(() => { b.textContent = T.copy; }, 1500); }, () => {}); }
});
document.addEventListener('submit', e => { e.preventDefault(); const op = opOf(e.target); if ($('[data-run]', op.el)) run(op); });
document.addEventListener('input', e => {
  if (e.target.type === 'search') {
    const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean); let any = false;
    for (const s of document.querySelectorAll('nav section')) { let some = false; for (const a of s.querySelectorAll('a')) { const x = ops.find(x => x.id === a.dataset.for), text = `${x.method} ${x.path} ${x.o.summary}`.toLowerCase(); x.el.hidden = a.hidden = !words.every(w => text.includes(w)); some ||= !a.hidden; } s.hidden = !some; any ||= some; }
    $('nav .note').hidden = any; for (const g of document.querySelectorAll('[data-group]')) g.hidden = !$('.op:not([hidden])', g); $('.start').hidden = words.length > 0;
  } else if (e.target.matches('[data-look]')) window.theme.set(e.target.value);
  else if (e.target.matches('[data-lang]')) { keep('docsLang', e.target.value); location.reload(); } else if (e.target.closest('.op')) { e.target.typed = true; refresh(opOf(e.target)); }
});
const jump = (id = location.hash.slice(1)) => { const x = ops.find(x => x.id === id); if (x) { x.el.open = true; x.el.scrollIntoView(); } };
addEventListener('hashchange', () => jump());
addEventListener('keydown', e => { const t = e.target.closest?.('[data-tab]'), step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (t && step) { const l = [...t.parentElement.children], n = l[(l.indexOf(t) + step + l.length) % l.length]; choose(opOf(t), n.dataset.tab); n.focus(); }
  if (e.key === '/' && !e.target.closest?.('input,textarea,select') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); $('.index').open = true; $('[type=search]').focus(); } });

try {
  spec = await (await fetch('/api/v1/openapi.json?lang=' + lang)).json();
  shown = await fetch('/api/v1/setup').then(r => r.json()).then(d => d.login ?? null, () => null);
  ops = Object.entries(spec.paths).flatMap(([path, l]) => Object.entries(l).map(([method, o]) => ({ path, method, o, id: o.operationId, json: 'application/json' in o.responses[200].content })));
  draw(); showWho(); jump(); prepare().catch(() => {});
} catch (e) { console.error(e); document.body.textContent = T.failed; }
