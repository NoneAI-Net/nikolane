// The one calendar used wherever a date is chosen: a single day, or a range of days.
// A sheet from the bottom on phones, a panel under its button elsewhere. Days are 'YYYY-MM-DD'.
const MIN = '2010-01-01', sheet = matchMedia('(max-width: 599px), (max-height: 499px)'), twoMonths = matchMedia('(min-width: 760px) and (min-height: 500px)');
const pad = n => String(n).padStart(2, '0');
const monthOf = d => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1; // months counted from year 0
const dayOf = (m, d) => `${Math.floor(m / 12)}-${pad(m % 12 + 1)}-${pad(d)}`;
const lengthOf = m => new Date(Date.UTC(Math.floor(m / 12), m % 12 + 1, 0)).getUTCDate();
const utc = d => new Date(d + 'T12:00:00Z');
const add = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const daysIn = (a, b) => Math.round((utc(b) - utc(a)) / 864e5) + 1;

let open = null;
export const closeDates = () => open?.();

/* anchor: finds the button (the page may be redrawn meanwhile); range: two days or one; from, to: shown at first;
   max: the last day allowed; T: texts; spanText: writes a range; done(from, to): called with the choice */
export function pickDates({ anchor, range, from, to, max, T, spanText, done, preset }) {
  closeDates();
  const box = document.createElement('dialog'), text = (d, o) => utc(d).toLocaleDateString(T.locale, { timeZone: 'UTC', ...o });
  const last = monthOf(max), first = monthOf(MIN), count = () => range && twoMonths.matches ? 2 : 1;
  let a = from, b = to, half = false, over = null; // half: the start is chosen, the end is not
  let at = to, view, months = null; // the day the arrow keys are on, the last month shown, the month list {year, pane}
  const setView = m => { view = clamp(m, first + count() - 1, last); };
  setView(monthOf(to));
  box.className = 'cal'; box.setAttribute('aria-label', range ? T.pickRange : T.pickDay);

  const arrow = (step, label, off) => `<button class="cal-arrow" data-move="${step}" aria-label="${label}" ${off ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${step < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg></button>`;
  const weekdays = Array.from({ length: 7 }, (_, i) => `<span>${text(`2024-01-0${i + 1}`, { weekday: T.locale === 'zh-CN' ? 'narrow' : 'short' }).replace('.', '')}</span>`).join('');
  function month(m, pane) {
    const lead = (utc(dayOf(m, 1)).getUTCDay() + 6) % 7, n = lengthOf(m);
    const cells = Array.from({ length: n }, (_, i) => { const d = dayOf(m, i + 1); return `<button data-day="${d}" ${i ? '' : `style="grid-column:${lead + 1}"`} aria-label="${text(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}" ${d > max ? 'disabled' : ''} ${d === max ? 'aria-current="date"' : ''}><span>${i + 1}</span></button>`; }).join('');
    return `<section><button class="cal-title" data-title="${pane}" aria-label="${text(dayOf(m, 1), { month: 'long', year: 'numeric' })}, ${T.pickMonth}">${text(dayOf(m, 1), { month: 'long', year: 'numeric' })}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button><div class="cal-week" aria-hidden="true">${weekdays}</div><div class="cal-days">${cells}</div></section>`;
  }
  function render(focus) {
    const n = count();
    if (months) {
      const y = months.year;
      box.innerHTML = `<div class="cal-body">${arrow(-1, T.prevYear, y * 12 <= first)}${arrow(1, T.nextYear, (y + 1) * 12 > last)}<section><button class="cal-title" data-title="back">${y}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5"/></svg></button><div class="cal-months">${Array.from({ length: 12 }, (_, i) => { const m = y * 12 + i; return `<button data-month="${m}" ${m > last ? 'disabled' : ''} aria-pressed="${m === view - n + 1 + months.pane}">${text(dayOf(m, 1), { month: 'short' })}</button>`; }).join('')}</div></section></div>`;
    } else {
      box.innerHTML = `<div class="cal-body">${arrow(-1, T.prevMonth, view - n + 1 <= first)}${arrow(1, T.nextMonth, view >= last)}${Array.from({ length: n }, (_, i) => month(view - n + 1 + i, i)).join('')}</div><footer><span aria-live="polite"></span>${range ? `<button class="btn cal-apply" data-apply>${T.apply}</button>` : `<button class="btn" data-now>${T.today}</button>`}</footer>`;
      if (preset) box.querySelector('footer').insertAdjacentHTML('beforebegin',
        `<div class="cal-presets">${['day', 'year', 'all'].map(k => `<button data-preset="${k}">${T[k]}</button>`).join('')}</div>`);
      paint();
    }
    box.classList.toggle('two', n === 2);
    place();
    if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
  }
  // Colours the days without rebuilding them, so focus and a finger on the screen are not lost.
  function paint() {
    const end = half ? over ?? a : b, lo = a < end ? a : end, hi = a < end ? end : a;
    const shown = [...box.querySelectorAll('[data-day]')], tab = shown.some(e => e.dataset.day === at) ? at : shown.find(e => !e.disabled)?.dataset.day;
    for (const e of shown) {
      const d = e.dataset.day;
      e.classList.toggle('in', lo !== hi && d >= lo && d <= hi); e.classList.toggle('lo', d === lo); e.classList.toggle('hi', d === hi);
      e.setAttribute('aria-pressed', half ? d === a : d >= lo && d <= hi); e.tabIndex = d === tab ? 0 : -1;
    }
    const s = box.querySelector('footer span');
    const t = !range ? text(b, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : half ? `<b>${spanText(a, a)}</b><small>${T.pickEnd}</small>` : `<b>${spanText(a, b)}</b><small>${T.nDays(daysIn(a, b))}</small>`;
    if (s.innerHTML !== t) s.innerHTML = t;
  }
  function place() {
    if (sheet.matches) { box.style.left = box.style.top = ''; return; }
    const r = anchor()?.getBoundingClientRect(); if (!r) return;
    box.style.left = `${clamp(r.left, 8, Math.max(8, innerWidth - box.offsetWidth - 8))}px`;
    box.style.top = `${clamp(r.bottom + 6, 8, Math.max(8, innerHeight - box.offsetHeight - 8))}px`;
  }
  const finish = (x, y) => { shut(); done(x, y); anchor()?.focus({ preventScroll: true }); };
  function pick(d) {
    at = d;
    if (!range) return finish(d, d);
    if (half) { [a, b] = d < a ? [d, a] : [a, d]; half = false; } else { a = b = d; half = true; }
    over = null; paint();
  }
  const move = n => {
    if (months) { months.year = clamp(months.year + n, Math.floor(first / 12), Math.floor(last / 12)); render(`[data-move="${n}"]:enabled, .cal-title`); return; }
    setView(view + n); render(); (box.querySelector(`[data-move="${n}"]:enabled`) ?? box.querySelector('.cal-title')).focus({ preventScroll: true });
  };
  const goTo = d => { at = clamp(d, MIN, max); if (half) over = at; const m = monthOf(at), n = count(); if (m > view) setView(m); else if (m <= view - n) setView(m + n - 1); render(`[data-day="${at}"]`); };

  box.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target === box) { const r = box.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { shut(); anchor()?.focus({ preventScroll: true }); } return; }
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.preset) { shut(); preset(d.preset, b); anchor()?.focus({ preventScroll: true }); }
    else if (d.day) pick(d.day);
    else if (d.move) move(+d.move);
    else if (d.title === 'back') { const { pane } = months; months = null; render(`[data-title="${pane}"]`); }
    else if (d.title) { months = { year: Math.floor((view - count() + 1 + +d.title) / 12), pane: +d.title }; render('.cal-title'); }
    else if (d.month) { const { pane } = months; months = null; setView(+d.month + count() - 1 - pane); render(`[data-title="${pane}"]`); }
    else if ('now' in d) finish(max, max);
    else if ('apply' in d) finish(a, half ? a : b);
  });
  box.addEventListener('keydown', e => {
    e.stopPropagation();
    const { day, month } = e.target.dataset ?? {}, side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], row = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (day) {
      const inMonth = n => { const m = clamp(monthOf(day) + n, first, last); return dayOf(m, Math.min(+day.slice(8), lengthOf(m))); }, wd = (utc(day).getUTCDay() + 6) % 7;
      const to = side ? add(day, side) : row ? add(day, row * 7) : { PageUp: () => inMonth(e.shiftKey ? -12 : -1), PageDown: () => inMonth(e.shiftKey ? 12 : 1), Home: () => add(day, -wd), End: () => add(day, 6 - wd) }[e.key]?.();
      if (to) { e.preventDefault(); goTo(to); }
    } else if (month && (side || row)) { e.preventDefault(); box.querySelector(`[data-month="${+month + (side ?? row * 3)}"]:enabled`)?.focus(); }
  });
  // With a mouse, the range is shown before the second click.
  box.addEventListener('pointerover', e => { const d = e.target.closest?.('[data-day]:enabled')?.dataset.day; if (half && e.pointerType === 'mouse' && d && d !== over) { over = d; paint(); } });
  let x0 = null, y0;
  box.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) { const n = dx < 0 ? 1 : -1; if (box.querySelector(`[data-move="${n}"]:enabled`)) move(n); } }, { passive: true });
  const resized = () => { setView(view); render(); };
  addEventListener('resize', resized);
  // Removed at once: the close event comes late while the page is in the background.
  function shut() { removeEventListener('resize', resized); box.remove(); if (open === shut) open = null; }
  box.addEventListener('close', () => { if (box.isConnected) { shut(); anchor()?.focus({ preventScroll: true }); } });
  document.body.append(box); open = shut;
  box.showModal(); render(`[data-day="${at}"]`);
}
