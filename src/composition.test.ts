import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KanaComposition } from './composition.ts';

test('submission excludes existing kana and leaves the next Space free to insert', () => {
  const session = new KanaComposition();
  assert.equal(session.range('まるい', 3)?.reading, 'まるい');
  session.commit('まるい', 3);
  assert.equal(session.range('まるい', 3), null);
  assert.deepEqual(session.range('まるいかお', 5), { start: 3, end: 5, reading: 'かお' });
  assert.equal(session.range('まるい ', 4), null);
  assert.equal(session.range('まるい  ', 5), null);
});

test('explicit navigation reopens kana before the caret', () => {
  const session = new KanaComposition();
  session.commit('にほんご', 4);
  session.navigate();
  assert.equal(session.range('にほんご', 3)?.reading, 'にほん');
});

test('analysis stays on the current line and ignores whitespace and selections', () => {
  const session = new KanaComposition();
  assert.deepEqual(session.range('まるい\nかお', 6), { start: 4, end: 6, reading: 'かお' });
  assert.equal(session.range('まるい\n', 4), null);
  assert.equal(session.range('  ', 2), null);
  assert.equal(session.range('かお', 0, 2), null);
});

test('pending romaji is visible and a single kana can be submitted', () => {
  const session = new KanaComposition();
  assert.equal(session.range('かn', 2)?.reading, 'かn');
  assert.equal(session.range('か', 1)?.reading, 'か');
});

test('editing the saved prefix invalidates its boundary', () => {
  const session = new KanaComposition();
  session.commit('まるい', 3);
  assert.equal(session.range('かるいかお', 5)?.reading, 'かるいかお');
});
