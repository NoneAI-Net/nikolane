// Units chosen in the settings. The app always stores and sends metric values, so numbers are
// converted only here, at the moment they are shown.
const OPTIONS = { distance: ['metric', 'imperial'], pressure: ['bar', 'psi'], temperature: ['metric', 'imperial'] };
const KM_PER_MILE = 1.609344, M_PER_FOOT = 0.3048, PSI_PER_BAR = 14.503774;
const chosen = Object.fromEntries(Object.entries(OPTIONS).map(([k, v]) => [k, v[0]]));
try { const s = JSON.parse(localStorage.getItem('units')) ?? {}; for (const k in OPTIONS) if (OPTIONS[k].includes(s[k])) chosen[k] = s[k]; } catch { /* nothing saved, or private mode */ }

// Missing values stay missing.
const convert = (v, by) => typeof v === 'number' && Number.isFinite(v) ? by(v) : v;
const miles = () => chosen.distance === 'imperial', psi = () => chosen.pressure === 'psi', fahrenheit = () => chosen.temperature === 'imperial';

export const unitKeys = Object.keys(OPTIONS);
export const getUnit = k => chosen[k];
export function setUnit(k, v) { if (!OPTIONS[k]?.includes(v)) return; chosen[k] = v; try { localStorage.setItem('units', JSON.stringify(chosen)); } catch { /* private mode */ } }

export default {
  get miles() { return miles(); },
  dist: km => miles() ? convert(km, v => v / KM_PER_MILE) : km, get distU() { return miles() ? 'mi' : 'km'; },
  speed: kmh => miles() ? convert(kmh, v => v / KM_PER_MILE) : kmh, get speedU() { return miles() ? 'mph' : 'km/h'; },
  use: whkm => miles() ? convert(whkm, v => v * KM_PER_MILE) : whkm, get useU() { return miles() ? 'Wh/mi' : 'Wh/km'; },
  height: m => miles() ? convert(m, v => v / M_PER_FOOT) : m, get heightU() { return miles() ? 'ft' : 'm'; },
  temp: c => fahrenheit() ? convert(c, v => v * 9 / 5 + 32) : c, get tempU() { return fahrenheit() ? '°F' : '°C'; }, get tempD() { return fahrenheit() ? 0 : 1; },
  press: bar => psi() ? convert(bar, v => v * PSI_PER_BAR) : bar, get pressU() { return psi() ? 'psi' : 'bar'; }, get pressD() { return psi() ? 0 : 1; },
};
