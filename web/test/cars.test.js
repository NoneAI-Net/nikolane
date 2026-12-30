import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carPicture, glassCar, topPicture, MODELS, PAINTS } from '../src/cars.js';

for (const [view, picture] of [['Side', carPicture], ['Top', topPicture]]) {
  test(`${view} views use independent gradients and retain the native tint masks`, () => {
    const seen = new Set();
    for (const model of MODELS) {
      for (const colour of [PAINTS.blue, '#fe6724']) {
        const svg = picture(model, colour);
        assert.ok(svg.includes('--paint:' + colour));
        assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
        // The native asset exporter separates the paintable layers at these paths.
        if (picture === topPicture) {
          assert.equal(svg.match(/<path class="car" d="[^"]+"\/>/g).length, 3);
          assert.equal(svg.match(/<path class="wheel" d="[^"]+"\/>/g).length, 4);
        } else {
          assert.equal(svg.match(/class="paint"/g).length, model === 'c' ? 1 : 2);
        }
        const gradients = new Set();
        for (const [, id] of svg.matchAll(/Gradient id="([^"]+)"/g)) {
          assert.ok(!seen.has(id), 'duplicate gradient ' + id);
          seen.add(id);
          gradients.add(id);
        }
        for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(gradients.has(id), 'missing gradient ' + id);
      }
    }
  });
}

test('the battery of the glass car lies between the wheels, and the charge port above the rear one', () => {
  for (const model of MODELS) {
    const { html, outline, pack, port } = glassCar(model);
    assert.ok(html.includes(outline), model);
    assert.deepEqual(outline.match(/fill="[^"]+"/g), ['fill="none"'], model);
    assert.equal(outline.match(/<circle /g).length, 6, model);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
    assert.ok(pack.w > 120 && pack.x > 120 && pack.x + pack.w < 460 && pack.y + pack.h < 182, model);
    assert.ok(port[0] < pack.x && port[1] < pack.y && port[1] > 40, model);
  }
});
