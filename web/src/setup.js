// The pages of the first installation: the administrator's account, then a few steps that can be left for later.
// main.js keeps the state and handles the buttons (data-setup) and the form.
import { SITE } from './site.js';
import sourcePart from './source.js';
import LOCKUP from './brand/lockup-light.svg?raw';
import './setup.css';
export const LAST = 4; // 1 is the account
const DONE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-9"/></svg>';

export default function page({ step, T, checks: c, source, opt, segment, field, nameAttrs, message, legal, langs, theme, units, shared, capacity }) {
  const S = T.su, progress = `<ol class="su-steps" aria-label="${S.title}">${S.steps.map((n, i) => `<li ${i + 1 < step ? 'class="past"' : i + 1 === step ? 'class="now" aria-current="step"' : ''}><i aria-hidden="true">${i + 1 < step ? DONE : i + 1}</i><span>${n}</span></li>`).join('')}</ol>`;
  const side = `<header class="su-side"><a class="site" href="${SITE}" target="_blank" rel="noopener noreferrer" aria-label="Nikolane">${LOCKUP}</a><p class="su-count">${S.of(step, LAST)}</p>${progress}${step === 1 ? segment('lang', langs.now, langs.all) : ''}</header>`;
  const buttons = (next, main = true) => `<div class="su-foot">${step > 2 ? `<button type="button" class="btn" data-setup="back">${S.back}</button>` : ''}${step < LAST ? `<button type="button" class="su-later" data-setup="later">${S.later}</button>` : ''}<button type="button" class="btn su-on ${main ? 'main' : ''}" data-setup="${step === LAST ? 'end' : 'next'}">${next}</button></div>`;
  const frame = (title, note, body, tag = 'div', attrs = '') => `<div class="login-road" aria-hidden="true"></div><div class="setup">${side}<${tag} class="su-main" ${attrs}><h1 tabindex="-1">${title}</h1><p class="note">${note}</p><div class="su-body">${body}</div></${tag}></div>${legal()}`;

  if (step === 1) return frame(S.welcome, S.intro, `${field('code', S.code, 'autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" required placeholder="XXXX-XXXX-XXXX"', S.codeHint)}
    <div class="su-account">${field('name', T.userName, `autocomplete="username" ${nameAttrs}`)}<div class="su-pair">${field('password', T.password, 'type="password" autocomplete="new-password" maxlength="200" required', S.pw)}
    ${field('repeat', S.repeat, 'type="password" autocomplete="new-password" maxlength="200" required')}</div></div>${message}<div class="su-foot"><button class="btn main su-on">${S.create}</button></div>`, 'form', 'data-form="setup"');
  if (step === 2) return frame(S.prefs, S.prefsNote, `<div>${opt(T.language, segment('lang', langs.now, langs.all))}${opt(T.theme, segment('theme', theme.now, theme.all))}${units}</div><div class="su-all">${shared}</div>${message}${buttons(S.next)}`);
  if (step === 3) return frame(S.tesla, S.teslaNote, !source ? `<p class="note">${T.loading}</p>` : sourcePart(source, { T, segment, field, message, car: c?.car, inSetup: true, buttons: buttons(source.kind ? S.next : S.anyway, !!source.kind) }));
  return frame(S.last, S.lastNote, `${capacity}<div class="su-item"><div><b>${S.price}</b><p>${S.priceHint}</p></div><span class="su-tag ${c?.price ? 'good' : ''}">${c?.price ? S.set : S.unset}</span></div>${message}${buttons(S.end)}`);
}
