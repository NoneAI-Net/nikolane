import { test } from 'node:test';
import assert from 'node:assert/strict';
import curve from '../src/curve.js';

const env = { T: { useCurve: 'Consumption', useSoon: km => km }, f: (v, d = 0) => v.toFixed(d) };
const trip = { useAll: -75, curve: { step: 1, points: [[0.5, 120], [1.5, -15], [2.5, 80], [3.5, 95]] } };

function chart(bars = false) {
  const marker = { setAttribute() {} };
  const group = { ...marker, firstElementChild: marker, lastElementChild: marker };
  const svg = { querySelector: () => group }, tag = { style: {}, offsetWidth: 120 };
  const box = { clientWidth: 430, clientHeight: 140, firstElementChild: svg, lastElementChild: tag, replaceChildren() { this.innerHTML = ''; } };
  const draw = curve(box, env, bars);
  draw(trip);
  return { box, svg, tag, draw };
}

test('Consumption charts keep separate fills and adapt ticks to available space', () => {
  const { box, draw } = chart();
  const fill = html => html.match(/linearGradient id="([^"]+)"/)[1];
  assert.notEqual(fill(box.innerHTML), fill(chart().box.innerHTML));
  assert.ok(box.innerHTML.includes('url(#' + fill(box.innerHTML) + ')'));
  assert.match(box.innerHTML, />−100<\/text>/); // the negative average is inside the scale
  assert.match(box.innerHTML, />1\.0<\/text>/);
  box.clientWidth = 250;
  draw(trip);
  assert.doesNotMatch(box.innerHTML, />1\.0<\/text>/);
  assert.match(box.innerHTML, />2\.0<\/text>/);
  box.clientWidth = 170;
  draw(trip);
  assert.doesNotMatch(box.innerHTML, />2\.0<\/text>/);
  box.clientHeight = 24;
  draw(trip);
  assert.equal(box.innerHTML, '');
  box.clientHeight = 140;
  draw(trip);
  assert.match(box.innerHTML, /class="last"/);
});

test('Keyboard inspection still works with a latest point and negative bars', () => {
  for (const bars of [true, false]) {
    const { box, svg, tag } = chart(bars);
    assert.equal(box.innerHTML.includes('class="last"'), !bars);
    assert.equal(box.innerHTML.includes('class="neg"'), bars);
    svg.onfocus();
    assert.equal(tag.textContent, '95 Wh/km · 3.5 km');
    svg.onkeydown({ key: 'ArrowLeft' });
    svg.onkeydown({ key: 'ArrowLeft' });
    assert.equal(tag.textContent, '−15 Wh/km · 1.5 km');
    svg.onblur();
    assert.equal(tag.hidden, true);
  }
});
