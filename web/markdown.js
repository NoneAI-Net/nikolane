// Turns the guides (docs/features*.md and docs/server*.md) into the parts of the page /help while the pages are built.
// It knows the Markdown used there and no more; test/pages.test.js checks that nothing is left over.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The guides belong to the project as a whole and are read where they are, so that there is one text for GitHub and the app.
const DOCS = join(import.meta.dirname, '..', 'docs'), GUIDES = ['features', 'server'], ENDS = { en: '.md', de: '.de.md', zh: '.zh.md' };
const file = (name, lang) => { if (!GUIDES.includes(name) || !Object.hasOwn(ENDS, lang)) throw new Error(`no guide: ${name} ${lang}`); return join(DOCS, name + ENDS[lang]); };
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// The names GitHub gives to headings, so that links within the guide work in both places.
export const slug = s => s.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');

// Width and height of a JPEG, so that the page keeps room for pictures that are not loaded yet and links lead to the right spot.
function size(file) {
  const b = readFileSync(file); let i = 2;
  while (!(b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3)) { if (b[i] !== 0xff) throw new Error(`not a JPEG: ${file}`); i += 2 + b.readUInt16BE(i + 2); }
  return `width="${b.readUInt16BE(i + 7)}" height="${b.readUInt16BE(i + 5)}"`;
}
function inline(s) {
  const kept = [], keep = h => `\0${kept.push(h) - 1}\0`;
  const h = esc(s.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`))
    .replace(/<img src="([^"]+)"[^>]*alt="([^"]*)">/g, (_, src, alt) => keep(picture(src, alt, 'phone')))
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => keep(picture(src, alt)))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, to) => link(text, to, keep))
    .replace(/(?<![\w"(])http:\/\/localhost:\d+/g, x => keep(`<code>${x}</code>`)))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  const back = x => x.replace(/\0(\d+)\0/g, (_, n) => back(kept[n])); return back(h);
}
// The guides lead to each other. Other files of the project are not part of the installed app: their names stay, without a link.
const other = to => { const m = /^(features|server)(?:\.de|\.zh)?\.md(#.+)?$/.exec(to); return m && `/help${m[1] === 'server' ? '?guide=server' : ''}${m[2] ?? ''}`; };
const link = (text, to, keep) => to.startsWith('#') || other(to) ? `${keep(`<a href="${esc(other(to) ?? to)}">`)}${text}${keep('</a>')}` : /^https:/.test(to) ? `${keep(`<a href="${esc(to)}" target="_blank" rel="noopener noreferrer">`)}${text}${keep('</a>')}` : text;
const picture = (src, alt, cls = '') => `<a class="shot${cls && ' ' + cls}" href="{{${src}}}" target="_blank"><img src="{{${src}}}" alt="${esc(alt)}" ${size(join(DOCS, src))} loading="lazy"></a>`;

const ITEM = /^(\d+\.|-) +/;
function list(lines) { // an item goes on in the lines that are indented
  const items = []; for (const l of lines) if (ITEM.test(l)) items.push([l.replace(ITEM, '')]); else items.at(-1).push(l.trim());
  const tag = /^\d/.test(lines[0]) ? 'ol' : 'ul'; return `<${tag}>${items.map(l => `<li>${inline(l.filter(Boolean).join(' '))}</li>`).join('')}</${tag}>`;
}
const cells = (l, tag) => `<tr>${l.replace(/^\||\|$/g, '').split('|').map(c => `<${tag}>${inline(c.trim())}</${tag}>`).join('')}</tr>`;

// { title, html, contents: [{ id, text }] }; pictures stand in the HTML as {{images/...}}
export function guide(text) {
  const lines = text.split('\n'), contents = []; let title = '', html = '', open = false;
  for (let i = 0; i < lines.length;) {
    const l = lines[i], from = i, while_ = f => { while (i < lines.length && f(lines[i])) i++; return lines.slice(from, i); }; let m;
    if (!l.trim()) i++;
    else if ((m = /^(#{1,3}) (.+)$/.exec(l))) {
      i++; const n = m[1].length, id = slug(m[2]);
      if (n === 1) title = m[2]; else { if (n === 2) { contents.push({ id, text: m[2] }); html += `${open ? '</section>' : ''}<section>`; open = true; } html += `<h${n} id="${id}">${inline(m[2])}</h${n}>`; }
    }
    else if (l.startsWith('|')) { const [head, , ...rows] = while_(x => x.startsWith('|')); html += `<table><thead>${cells(head, 'th')}</thead><tbody>${rows.map(r => cells(r, 'td')).join('')}</tbody></table>`; }
    else if (l.startsWith('>')) html += `<blockquote>${inline(while_(x => x.startsWith('>')).map(x => x.replace(/^> ?/, '')).join(' '))}</blockquote>`;
    else if (l.startsWith('    ')) html += `<pre>${esc(while_(x => x.startsWith('    ')).map(x => x.slice(4)).join('\n'))}</pre>`;
    else if (ITEM.test(l)) { const goesOn = x => x !== undefined && (ITEM.test(x) || /^ {2,}\S/.test(x)); html += list(while_(x => goesOn(x) || !x.trim() && goesOn(lines[i + 1])).filter(x => x.trim())); }
    else {
      const p = while_(x => x.trim() && !/^(#|\||>|- |\d+\. )/.test(x)).join(' ');
      // The languages and the contents have places of their own on the page.
      if (!/^(\[English\]|\*\*English\*\*)/.test(p) && !/^\*\*[^*]+(\*\*[:：]|[:：]\*\*) *(\[[^\]]+\]\(#[^)]+\)( · )?)+$/.test(p)) html += /^(!\[[^\]]*\]\([^)]+\)|(<img [^>]+> ?)+)$/.test(p) ? `<div class="shots">${inline(p)}</div>` : `<p>${inline(p)}</p>`;
    }
  }
  return { title, html: html + (open ? '</section>' : ''), contents };
}
export const source = (name, lang) => readFileSync(file(name, lang), 'utf8');

// import guide from 'virtual:guide/features/en': the pictures become files of the build like all others.
export default function plugin() {
  const NAME = 'virtual:guide/';
  return {
    name: 'guide',
    resolveId: id => id.startsWith(NAME) ? '\0' + id : null,
    load(id) {
      if (!id.startsWith('\0' + NAME)) return null;
      const [name, lang] = id.slice(NAME.length + 1).split('/'), g = guide(source(name, lang)), pictures = [...new Set([...g.html.matchAll(/\{\{([^}]+)\}\}/g)].map(m => m[1]))];
      this.addWatchFile(file(name, lang));
      return `${pictures.map((p, i) => `import p${i} from ${JSON.stringify(join(DOCS, p))};`).join('\n')}
const at = { ${pictures.map((p, i) => `${JSON.stringify(p)}: p${i}`).join(', ')} }, g = ${JSON.stringify(g)};
export default { ...g, html: g.html.replace(/\\{\\{([^}]+)\\}\\}/g, (_, p) => at[p]) };`;
    },
  };
}
