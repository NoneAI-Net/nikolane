// Where the data of the car comes from: the choice and the sign-in, for the first steps and for the settings.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TOOL = 'https://github.com/adriankumpf/tesla_auth';
const TONE = { ok: 'good', connecting: 'wait', off: 'none' };
const PIC = { good: '<path d="M6 12.500l4 4 8-9"/>', wait: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/>', none: '<path d="M7 12h10"/>', bad: '<path d="M12 6v7M12 17v.200"/>' };
let form = { kind: 'owner', region: 'world', open: false };
export const resetSource = () => { form = { kind: 'owner', region: 'world', open: false }; };
export const sourceForm = () => form;
export const troubled = code => code !== undefined && !['ok', 'connecting'].includes(code);

// `about` is the answer of /api/v1/source, `car` the name on record.
export function sourceState(about, T, car) {
  const S = T.src, tone = TONE[about.state] ?? 'bad';
  return `<div class="su-checks" aria-live="polite"><div class="su-check ${tone}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PIC[tone]}</svg><div><b>${S.state[about.state]}</b><p>${about.state === 'ok' && !car ? S.waiting : S.hint[about.state]}</p></div></div></div>`;
}
export default function sourcePart(about, { T, segment, field, message, car, inSetup = false, buttons = '' }) {
  const S = T.src; if (about.fixed) return `<div class="card part">${sourceState(about, T, car)}<p class="note">${S.fixed}</p></div>`;
  const connected = about.kind !== null, open = !connected || form.open, wrap = (html, cls = '') => inSetup ? html : `<div class="card part ${cls}">${html}</div>`;
  const kind = k => { const t = S.kinds[k.id]; return `<label class="srckind"><input type="radio" name="kind" value="${k.id}" ${k.id === form.kind ? 'checked' : ''} ${k.ready ? '' : 'disabled'}><span><b>${t.name} <i>${k.ready ? t.tag : S.soon}</i></b><small>${t.about}</small><ul>${t.points.map(p => `<li>${p}</li>`).join('')}</ul></span></label>`; };
  const now = connected || !inSetup ? wrap(`${connected ? `<h2>${S.kinds[about.kind].name}</h2>` : ''}${sourceState(about, T, car)}${about.cars.length > 1 ? `<label class="field" for="usecar"><span class="k">${S.car}</span><select id="usecar" data-usecar>${about.cars.map(c => `<option value="${esc(c.key)}" ${c.key === about.car ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    ${connected && !open ? `<div class="row srcrow"><button type="button" class="btn" data-source="change">${S.change}</button>${inSetup ? '' : `<button type="button" class="btn bad" data-source="drop">${S.drop}</button>`}</div>${inSetup ? '' : `<p class="note">${S.dropNote}</p>${message}`}` : ''}`) : '';
  const ask = open ? `<form class="${inSetup ? '' : 'card part'}" data-form="source"><fieldset class="srckinds"><legend class="k">${S.choose}</legend>${about.kinds.map(kind).join('')}</fieldset>
    <div class="opt"><span class="k">${S.region}</span>${segment('region', form.region, [['world', S.world], ['china', S.china]])}</div>
    <ol class="steps">${S.how.map(t => `<li>${t(x => `<a href="${TOOL}" target="_blank" rel="noopener noreferrer">${x}</a>`)}</li>`).join('')}</ol>
    ${field('token', S.token, 'type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="6000" required', S.tokenHint)}
    <div class="consent"><ul>${S.risks.map(r => `<li>${r}</li>`).join('')}</ul></div><label class="tick"><input type="checkbox" name="agree" required><span>${S.agree}</span></label>
    ${message}<div class="su-go">${connected ? `<button type="button" class="btn" data-source="cancel">${S.cancel}</button>` : ''}<button class="btn main">${S.connect}</button></div></form>` : '';
  return now + ask + buttons;
}
