import { test } from 'node:test';
import assert from 'node:assert/strict';
import L10N from '../src/i18n.js';
import { textWidth, openingSizes } from '../src/textwidth.js';

const KEYS = ['dfl', 'dfr', 'drl', 'drr', 'wfl', 'wfr', 'wrl', 'wrr', 'frunk', 'trunk', 'port'];

test('a Chinese character is wider than a letter', () => assert.ok(textWidth('门') > textWidth('W')));

test('two lines are broken between words only', () => {
  assert.equal(openingSizes(['Beifahrerfenster']).two, textWidth('Beifahrerfenster'));
  assert.equal(openingSizes(['Charge port']).two, textWidth('Charge'));
});

test('any number of open doors keeps a readable size in every language', () => {
  for (const l of ['en', 'de', 'zh']) for (let n = 0; n <= KEYS.length; n++) {
    const s = openingSizes(KEYS.slice(0, n).map(k => L10N[l].ck.lamp[k]));
    assert.equal(s.rows, Math.max(1, n)); assert.equal(s.dense, n > 3);
    assert.ok(s.two <= s.one && s.tall > .3 && Object.values(s).every(v => typeof v === 'boolean' || Number.isFinite(v)), `${l} ${n}`);
  }
});
