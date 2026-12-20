import assert from 'node:assert/strict';
import test from 'node:test';
import { vocabularyRows, rowOffsets, rowAt, visibleRows } from './virtualVocabulary.ts';
import type { Vocabulary } from './models.ts';
const entry = (id: string, category = ''): Vocabulary => ({
  id,
  written: id,
  readings: ['ひ'],
  meanings: ['Day'],
  sources: [],
  conjugations: [],
  kind: 'word',
  grammar: '',
  notes: '',
  createdAt: 0,
  updatedAt: 0,
  category,
});
test('category headings start new grid rows, retain all entries, and include the unassigned group', () => {
  const entries = [entry('a', 'A'), entry('b', 'A'), entry('c', 'B'), entry('d')];
  const rows = vocabularyRows(entries, 3, true);
  assert.deepEqual(
    rows.filter((row) => row.kind === 'category').map((row) => [row.category, row.count]),
    [
      ['A', 2],
      ['B', 1],
      ['', 1],
    ],
  );
  assert.deepEqual(
    rows.filter((row) => row.kind === 'cards').flatMap((row) => row.entries),
    entries,
  );
  assert.equal(vocabularyRows(entries, 3, false).length, 2);
});
test('virtual ranges stay bounded for 23000 entries and include the last row', () => {
  const rows = vocabularyRows(
    Array.from({ length: 23000 }, (_, i) => entry(String(i))),
    4,
    false,
  );
  const offsets = rowOffsets(rows, new Map());
  for (const top of [0, 50000, offsets.at(-1)! - 700]) {
    const range = visibleRows(offsets, top, 700);
    assert.ok(range.end - range.start <= 12);
    assert.ok(range.start <= rowAt(offsets, top));
  }
  assert.equal(visibleRows(offsets, offsets.at(-1)! - 700, 700).end, rows.length);
  assert.deepEqual(visibleRows([0], 0, 700), { start: 0, end: 0 });
});
test('measured heights replace estimates without losing row order or boundary accuracy', () => {
  const rows = vocabularyRows([entry('a'), entry('b'), entry('c')], 1, false);
  const offsets = rowOffsets(
    rows,
    new Map([
      ['cards:a', 300],
      ['cards:b', 100],
    ]),
  );
  assert.deepEqual(offsets, [0, 314, 428, 626]);
  assert.equal(rowAt(offsets, 313), 0);
  assert.equal(rowAt(offsets, 314), 1);
  assert.equal(rowAt(offsets, 9999), 2);
});
