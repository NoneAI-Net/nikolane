// Where the data of the car comes from: the choice and the sign-in, for the first steps and for the settings.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TONE = { ok: 'good', connecting: 'wait', off: 'none' };
const PIC = { good: '<path d="M6 12.500l4 4 8-9"/>', wait: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/>', none: '<path d="M7 12h10"/>', bad: '<path d="M12 6v7M12 17v.200"/>' };
// `token`: enter a refresh token instead of signing in. `wait`: a sign-in that has begun, { id, page, end, before }.
const empty = () => ({ kind: 'owner', region: 'world', open: false, token: false, wait: null }), MOBILE = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
let form = empty(), system = /Win/.test(navigator.userAgent) ? 'windows' : /Linux|X11/.test(navigator.userAgent) ? 'linux' : 'mac';
export const resetSource = () => { form = empty(); };
export const sourceForm = () => form;
export const chooseSystem = s => { system = s; };
// Whether the sign-in that is waited for has led to a connection, here or in another tab.
export const arrivedSource = about => !!form.wait && about.connected !== form.wait.before;
export const waitFor = (r, before) => { form.wait = { id: r.id, page: r.page, end: Date.now() + r.seconds * 1000, before }; };

// The one line for the terminal. The script behind it is server/source/helper/.
function command(lang) {
  const at = `${location.origin}/api/v1/helper/${form.wait.id}?system=${system}&lang=${lang}`;
  return { at, line: { mac: `curl -fsSL '${at}' | sh`, linux: `(curl -fsSL '${at}' || wget -qO- '${at}') | sh`, windows: `irm '${at}' | iex` }[system] };
}
function waitPart(T, { segment, field, message, inSetup }) {
  const S = T.src.si, over = Date.now() >= form.wait.end, { at, line } = command(T.locale.slice(0, 2)), time = new Date(form.wait.end).toLocaleTimeString(T.locale, { hour: '2-digit', minute: '2-digit' });
  const again = `<button type="button" class="btn ${over ? 'main' : ''}" data-source="again">${S.again}</button>`, cancel = `<button type="button" class="btn" data-source="cancel">${T.src.cancel}</button>`, box = html => inSetup ? `<div class="signin">${html}</div>` : `<div class="card part signin">${html}</div>`;
  if (over) return box(`<h2>${S.title}</h2><p class="note" role="status">${S.over}</p><div class="su-go">${cancel}${again}</div>`);
  return box(`<h2>${S.title}</h2>${MOBILE ? `<p class="note">${S.phone}</p>` : ''}
    <div class="opt" role="group" aria-label="${S.system}"><span class="k">${S.system}</span>${segment('system', system, [['mac', 'macOS'], ['windows', 'Windows'], ['linux', 'Linux']])}</div>
    <ol class="steps"><li>${S.open[system]}</li><li>${S.run}<div class="cmd"><code tabindex="0" aria-label="${S.cmd}">${esc(line)}</code><button type="button" class="btn" data-copy>${S.copy}</button></div></li><li>${S.sign(system === 'windows')}</li></ol>
    <p class="waiting" role="status"><i></i>${S.wait(time)}</p>
    <details><summary>${S.what}</summary><p>${S.whatText} <a href="${esc(at)}" target="_blank" rel="noopener noreferrer">${S.show}</a></p></details>
    <details data-paste ${MOBILE ? 'open' : ''}><summary>${S.other}</summary><form data-form="signedin"><ol class="steps">${S.otherSteps.map(t => `<li>${t(x => `<a href="${esc(form.wait.page)}" target="_blank" rel="noopener noreferrer">${x}</a>`)}</li>`).join('')}</ol><p class="note">${S.otherNote}</p>
    ${field('back', S.back, 'type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="6000" required')}${message}<div class="su-go"><button class="btn main">${S.finish}</button></div></form></details>
    <div class="su-go">${cancel}${again}</div>`);
}
export const troubled = code => code !== undefined && !['ok', 'connecting'].includes(code);

// `about` is the answer of /api/v1/source, `car` the name on record.
export function sourceState(about, T, car) {
  const S = T.src, tone = TONE[about.state] ?? 'bad';
  return `<div class="su-checks" aria-live="polite"><div class="su-check ${tone}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PIC[tone]}</svg><div><b>${S.state[about.state]}</b><p>${about.state === 'ok' && !car ? S.waiting : S.hint[about.state]}</p></div></div></div>`;
}
export default function sourcePart(about, { T, segment, field, message, car, pull, inSetup = false, buttons = '' }) {
  const S = T.src, I = S.si; if (about.fixed) return `<div class="card part">${sourceState(about, T, car)}<p class="note">${S.fixed}</p></div>`;
  const connected = about.kind !== null, open = !connected || form.open || !!form.wait, wrap = (html, cls = '') => inSetup ? html : `<div class="card part ${cls}">${html}</div>`;
  const kind = k => { const t = S.kinds[k.id]; return `<label class="srckind"><input type="radio" name="kind" value="${k.id}" ${k.id === form.kind ? 'checked' : ''} ${k.ready ? '' : 'disabled'}><span><b>${t.name} <i>${k.ready ? t.tag : S.soon}</i></b><small>${t.about}</small><ul>${t.points.map(p => `<li>${p}</li>`).join('')}</ul></span></label>`; };
  const now = connected || !inSetup ? wrap(`${connected ? `<h2>${S.kinds[about.kind].name}</h2>` : ''}${sourceState(about, T, car)}${about.cars.length > 1 ? `<label class="field" for="usecar"><span class="k">${S.car}</span><select id="usecar" data-usecar>${about.cars.map(c => `<option value="${esc(c.key)}" ${c.key === about.car ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    ${connected && !open ? `<div class="row srcrow"><button type="button" class="btn" data-source="change">${S.change}</button>${inSetup ? '' : `<button type="button" class="btn bad" data-source="drop">${S.drop}</button>`}</div>${inSetup ? '' : `<p class="note">${S.dropNote}</p>${message}`}` : ''}`) : '';
  const P = S.pull, toPace = x => `<a href="#database/pace">${x}</a>`, often = connected && !open && !inSetup && about.kind === 'owner' ? wrap(`<h2>${P.title}</h2><p class="note">${P.about(toPace)}</p><div class="opt" role="group" aria-label="${P.title}">${segment('pull', pull, [['saving', P.saving], ['standard', P.standard]])}</div><p>${P.hint[pull]}</p><p class="note">${P.same(toPace)}</p>`, 'pull') : '';
  const ask = form.wait ? waitPart(T, { segment, field, message, inSetup }) : open ? `<form class="${inSetup ? '' : 'card part'}" data-form="source"><fieldset class="srckinds"><legend class="k">${S.choose}</legend>${about.kinds.map(kind).join('')}</fieldset>
    <div class="opt"><span class="k">${S.region}</span>${segment('region', form.region, [['world', S.world], ['china', S.china]])}</div>
    ${form.token ? `<ol class="steps">${S.how.map(t => `<li>${t}</li>`).join('')}</ol>${field('token', S.token, 'type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="6000" required', S.tokenHint)}` : `<p class="note safe">${I.safe}</p>`}
    <div class="consent"><ul>${S.risks.map(r => `<li>${r}</li>`).join('')}</ul></div><label class="tick"><input type="checkbox" name="agree" required><span>${S.agree}</span></label>
    ${message}<div class="su-go">${connected ? `<button type="button" class="btn" data-source="cancel">${S.cancel}</button>` : ''}<button class="btn main">${form.token ? S.connect : I.go}</button></div><button type="button" class="su-later" data-source="way">${form.token ? I.noToken : I.haveToken}</button></form>` : '';
  return now + often + ask + buttons;
}
