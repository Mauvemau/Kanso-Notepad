import assert from 'node:assert/strict';
import test from 'node:test';
import { dictionaryChanges } from './dictionaryChanges.ts';
import type { DictionaryData, Vocabulary } from './models.ts';
const entry = (id: string): Vocabulary => ({
  id,
  written: id,
  meanings: ['Day'],
  readings: ['ひ'],
  kind: 'word',
  grammar: '',
  conjugations: [],
  sources: [],
  notes: '',
  createdAt: 0,
  updatedAt: 0,
});
test('single-entry changes write one record and retain all unchanged entry identities', () => {
  const previous: DictionaryData = {
    entries: Array.from({ length: 23000 }, (_, i) => entry(String(i))),
    sources: [],
    categories: [],
  };
  const next = {
    ...previous,
    entries: previous.entries.map((item, index) =>
      index === 100 ? { ...item, notes: 'edited' } : item,
    ),
  };
  const change = dictionaryChanges(previous, next);
  assert.equal(change.put.length, 1);
  assert.deepEqual(change.remove, []);
  assert.equal(change.orderChanged, false);
  assert.equal(change.metadataChanged, false);
  assert.equal(change.data.entries[101], previous.entries[101]);
  assert.equal(change.data.entries[100].notes, 'edited');
});
test('semantic no-ops retain the library and clones are reconciled; imports and removals remain explicit', () => {
  const previous: DictionaryData = { entries: [entry('b'), entry('a')], sources: ['Book'] };
  const clone = JSON.parse(JSON.stringify(previous));
  assert.equal(dictionaryChanges(previous, clone).data, previous);
  const reordered = dictionaryChanges(previous, {
    ...previous,
    entries: [previous.entries[1], previous.entries[0]],
  });
  assert.equal(reordered.orderChanged, true);
  assert.equal(reordered.put.length, 0);
  const changed = dictionaryChanges(previous, {
    entries: [entry('c'), previous.entries[1]],
    sources: [],
    categories: ['Study'],
  });
  assert.deepEqual(changed.remove, ['b']);
  assert.deepEqual(
    changed.put.map((item) => item.id),
    ['c'],
  );
  assert.equal(changed.metadataChanged, true);
});
