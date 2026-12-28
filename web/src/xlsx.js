// Writes Excel files (Office Open XML): a ZIP archive with a few XML files, just what a table needs.
// A sheet is { name, columns: [{ title, type, width }], rows, filter }. A cell is a value of its column's type,
// or [value, type] where it has one of its own. Missing values become empty cells.

// Every type with its number format; the index is the style of the cell. 'text' is never read as a formula.
const FORMATS = { text: 'General', int: '#,##0', n1: '#,##0.0', n2: '#,##0.00', price: '#,##0.00##', pct: '0%', pct1: '0.0%', geo: '0.000000', day: 'yyyy-mm-dd', time: 'yyyy-mm-dd hh:mm' };
const TYPES = Object.keys(FORMATS), HEAD = TYPES.length;
const WIDTH = { text: 14, day: 12, time: 17, geo: 12 };

// Characters that XML does not allow would make the whole file unreadable.
const esc = s => String(s).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const column = i => (i >= 26 ? column(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);

// Days since 1899-12-30, the way Excel counts. A cell has no time zone, so it gets the clock of the zone `tz`.
const clocks = new Map();
export function serial(t, tz) {
  let c = clocks.get(tz);
  if (!c) clocks.set(tz, c = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'medium' }));
  return Date.parse(c.format(new Date(t)).replace(' ', 'T') + 'Z') / 864e5 + 25569;
}
export const serialDay = d => Date.parse(d) / 864e5 + 25569;

function cell(at, v, type) {
  if (v === null || v === undefined || v === '' || typeof v === 'number' && !Number.isFinite(v)) return '';
  const s = TYPES.indexOf(type);
  if (type === 'text') return `<c r="${at}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  return `<c r="${at}" s="${s}"><v>${Number(v.toFixed(8))}</v></c>`;
}
const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

function sheetXml({ columns, rows, filter }, first) {
  const head = columns.map((c, i) => `<c r="${column(i)}1" s="${HEAD}" t="inlineStr"><is><t xml:space="preserve">${esc(c.title)}</t></is></c>`).join('');
  const body = rows.map((r, n) => `<row r="${n + 2}">${r.map((v, i) => Array.isArray(v) ? cell(column(i) + (n + 2), ...v) : cell(column(i) + (n + 2), v, columns[i].type)).join('')}</row>`).join('');
  return `${HEADER}<worksheet xmlns="${MAIN}"><sheetViews><sheetView ${first ? 'tabSelected="1" ' : ''}workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? Math.max(WIDTH[c.type] ?? 11, [...c.title].reduce((n, x) => n + (x > '\u2e80' ? 2 : 1), 3))}" customWidth="1"/>`).join('')}</cols>
<sheetData><row r="1">${head}</row>${body}</sheetData>${filter && rows.length ? `<autoFilter ref="A1:${column(columns.length - 1)}${rows.length + 1}"/>` : ''}</worksheet>`;
}
const styles = () => `${HEADER}<styleSheet xmlns="${MAIN}"><numFmts count="${TYPES.length - 1}">${TYPES.slice(1).map((k, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(FORMATS[k])}"/>`).join('')}</numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EDF3"/></patternFill></fill></fills>
<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${HEAD + 1}">${TYPES.map((_, i) => `<xf numFmtId="${i ? 163 + i : 0}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

// Excel refuses names that are too long, contain one of these characters or appear twice.
function sheetNames(sheets) {
  const used = new Set();
  return sheets.map(({ name }) => {
    const base = name.replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet'; let n = base;
    for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base.slice(0, 27)} ${i}`;
    used.add(n.toLowerCase()); return n;
  });
}

/* the ZIP archive */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
// Older browsers cannot compress; then the files are stored as they are.
async function deflate(b) {
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; }
}
const bytes = (...l) => { const b = new Uint8Array(l.reduce((n, [size]) => n + size, 0)), v = new DataView(b.buffer); let at = 0; for (const [size, x] of l) { if (size === 2) v.setUint16(at, x, true); else v.setUint32(at, x, true); at += size; } return b; };
async function zip(files) {
  const parts = [], index = []; let at = 0;
  for (const [name, text] of files) {
    const path = new TextEncoder().encode(name), raw = new TextEncoder().encode(text), small = await deflate(raw), data = small ?? raw;
    // Version, flags (names are UTF-8), method, time and date (1980-01-01), checksum, sizes.
    const about = [[2, 20], [2, 0x800], [2, small ? 8 : 0], [2, 0], [2, 0x21], [4, crc32(raw)], [4, data.length], [4, raw.length], [2, path.length], [2, 0]];
    const local = bytes([4, 0x04034b50], ...about);
    parts.push(local, path, data); index.push(bytes([4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), path);
    at += local.length + path.length + data.length;
  }
  const size = index.reduce((n, b) => n + b.length, 0);
  return new Blob([...parts, ...index, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export default function xlsx(sheets) {
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', names = sheetNames(sheets);
  return zip([
    ['[Content_Types].xml', `${HEADER}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HEADER}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEADER}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEADER}<Relationships xmlns="${PACKAGE}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles()],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, i === 0)]),
  ]);
}
