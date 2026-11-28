import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KanaInputEngine, KANA_SYMBOLS, isKanaInputKey } from './inputEngine.ts';

test('Japanese punctuation is supported with either kana script and shifted keys', () => {
  for (const katakana of [false, true]) {
    const engine = new KanaInputEngine();
    for (const [key, value] of Object.entries(KANA_SYMBOLS)) {
      assert.equal(isKanaInputKey(key), true);
      assert.deepEqual(engine.type(key, 0, 0, katakana), { start: 0, end: 0, text: value });
    }
  }
  assert.equal(isKanaInputKey('['), true);
  assert.equal(isKanaInputKey('~'), true);
  assert.equal(isKanaInputKey('ArrowLeft'), false);
});

test('punctuation finishes pending romaji without swallowing later input', () => {
  const engine = new KanaInputEngine();
  engine.type('n', 0, 0, false);
  assert.deepEqual(engine.type('[', 1, 1, false), { start: 0, end: 1, text: 'ん「' });
  assert.deepEqual(engine.type('a', 2, 2, false), { start: 2, end: 2, text: 'あ' });
  engine.type('k', 3, 3, false);
  assert.deepEqual(engine.type('~', 4, 4, true), { start: 3, end: 4, text: 'k〜' });
  assert.deepEqual(engine.type('a', 5, 5, true), { start: 5, end: 5, text: 'ア' });
});

test('Shift for punctuation does not change the script of a pending n', () => {
  const engine = new KanaInputEngine();
  engine.type('n', 0, 0, false);
  assert.equal(engine.type('~', 1, 1, true).text, 'ん〜');
  engine.type('N', 2, 2, true);
  assert.equal(engine.type('/', 3, 3, false).text, 'ン・');
});
