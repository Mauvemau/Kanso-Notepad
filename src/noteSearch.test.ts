import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findNoteMatches } from './noteSearch.ts';

test('search matches written text and never converts kana, romaji or kanji', () => {
  const text = '日本語 にほんご ニホンゴ nihongo 日本語';
  assert.deepEqual(findNoteMatches(text, '日本語'), [
    { start: 0, end: 3 },
    { start: 22, end: 25 },
  ]);
  assert.equal(findNoteMatches(text, 'にほんご').length, 1);
  assert.equal(findNoteMatches(text, 'nihongo').length, 1);
  assert.deepEqual(findNoteMatches(text, ''), []);
});
test('punctuation is literal and matches do not overlap', () => {
  assert.deepEqual(findNoteMatches('a.* a.*', 'a.*'), [
    { start: 0, end: 3 },
    { start: 4, end: 7 },
  ]);
  assert.deepEqual(findNoteMatches('aaaa', 'aa'), [
    { start: 0, end: 2 },
    { start: 2, end: 4 },
  ]);
});
test('case matching preserves original offsets, including unicode and line breaks', () => {
  assert.equal(findNoteMatches('Note note NOTE', 'note').length, 3);
  assert.deepEqual(findNoteMatches('Note note NOTE', 'note', true), [{ start: 5, end: 9 }]);
  assert.deepEqual(findNoteMatches('😀İ\n日本語', '日本語'), [{ start: 4, end: 7 }]);
});
