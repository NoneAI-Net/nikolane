// Numbers in input fields: shown with the decimal sign of the language and without a sign for thousands.
export const decimalText = (v, locale) => Number.isFinite(v) ? v.toLocaleString(locale, { useGrouping: false, maximumFractionDigits: 6 }) : '';
// A comma and a point both count as the decimal sign, in every language. Empty is null; anything else that is no number stays as typed, for the server to refuse.
export const numberOf = v => { if (v === undefined || v.trim() === '') return null; const n = Number(v.trim().replace(',', '.')); return Number.isFinite(n) ? n : v; };
