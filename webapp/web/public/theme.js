// Runs before the page is painted, so a chosen theme never flashes in the wrong colours.
(() => {
  const metas = [...document.querySelectorAll('meta[name=theme-color]')], system = metas.map(m => m.content), page = { light: system[0], dark: system[1] };
  const read = () => { try { const v = localStorage.getItem('theme'); return v === 'light' || v === 'dark' ? v : 'auto'; } catch { return 'auto'; } };
  const apply = v => {
    if (v === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
    metas.forEach((m, i) => { m.content = page[v] ?? system[i]; });
  };
  let now = read(); apply(now);
  window.theme = { get: () => now, set(v) { now = v; apply(v); try { localStorage.setItem('theme', v); } catch { /* private mode */ } } };
})();
