import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeDictionaryFile,
  encodeDictionaryFile,
  DictionaryFileError,
} from './dictionaryFile.ts';
import type { DictionaryData } from './models.ts';
const sample: DictionaryData = {
  sources: ['Genki', 'ゲーム'],
  entries: [
    {
      id: 'word-1',
      written: '食べる',
      meanings: ['Eat', 'Comer'],
      readings: ['たべる'],
      kind: 'verb',
      grammar: 'ichidan',
      sources: ['Genki', 'ゲーム'],
      notes: '日本語\nPersonal note <not HTML>',
      createdAt: 123,
      updatedAt: 456,
      conjugations: [
        {
          id: 'form-1',
          label: 'Polite non-past',
          written: '食べます',
          reading: 'たべます',
          category: 'politeNonPast',
        },
        { id: 'form-2', label: 'Legacy variant', written: '食べない', reading: 'たべない' },
      ],
    },
  ],
};
const wrap = (dictionary: unknown, version: unknown = 1) =>
  JSON.stringify({ format: 'kwdi', version, dictionary });
test('KWDI preserves all user fields, Japanese text, source associations and legacy forms', () => {
  const file = encodeDictionaryFile(sample);
  assert.equal(JSON.parse(file).version, 2);
  assert.deepEqual(decodeDictionaryFile(file), sample);
  assert.deepEqual(decodeDictionaryFile('\uFEFF' + file), sample);
});
test('empty dictionaries and sources without words are valid backups', () => {
  for (const data of [
    { entries: [], sources: [] },
    { entries: [], sources: ['Unused source'] },
  ])
    assert.deepEqual(decodeDictionaryFile(encodeDictionaryFile(data)), data);
});
test('invalid formats and unsupported versions are rejected before data can be imported', () => {
  for (const file of [
    '',
    '{',
    'null',
    '[]',
    JSON.stringify(sample),
    JSON.stringify({ format: 'other', version: 1, dictionary: sample }),
  ])
    assert.throws(() => decodeDictionaryFile(file), DictionaryFileError);
  assert.throws(
    () => decodeDictionaryFile(wrap(sample, 3)),
    (error: unknown) => error instanceof DictionaryFileError && error.reason === 'version',
  );
});
test('malformed entries, duplicate identifiers and dangling sources reject the whole file', () => {
  for (const change of [
    { meanings: [] },
    { readings: ['たべる', 'たべる'] },
    { kind: ['verb'] },
    { kind: 'bogus' },
    { grammar: 'bogus' },
    { createdAt: -1 },
    { updatedAt: null },
    { written: ' ' },
    { notes: 5 },
    { sources: ['Missing'] },
    { conjugations: [{ ...sample.entries[0].conjugations[0], written: 5 }] },
  ])
    assert.throws(
      () =>
        decodeDictionaryFile(wrap({ ...sample, entries: [{ ...sample.entries[0], ...change }] })),
      DictionaryFileError,
    );
  assert.throws(
    () =>
      decodeDictionaryFile(wrap({ ...sample, entries: [...sample.entries, ...sample.entries] })),
    DictionaryFileError,
  );
  assert.throws(
    () => decodeDictionaryFile(wrap({ ...sample, sources: ['Genki', 'Genki'] })),
    DictionaryFileError,
  );
});
