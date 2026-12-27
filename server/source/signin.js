// The sign-in at Tesla's own page (OAuth 2 with PKCE), without the password ever coming here. Three parts:
//   start()   makes the secret of one sign-in and the addresses of Tesla's page
//   answer()  reads the address Tesla opens afterwards; its code is worthless without the secret, which stays here
//   script()  the helper for the administrator's computer: it hands that address back to the page (helper/)
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const LASTS = 10 * 60e3, SCOPE = 'openid email offline_access', CLIENT = 'ownerapi';
// Tesla lets this client return to these addresses only. The first belongs to its phone app; the second is an empty page of
// Tesla, whose address can be copied from the browser as long as Tesla still allows it.
export const RETURNS = { app: 'tesla://auth/callback', page: 'https://auth.tesla.com/void/callback' };
const random = n => randomBytes(n).toString('base64url');

export function start(auth) {
  const verifier = random(48), state = random(24), challenge = createHash('sha256').update(verifier).digest('base64url');
  const url = back => `${auth}/oauth2/v3/authorize?` + new URLSearchParams({ client_id: CLIENT, code_challenge: challenge, code_challenge_method: 'S256', redirect_uri: back, response_type: 'code', scope: SCOPE, state }).toString().replaceAll('+', '%20');
  return { state, verifier, urls: { app: url(RETURNS.app), page: url(RETURNS.page) } };
}
// { state, code, back, issuer } or null when it is no such address. Without a code the sign-in was refused or cancelled.
export function answer(text) {
  const s = typeof text === 'string' ? text.trim() : '', back = Object.values(RETURNS).find(r => s.startsWith(r + '?')); if (!back || s.length > 6000) return null;
  const q = new URLSearchParams(s.slice(back.length + 1).split('#')[0]), state = q.get('state'); return state ? { state, code: q.get('code'), back, issuer: q.get('issuer') } : null;
}

const SCRIPTS = { mac: 'mac.sh', linux: 'linux.sh', windows: 'windows.ps1' }, read = new Map();
const TEXTS = {
  en: { OPEN: 'Opening the sign-in page of Tesla in your browser.', WAIT: 'Please sign in there and allow the browser to open the helper. Leave this window open; Ctrl+C cancels.', DONE: 'Done. Nikolane goes on in the browser, and the helper has been removed.', LATE: 'The time is over and the helper has been removed. Please start again in Nikolane.' },
  de: { OPEN: 'Die Anmeldeseite von Tesla wird im Browser geöffnet.', WAIT: 'Bitte dort anmelden und dem Browser erlauben, den Helfer zu öffnen. Dieses Fenster offen lassen; Strg+C bricht ab.', DONE: 'Fertig. Im Browser geht es mit Nikolane weiter, der Helfer wurde entfernt.', LATE: 'Die Zeit ist abgelaufen, der Helfer wurde entfernt. Bitte in Nikolane neu beginnen.' },
  zh: { OPEN: '正在浏览器中打开特斯拉登录页。', WAIT: '请在那里登录，并允许浏览器打开助手。请不要关闭此窗口；按 Ctrl+C 可取消。', DONE: '完成。请回到浏览器中的 Nikolane 继续，助手已删除。', LATE: '已超时，助手已删除。请在 Nikolane 中重新开始。' },
};
// The values stand between single quotes in the scripts, so nothing that could end the quotes gets in.
const PLAIN = /^[\w.~:/?&=%+[\]-]+$/;
export function script(system, { tesla, nikolane, lang, seconds }) {
  if (!Object.hasOwn(SCRIPTS, system) || !PLAIN.test(tesla) || !PLAIN.test(nikolane)) return null;
  if (!read.has(system)) read.set(system, readFileSync(join(import.meta.dirname, 'helper', SCRIPTS[system]), 'utf8'));
  const values = { TESLA: tesla, NIKOLANE: nikolane, SECONDS: String(Math.max(1, Math.ceil(seconds))), ...(Object.hasOwn(TEXTS, lang) ? TEXTS[lang] : TEXTS.en) };
  return read.get(system).replace(/@([A-Z]+)@/g, (all, k) => values[k] ?? all);
}
