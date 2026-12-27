// All lists are shown in parts of a size that everyone chooses for themselves. On a large screen with a mouse there
// are page buttons; phones, tablets and other touch screens get the next part when the end of the list comes near.
export const MIN = 5, MAX = 50, USUAL = 20;
const large = matchMedia('(min-width: 1000px) and (min-height: 500px) and (hover: hover) and (pointer: fine)');
let size = USUAL;
export const pageSize = () => size, setPageSize = n => { size = Number.isInteger(n) && n >= MIN && n <= MAX ? n : USUAL; };
export const paged = () => large.matches, onPaged = fn => large.addEventListener('change', fn);

const clamp = (n, max) => Math.max(1, Math.min(max, n));
const scroller = e => { for (e = e.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; };
const ARROW = { first: 'M17 6l-6 6 6 6M7 6v12', prev: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6', last: 'M7 6l6 6-6 6M17 6v12' };

// What stands below a list: the page buttons, or the button that loads more by itself once it comes into sight.
export function foot(el, { page, pages, total, count, failed }, T, { turn, more }) {
  el.watch?.disconnect(); el.watch = null; el.onclick = el.onkeydown = el.onchange = null;
  const P = T.pg;
  if (!paged()) {
    el.innerHTML = count < total ? `${failed ? `<p class="note" role="alert">${T.failed}</p>` : ''}<button class="btn more">${T.more}</button>` : total > size ? `<p class="pgend">${P.all(total)}</p>` : '';
    const b = el.querySelector('button'); if (!b) return;
    const go = () => { el.watch?.disconnect(); b.disabled = true; b.textContent = T.loading; more(); };
    el.onclick = e => { if (e.target === b) go(); };
    // After a failure it waits for a tap, otherwise it would try again without end.
    if (!failed) { el.watch = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) go(); }, { root: scroller(el), rootMargin: '0px 0px 500px' }); el.watch.observe(b); }
    return;
  }
  if (pages < 2) { el.innerHTML = ''; return; }
  const to = { first: 1, prev: page - 1, next: page + 1, last: pages }, btn = k => `<button data-turn="${k}" aria-label="${P[k]}" title="${P[k]}" ${to[k] < 1 || to[k] > pages || to[k] === page ? 'disabled' : ''}><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[k]}"/></svg></button>`;
  el.innerHTML = `<div class="pager" role="navigation" aria-label="${P.label}">${btn('first')}${btn('prev')}<label><input type="text" inputmode="numeric" maxlength="6" autocomplete="off" value="${page}" aria-label="${P.jump}" title="${P.jump}"><span>/ ${pages}</span></label>${btn('next')}${btn('last')}<small>${P.of((page - 1) * size + 1, Math.min(total, page * size), total)}</small></div>`;
  const input = el.querySelector('input');
  const jump = () => { const n = /^\s*\d+\s*$/.test(input.value) ? clamp(Number(input.value), pages) : page; input.value = n; if (n !== page) turn(n, 'input'); };
  el.onclick = e => { const k = e.target.closest('[data-turn]')?.dataset.turn; if (k) turn(clamp(to[k], pages), k); };
  el.onchange = jump; input.onfocus = () => input.select();
  el.onkeydown = e => { if (e.key === 'Enter' && e.target === input) { e.preventDefault(); jump(); } else if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); const n = clamp(page + (e.key === 'PageDown' ? 1 : -1), pages); if (n !== page) turn(n, e.key === 'PageDown' ? 'next' : 'prev'); } };
}
// The control used last keeps the keyboard's focus, and the new page begins at its top.
export function settle(rows, el, by) {
  const b = el.querySelector(by === 'input' ? 'input' : `[data-turn="${by}"]`); (b && !b.disabled ? b : el.querySelector('input'))?.focus({ preventScroll: true });
  const box = scroller(rows); if (box) { const d = rows.getBoundingClientRect().top - box.getBoundingClientRect().top; if (d < 0) box.scrollTop += d; }
}
// Adds rows at the end. A day that goes on from the part before gets no second heading.
export function join(rows, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  const day = t.content.firstElementChild, last = [...rows.children].findLast(e => e.classList.contains('day'));
  if (last && day?.classList.contains('day') && day.textContent === last.textContent) { rows.lastElementChild.append(...day.nextElementSibling.children); day.nextElementSibling.remove(); day.remove(); }
  rows.append(t.content);
}

// Lists whose lines are all here already. `key` says what the list shows: with another one it starts again.
const states = new Map();
export const forgetPages = () => states.clear();
export function local({ kind, key = '', box, total, html, T, after = () => {} }) {
  let s = states.get(kind); if (s?.key !== key) states.set(kind, s = { key, page: 1, count: size });
  const rows = box.querySelector('.pgrows'), el = box.querySelector('.pgfoot');
  function end() {
    foot(el, { page: s.page, pages: Math.ceil(total / size), total, count: s.count }, T, {
      turn(n, by) { s.page = n; draw(); settle(rows, el, by); },
      more() { const a = s.count; s.count = Math.min(total, a + size); join(rows, html(a, s.count)); end(); },
    });
    after();
  }
  function draw() {
    s.page = clamp(s.page, Math.max(1, Math.ceil(total / size))); s.count = Math.min(total, Math.max(size, s.count));
    rows.innerHTML = paged() ? html((s.page - 1) * size, Math.min(total, s.page * size)) : html(0, s.count); end();
  }
  // Makes sure that line number i can be seen.
  function reveal(i) { const n = Math.floor(i / size) + 1; if (paged()) { if (n !== s.page) { s.page = n; draw(); } } else if (i >= s.count) { s.count = n * size; draw(); } }
  draw(); return { draw, reveal };
}
