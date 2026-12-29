// Appearance and language at the top right of the sign-in page, of /docs and of /help.
import './looks.css';

const ICON = { auto: '<circle cx="12" cy="12" r="8"/><path fill="currentColor" d="M12 4a8 8 0 0 1 0 16z"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', dark: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>' };
const TRANSLATE = '<path d="M3.500 6h10M8.500 4v2M11.500 6c-.8 3.600-3.700 6.500-7 8M5.800 9c1 2.200 3 4 5.200 5M12 20l4.200-10 4.300 10M13.500 17h5.500"/>';
const icon = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const button = T => { const now = window.theme.get(), name = `${T.theme}: ${T[now]}`; return `<button type="button" data-nextlook aria-label="${name}" title="${name}">${icon(ICON[now])}</button>`; };

// T: the texts of the language that is shown. languages: [key, name, whether the name is in that language itself].
export const looks = (T, languages, chosen) => `<div class="looks">${button(T)}<label title="${T.language}">${icon(TRANSLATE)}<select data-picklang aria-label="${T.language}">${languages.map(([k, t, own]) => `<option value="${k}" ${own ? `lang="${k}"` : ''} ${k === chosen ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>`;

// From "auto" the first press shows the other look than the system's, so that every press is seen.
export function nextLook(T) {
  const other = matchMedia('(prefers-color-scheme: dark)').matches ? ['light', 'dark'] : ['dark', 'light'], all = ['auto', ...other];
  window.theme.set(all[(all.indexOf(window.theme.get()) + 1) % 3]);
  document.querySelector('[data-nextlook]').outerHTML = button(T); document.querySelector('[data-nextlook]').focus();
}
