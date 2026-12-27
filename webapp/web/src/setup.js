// The pages of the first installation: the administrator's account, then a few steps that can be left for later.
// main.js keeps the state and handles the buttons (data-setup) and the form.
import { SITE } from './site.js';
import sourcePart from './source.js';
export const LAST = 4; // 1 is the account
const MARK = { good: '<path d="M6 12.500l4 4 8-9"/>', wait: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/>', none: '<path d="M7 12h10"/>' };

export default function page({ step, T, checks: c, source, opt, segment, field, nameAttrs, message, legal, langs, theme, units, currency, esri, capacity }) {
  const S = T.su, progress = `<div class="su-steps" role="img" aria-label="${S.of(step, LAST)}: ${S.steps[step - 1]}">${S.steps.map((n, i) => `<span class="${i + 1 < step ? 'past' : i + 1 === step ? 'now' : ''}"><i></i>${n}</span>`).join('')}</div>`;
  const row = (kind, name, text) => `<div class="su-check ${kind}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${MARK[kind]}</svg><div><b>${name}</b><p>${text}</p></div></div>`;
  const buttons = (next, extra = '', main = true) => `<div class="su-go">${step > 2 ? `<button type="button" class="btn" data-setup="back">${S.back}</button>` : ''}<button type="button" class="btn ${main ? 'main' : ''}" data-setup="${step === LAST ? 'end' : 'next'}">${next}</button></div>${extra || (step < LAST ? `<button type="button" class="su-later" data-setup="later">${S.later}</button>` : '')}`;
  const frame = (title, note, body, tag = 'div', attrs = '') => `<div class="setup">${step === 1 ? `<a class="site" href="${SITE}" target="_blank" rel="noopener noreferrer" aria-label="Nikolane"><img src="/app.svg" alt="" width="60" height="60"></a>` : ''}${progress}${step === 1 ? `<div class="su-lang">${segment('lang', langs.now, langs.all)}</div>` : ''}<${tag} class="card" ${attrs}><h1 tabindex="-1">${title}</h1><p class="note">${note}</p>${body}</${tag}>${legal()}</div>`;

  if (step === 1) return frame(S.welcome, S.intro, `${field('code', S.code, 'autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" required placeholder="XXXX-XXXX-XXXX"', S.codeHint)}
    ${field('name', T.userName, `autocomplete="username" ${nameAttrs}`)}${field('password', T.password, 'type="password" autocomplete="new-password" maxlength="200" required', S.pw)}
    ${field('repeat', S.repeat, 'type="password" autocomplete="new-password" maxlength="200" required')}${message}<div class="su-go"><button class="btn main">${S.create}</button></div>`, 'form', 'data-form="setup"');
  if (step === 2) return frame(S.prefs, S.prefsNote, `<div class="su-opts">${opt(T.language, segment('lang', langs.now, langs.all))}${opt(T.theme, segment('theme', theme.now, theme.all))}${units}${currency}${esri}</div>${message}${buttons(S.next)}`);
  if (step === 3) return frame(S.tesla, S.teslaNote, !source ? `<p class="note">${T.loading}</p>` : sourcePart(source, { T, segment, field, message, car: c?.car, inSetup: true, buttons: buttons(source.kind ? S.next : S.anyway, '', !!source.kind) }));
  return frame(S.last, S.lastNote, `${capacity}<div class="su-checks">${row(c?.price ? 'good' : 'none', S.price, `${S.priceHint}<br>${c?.price ? S.set : S.unset}`)}</div>${message}${buttons(S.end)}`);
}
