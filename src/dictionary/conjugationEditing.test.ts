import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyConjugationDraft,
  emptyConjugationDraft,
  ConjugationDraftError,
} from './conjugationDraft.ts';
import { buildConjugationTable } from './conjugationTableModel.ts';
import { encodeDictionaryFile, decodeDictionaryFile } from './dictionaryFile.ts';
import type { Conjugation, DictionaryData } from './models.ts';
const form = (id: string, category: string, written: string, reading: string): Conjugation => ({
  id,
  category,
  label: category,
  written,
  reading,
});

test('plain/polite table pairs tense and polarity and preserves multiple alternatives', () => {
  const forms = [
    form('a', 'politeNegative', '甘くないです', 'あまくないです'),
    form('b', 'politeNegative', '甘くありません', 'あまくありません'),
    form('c', 'plainPast', '甘かった', 'あまかった'),
  ];
  const table = buildConjugationTable('甘い', ['あまい'], forms, 'adjective', 'iAdj');
  assert.equal(table.base.length, 0);
  assert.deepEqual(
    table.rows[0].plainValues.map((v) => v.reading),
    ['あまい'],
  );
  assert.deepEqual(
    table.rows[1].politeValues.map((v) => v.reading),
    ['あまくないです', 'あまくありません'],
  );
  assert.deepEqual(
    table.rows[2].plainValues.map((v) => v.written),
    ['甘かった'],
  );
  assert.equal(table.rows[3].politeValues.length, 0);
});
test('na-adjective bases are not silently displayed as copula forms, and verbs use their dictionary form', () => {
  const table = buildConjugationTable(
    '静か',
    ['しずか'],
    [form('a', 'plainNonPast', '静かだ', 'しずかだ')],
    'adjective',
    'naAdj',
  );
  assert.equal(table.base[0].reading, 'しずか');
  assert.equal(table.rows[0].plainValues[0].written, '静かだ');
  assert.equal(
    buildConjugationTable('食べる', ['たべる'], [], 'verb', 'ichidan').rows[0].plainValues[0]
      .written,
    '食べる',
  );
});
test('additional and legacy/custom forms remain visible without being assigned a guessed category', () => {
  const legacy = { id: 'old', label: 'My variant', written: '甘かろう', reading: 'あまかろう' };
  const table = buildConjugationTable(
    '甘い',
    ['あまい'],
    [legacy, form('te', 'teForm', '甘くて', 'あまくて')],
    'adjective',
    'iAdj',
  );
  assert.deepEqual(
    table.additional.map((value) => value.id),
    ['old', 'te'],
  );
});
test('one composer adds base readings and conjugations, edits in place, and commits pending values on save', () => {
  const base = applyConjugationDraft(
    [],
    [],
    { ...emptyConjugationDraft(), reading: 'たべる' },
    () => 'unused',
  );
  const add = applyConjugationDraft(
    base.readings,
    base.forms,
    {
      ...emptyConjugationDraft(),
      category: 'politeNonPast',
      reading: 'たべます',
      written: '食べます',
    },
    () => 'new',
  );
  const edited = applyConjugationDraft(
    add.readings,
    add.forms,
    {
      ...emptyConjugationDraft(),
      category: 'politeNonPast',
      reading: 'たべますよ',
      written: '食べますよ',
      target: { type: 'form', id: 'new' },
    },
    () => 'must-not-change',
  );
  assert.deepEqual(edited.readings, ['たべる']);
  assert.equal(edited.forms.length, 1);
  assert.equal(edited.forms[0].id, 'new');
  assert.equal(edited.forms[0].written, '食べますよ');
  const data: DictionaryData = {
    sources: ['Genki'],
    entries: [
      {
        id: 'v',
        written: '食べる',
        kind: 'verb',
        grammar: 'ichidan',
        meanings: ['Eat'],
        readings: edited.readings,
        conjugations: edited.forms,
        sources: ['Genki'],
        notes: 'Keep my notes',
        createdAt: 1,
        updatedAt: 2,
      },
    ],
  };
  assert.deepEqual(decodeDictionaryFile(encodeDictionaryFile(data)), data);
});
test('blank drafts preserve existing data, while duplicate readings and incomplete custom forms are rejected', () => {
  const forms = [form('id', 'politePast', '食べました', 'たべました')];
  assert.deepEqual(
    applyConjugationDraft(['たべる'], forms, emptyConjugationDraft(), () => 'x'),
    { readings: ['たべる'], forms },
  );
  assert.throws(
    () =>
      applyConjugationDraft(
        ['たべる'],
        forms,
        { ...emptyConjugationDraft(), reading: 'タベル' },
        () => 'x',
      ),
    ConjugationDraftError,
  );
  assert.throws(
    () =>
      applyConjugationDraft(
        ['たべる'],
        forms,
        { ...emptyConjugationDraft(), category: 'customForm', reading: 'たべろ' },
        () => 'x',
      ),
    ConjugationDraftError,
  );
  assert.deepEqual(forms, [form('id', 'politePast', '食べました', 'たべました')]);
});
