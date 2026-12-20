import assert from 'node:assert/strict';
import test from 'node:test';
import { sortVocabulary, readSortOrder } from './vocabularySort.ts';
import type { Vocabulary } from './models.ts';
const entry = (
  id: string,
  reading: string,
  createdAt: number,
  updatedAt = createdAt,
): Vocabulary => ({
  id,
  written: id,
  readings: [reading],
  meanings: [],
  kind: 'word',
  grammar: '',
  conjugations: [],
  sources: [],
  notes: '',
  createdAt,
  updatedAt,
});
test('date sorting is stable and never mutates the library', () => {
  const items = [entry('a', 'あ', 1, 8), entry('b', 'い', 3, 4), entry('c', 'う', 3, 6)];
  const ids = (order: Parameters<typeof sortVocabulary>[1]) =>
    sortVocabulary(items, order).map((x) => x.id);
  assert.deepEqual(ids('newest'), ['b', 'c', 'a']);
  assert.deepEqual(ids('oldest'), ['a', 'b', 'c']);
  assert.deepEqual(ids('updated'), ['a', 'c', 'b']);
  assert.deepEqual(
    items.map((x) => x.id),
    ['a', 'b', 'c'],
  );
});
test('reading sorting uses normalized first reading, not spelling or later readings', () => {
  const last = entry('a', 'う', 0);
  last.readings.push('あ');
  const items = [last, entry('b', '－イ．', 0), entry('c', 'あ', 0)];
  assert.deepEqual(
    sortVocabulary(items, 'reading').map((x) => x.id),
    ['c', 'b', 'a'],
  );
  const same = [entry('same', 'ヒ', 0), entry('same', 'ひ', 0)];
  assert.equal(sortVocabulary(same, 'reading')[0], same[0]);
});
test('saved sort preference is validated and storage failures fall back safely', () => {
  assert.equal(readSortOrder({ getItem: () => 'reading' }), 'reading');
  assert.equal(readSortOrder({ getItem: () => 'invalid' }), 'newest');
  assert.equal(
    readSortOrder({
      getItem: () => {
        throw Error();
      },
    }),
    'newest',
  );
});
