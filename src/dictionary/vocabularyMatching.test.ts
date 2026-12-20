import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { KanjiEntry, Vocabulary } from './models.ts';
import {
  findWrittenMatches,
  emptyFilters,
  matchesVocabularyText,
  matchesVocabularyFilters,
  vocabularyReadingTypes,
  selectWordKind,
  selectWordSubtype,
} from './vocabularyMatching.ts';
const entry = (
  written: string,
  readings: string[],
  sources: string[] = [],
  kind: Vocabulary['kind'] = 'word',
): Vocabulary => ({
  id: written,
  written,
  readings,
  meanings: ['Water / liquid'],
  sources,
  kind,
  grammar: '',
  conjugations: [],
  notes: '',
  createdAt: 0,
  updatedAt: 0,
});

test('early written-form lookup finds all readings, normalizes width, ignores empty input, and excludes the edited entry', () => {
  const entries = [
    { ...entry('日本', ['にほん']), id: 'a' },
    { ...entry('日本', ['にっぽん']), id: 'b' },
    entry('Ａ', ['えー']),
    entry('日', ['ひ']),
  ];
  assert.deepEqual(
    findWrittenMatches(entries, ' 日本 ').map((item) => item.id),
    ['a', 'b'],
  );
  assert.deepEqual(
    findWrittenMatches(entries, '日本', 'a').map((item) => item.id),
    ['b'],
  );
  assert.equal(findWrittenMatches(entries, 'A').length, 1);
  assert.deepEqual(findWrittenMatches(entries, '  '), []);
  assert.deepEqual(
    findWrittenMatches(entries, '日').map((item) => item.written),
    ['日'],
  );
});

test('parents select all subtypes, child edits create partial selections, and selecting all restores the parent', () => {
  let filters = selectWordKind(emptyFilters(), 'adjective', true);
  assert.deepEqual(filters.kinds, ['adjective']);
  filters = selectWordSubtype(filters, 'adjective', 'naAdj', false);
  assert.deepEqual(filters.kinds, []);
  assert.deepEqual(filters.subtypes.adjective, ['iAdj', 'irregular', '']);
  filters = selectWordSubtype(filters, 'adjective', 'naAdj', true);
  assert.deepEqual(filters.kinds, ['adjective']);
  assert.deepEqual(filters.subtypes.adjective, []);
  filters = selectWordKind(filters, 'adjective', false);
  assert.deepEqual(filters, emptyFilters());
});

test('subtypes match within their word family and combine as alternatives with other word types', () => {
  const na = { ...entry('静か', ['しずか'], [], 'adjective'), grammar: 'naAdj' };
  const i = { ...entry('高い', ['たかい'], [], 'adjective'), grammar: 'iAdj' };
  const irregularVerb = { ...entry('する', ['する'], [], 'verb'), grammar: 'irregular' };
  let filters = selectWordSubtype(emptyFilters(), 'adjective', 'naAdj', true);
  assert.equal(matchesVocabularyFilters(na, filters), true);
  assert.equal(matchesVocabularyFilters(i, filters), false);
  assert.equal(matchesVocabularyFilters(irregularVerb, filters), false);
  filters = selectWordSubtype(filters, 'verb', 'irregular', true);
  assert.equal(matchesVocabularyFilters(irregularVerb, filters), true);
  assert.equal(matchesVocabularyFilters(na, filters), true);
  assert.equal(matchesVocabularyFilters({ ...na, grammar: 'irregular' }, filters), false);
  filters = selectWordKind(filters, 'word', true);
  assert.equal(matchesVocabularyFilters(entry('水', ['みず']), filters), true);
});

test('unassigned and unfamiliar grammar stays reachable through the unspecified subtype', () => {
  const filters = selectWordSubtype(emptyFilters(), 'verb', '', true);
  assert.equal(matchesVocabularyFilters(entry('行く', ['いく'], [], 'verb'), filters), true);
  assert.equal(
    matchesVocabularyFilters(
      { ...entry('行く', ['いく'], [], 'verb'), grammar: 'future-category' },
      filters,
    ),
    true,
  );
  assert.equal(
    matchesVocabularyFilters({ ...entry('行く', ['いく'], [], 'verb'), grammar: 'godan' }, filters),
    false,
  );
});
const data = JSON.parse(
  readFileSync(new URL('../../public/dictionary/kanjidic.json', import.meta.url), 'utf8'),
);
const reference = {
  kanji: new Map<string, KanjiEntry>(data.entries.map((e: KanjiEntry) => [e.character, e])),
  wholeWords: JSON.parse(
    readFileSync(
      new URL('../../public/dictionary/whole-word-readings.json', import.meta.url),
      'utf8',
    ),
  ).entries,
};
test('search matches writing, readings, meaning, width and kana equivalents without guessing romaji', () => {
  const word = entry('水', ['みず', 'すい']);
  for (const q of ['水', 'みず', 'ミズ', 'ﾐｽﾞ', 'WATER', 'みず、すい'])
    assert.equal(matchesVocabularyText(word, q), true, q);
  assert.equal(matchesVocabularyText(word, 'mizu'), false);
  assert.equal(matchesVocabularyText(word, 'みず、ひ'), false);
  assert.equal(matchesVocabularyText(word, '　'), true);
});
test('filter options are OR within a group and AND between groups', () => {
  const word = entry('水', ['みず'], ['Genki']);
  const filters = {
    ...emptyFilters(),
    sources: ['Genki', 'WaniKani'],
    kinds: ['word', 'verb'] as Vocabulary['kind'][],
    readings: ['kun'] as const,
  };
  assert.equal(
    matchesVocabularyFilters(
      word,
      { ...filters, readings: [...filters.readings] },
      new Set(['kun']),
    ),
    true,
  );
  assert.equal(
    matchesVocabularyFilters(word, { ...filters, readings: ['on'] }, new Set(['kun'])),
    false,
  );
  assert.equal(matchesVocabularyFilters(word, { ...emptyFilters(), sources: ['Other'] }), false);
  assert.equal(
    matchesVocabularyFilters(entry('日', ['ひ']), { ...emptyFilters(), withoutSource: true }),
    true,
  );
  assert.equal(matchesVocabularyFilters(word, { ...emptyFilters(), withoutSource: true }), false);
  assert.equal(matchesVocabularyFilters(word, emptyFilters()), true);
});
test('reading types share classification with displayed colors, including mixed and special words', () => {
  assert.deepEqual(
    vocabularyReadingTypes(entry('手本', ['てほん']), reference),
    new Set(['kun', 'on', 'mixed']),
  );
  assert.deepEqual(vocabularyReadingTypes(entry('下手', ['へた']), reference), new Set(['whole']));
  assert.deepEqual(
    vocabularyReadingTypes(entry('日本', ['にほん']), reference),
    new Set(['unknown']),
  );
  assert.deepEqual(vocabularyReadingTypes(entry('かな', ['かな']), reference), new Set(['kana']));
  assert.deepEqual(
    vocabularyReadingTypes(entry('水', ['みず', 'すい']), reference),
    new Set(['kun', 'on']),
  );
});
