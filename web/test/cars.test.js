import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carPicture, topPicture, MODELS, PAINTS } from '../src/cars.js';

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
