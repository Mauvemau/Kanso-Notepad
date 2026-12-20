import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyBatchEdit,
  commonValues,
  commonForms,
  formKey,
  BatchEditError,
  type BatchPatch,
} from './batchEditing.ts';
import {
  decodeDictionaryFile,
  encodeDictionaryFile,
  DictionaryFileError,
} from './dictionaryFile.ts';
import { emptyFilters, matchesVocabularyFilters } from './vocabularyMatching.ts';
import { sortVocabulary } from './vocabularySort.ts';
import type { Vocabulary, DictionaryData } from './models.ts';
const entry = (id: string): Vocabulary => ({
  id,
  written: id,
  meanings: ['shared', id],
  readings: ['ひ', id],
  kind: 'word',
  grammar: '',
  conjugations: [],
  sources: ['common', id],
  notes: id,
  createdAt: 1,
  updatedAt: 2,
});
const library = (): DictionaryData => ({
  entries: [entry('a'), entry('b'), entry('c')],
  sources: ['common', 'a', 'b', 'c', 'new'],
  categories: ['Study', 'Books'],
});
const patch = (): BatchPatch => ({
  lists: {
    meanings: { add: [], remove: [] },
    readings: { add: [], remove: [] },
    sources: { add: [], remove: [] },
  },
  forms: { add: [], remove: [] },
});
const ids = new Set(['a', 'b']);
test('batch deltas only remove shared values and preserve individual values and unselected records', () => {
  const data = library();
  const change = patch();
  change.lists.meanings = { add: ['added'], remove: ['shared'] };
  change.lists.sources = { add: ['new'], remove: ['common'] };
  change.category = 'Study';
  change.notes = { mode: 'append', text: 'practice' };
  const next = applyBatchEdit(data, ids, change, 20);
  assert.deepEqual(commonValues(data.entries.slice(0, 2), 'meanings'), ['shared']);
  assert.deepEqual(next.entries[0].meanings, ['a', 'added']);
  assert.deepEqual(next.entries[1].sources, ['b', 'new']);
  assert.equal(next.entries[0].notes, 'a\n\npractice');
  assert.equal(next.entries[1].category, 'Study');
  assert.equal(next.entries[1].updatedAt, 20);
  assert.equal(next.entries[2], data.entries[2]);
  assert.deepEqual(data, library());
});
test('batch edit refuses deleting differing or required values, stale selections, missing categories/sources, and overwriting differing notes', () => {
  for (const change of [
    { lists: { ...patch().lists, meanings: { add: [], remove: ['a'] } } },
    { category: 'missing' },
    { notes: { mode: 'replace' as const, text: 'overwrite' } },
    { lists: { ...patch().lists, sources: { add: ['missing'], remove: [] } } },
  ])
    assert.throws(
      () => applyBatchEdit(library(), ids, { ...patch(), ...change }, 3),
      BatchEditError,
    );
  const data = library();
  data.entries[0].meanings = ['shared'];
  data.entries[1].meanings = ['shared'];
  const change = patch();
  change.lists.meanings.remove = ['shared'];
  assert.throws(() => applyBatchEdit(data, ids, change, 3), BatchEditError);
  assert.throws(() => applyBatchEdit(data, new Set(['missing', 'a']), patch(), 3), BatchEditError);
  change.lists.meanings.add = ['replacement'];
  assert.deepEqual(applyBatchEdit(data, ids, change, 3).entries[0].meanings, ['replacement']);
});
test('reading equivalence deduplicates additions, newly introduced duplicate entries are rejected atomically', () => {
  const data = library();
  data.entries[0].readings = ['ヒ'];
  const change = patch();
  change.lists.readings.add = ['ひ'];
  assert.deepEqual(applyBatchEdit(data, ids, change, 3).entries[0].readings, ['ヒ']);
  data.entries[1].written = 'a';
  data.entries[1].readings = ['あ'];
  change.lists.readings.add = ['ひ'];
  assert.throws(
    () => applyBatchEdit(data, ids, change, 3),
    (e) => e instanceof BatchEditError && e.reason === 'duplicate',
  );
});
test('common conjugations match content instead of record ids; unique forms remain intact', () => {
  const data = library();
  for (const entry of data.entries) {
    entry.kind = 'verb';
    entry.grammar = 'godan';
  }
  const form = {
    id: 'one',
    label: 'Polite',
    written: 'します',
    reading: 'します',
    category: 'politeNonPast',
  };
  data.entries[0].conjugations = [form, { ...form, id: 'individual', written: 'した' }];
  data.entries[1].conjugations = [{ ...form, id: 'two' }];
  assert.equal(commonForms(data.entries.slice(0, 2)).length, 1);
  const change = patch();
  change.forms.remove = [formKey(form)];
  change.forms.add = [{ ...form, id: 'new', written: 'しません' }];
  const next = applyBatchEdit(data, ids, change, 3);
  assert.equal(next.entries[0].conjugations[0].id, 'individual');
  assert.equal(next.entries[1].conjugations[0].written, 'しません');
  assert.notEqual(next.entries[0].conjugations[1].id, next.entries[1].conjugations[0].id);
});
test('categories survive backup, old version 1 remains importable, dangling category links are rejected', () => {
  const data = library();
  data.entries[0].category = 'Study';
  assert.deepEqual(decodeDictionaryFile(encodeDictionaryFile(data)), data);
  const legacy = { entries: [entry('a')], sources: ['common', 'a'] };
  assert.deepEqual(
    decodeDictionaryFile(JSON.stringify({ format: 'kwdi', version: 1, dictionary: legacy })),
    legacy,
  );
  data.entries[0].category = 'missing';
  assert.throws(() => encodeDictionaryFile(data), DictionaryFileError);
});
test('category filtering combines with other groups and category sorting places unassigned entries last', () => {
  const data = library();
  data.entries[0].category = 'Study';
  data.entries[1].category = 'Books';
  const filter = { ...emptyFilters(), categories: ['Study', 'Books'], sources: ['a'] };
  assert.deepEqual(
    data.entries.filter((entry) => matchesVocabularyFilters(entry, filter)).map((e) => e.id),
    ['a'],
  );
  assert.deepEqual(
    sortVocabulary(data.entries, 'category').map((e) => e.id),
    ['b', 'a', 'c'],
  );
  assert.deepEqual(
    data.entries
      .filter((entry) =>
        matchesVocabularyFilters(entry, { ...emptyFilters(), withoutCategory: true }),
      )
      .map((e) => e.id),
    ['c'],
  );
});
