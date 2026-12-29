// The page /help: the feature guide of docs/, or with ?guide=server the one about setting up a server, in the language of the app, with contents beside it. It needs no login and asks the server for nothing.
import './help.css';
import L10N from './i18n.js';
import { looks, nextLook } from './looks.js';
import { SITE } from './site.js';
import LOCKUP from './brand/lockup-light.svg?raw';

const GUIDES = {
  features: { en: () => import('virtual:guide/features/en'), de: () => import('virtual:guide/features/de'), zh: () => import('virtual:guide/features/zh') },
  server: { en: () => import('virtual:guide/server/en'), de: () => import('virtual:guide/server/de'), zh: () => import('virtual:guide/server/zh') },
};
const $ = s => document.querySelector(s), esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const saved = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
// ?lang=de chooses a language for this page only, so that a link to it can be passed on; otherwise it is the one of the app.
const asked = new URLSearchParams(location.search), which = asked.get('guide') === 'server' ? 'server' : 'features';
const lang = [asked.get('lang'), saved(), ...navigator.languages.map(l => l.slice(0, 2).toLowerCase()), 'en'].find(k => Object.hasOwn(GUIDES.features, k ?? ''));
const L = L10N[lang], T = L.help, wide = matchMedia('(min-width:1000px)');
document.documentElement.lang = L.locale; document.title = `${which === 'server' ? T.server : T.title} · Nikolane`;

// The address of a guide; a language chosen for this page only goes along.
const to = (guide, l = Object.hasOwn(GUIDES.features, asked.get('lang') ?? '') && lang) => { const q = new URLSearchParams({ ...(guide === 'server' && { guide }), ...(l && { lang: l }) }).toString(); return '/help' + (q && '?' + q); };
const here = () => decodeURIComponent(location.hash.slice(1));
let parts = [];

function draw(g) {
  // The bold sentence a guide begins with stands under the title; the rest of the beginning is a part like the others.
  const [, lead = '', rest = g.html] = /^<p><strong>(.*?)<\/strong>(.*)$/s.exec(g.html) ?? [], text = lead ? (rest.startsWith('</p>') ? rest.slice(4) : `<p>${rest.trimStart()}`) : rest, at = text.indexOf('<section>');
  document.body.innerHTML = `<header class="top"><a class="logo" href="${SITE}" target="_blank" rel="noopener noreferrer" aria-label="Nikolane">${LOCKUP}</a><b>${T.title}</b>
    ${looks(L, Object.keys(L10N).map(k => [k, L10N[k].name, true]), lang)}
    <a class="btn" href="/">${L.api.back}</a></header>
  <header class="cover" id="top"><div class="cover-text"><nav class="guides" aria-label="${T.title}">${[['features', T.features], ['server', T.server]].map(([k, t]) => `<a href="${to(k)}" ${k === which ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav><h1>${esc(g.title)}</h1>${lead && `<p>${lead}</p>`}</div></header>
  <div class="page"><details class="index" ${wide.matches ? 'open' : ''}><summary>${T.contents}</summary><nav aria-label="${T.contents}"><a href="#top">${T.intro}</a>${g.contents.map(c => `<a href="#${esc(c.id)}">${esc(c.text)}</a>`).join('')}</nav></details>
  <main class="${which}"><section>${text.slice(0, at)}</section>${text.slice(at)}<p class="up"><a href="#top">↑ ${T.top}</a></p></main></div>`;
  for (const a of document.querySelectorAll('main a[href^="/help"]')) a.href = to(a.search ? 'server' : 'features') + a.hash;
  parts = [...document.querySelectorAll('.cover,h2')]; mark();
  if (here()) document.getElementById(here())?.scrollIntoView();
}
// The part that is being read is marked in the contents.
let now = null;
function mark() {
  const line = $('.top').offsetHeight + 40, e = innerHeight + scrollY >= document.documentElement.scrollHeight - 2 && scrollY > 0 ? parts.at(-1) : parts.findLast(p => p.getBoundingClientRect().top <= line) ?? parts[0]; if (e === now) return; now = e;
  for (const a of document.querySelectorAll('.index a')) { const on = decodeURIComponent(a.hash.slice(1)) === e.id; if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); if (on && wide.matches) { const n = $('.index'), at = a.offsetTop - n.clientHeight / 2; n.scrollTop = at; } }
}
addEventListener('scroll', mark, { passive: true });
wide.addEventListener('change', () => { const i = $('.index'); if (i) i.open = wide.matches; });
document.addEventListener('click', e => { if (e.target.closest('[data-nextlook]')) nextLook(L); if (e.target.closest('.index a') && !wide.matches) $('.index').open = false; });
document.addEventListener('change', e => {
  // The headings are named differently in each language, but they come in the same order.
  if (e.target.matches('[data-picklang]')) { const n = parts.indexOf(now); try { sessionStorage.setItem('helpPart', n); } catch { /* private mode */ } location.href = to(which, e.target.value); }
});

try {
  const g = (await GUIDES[which][lang]()).default;
  let n = 0; try { n = +sessionStorage.getItem('helpPart'); sessionStorage.removeItem('helpPart'); } catch { /* private mode */ }
  if (n > 0 && g.contents[n - 1] && !location.hash) history.replaceState(null, '', '#' + g.contents[n - 1].id);
  draw(g);
} catch (e) { console.error(e); document.body.textContent = L.failed; }
