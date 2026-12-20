import assert from 'node:assert/strict';
import test from 'node:test';
import { cachedReadingParts } from './readingCache.ts';
import { classifyReading } from './readingClassification.ts';
import { vocabularyReadingTypes, matchesVocabularyText } from './vocabularyMatching.ts';
import type { Vocabulary, KanjiEntry } from './models.ts';
const day: KanjiEntry = {
  character: '日',
  on: ['ニチ'],
  kun: ['ひ'],
  names: [],
  meanings: ['Day'],
  frequency: 1,
};
const entry: Vocabulary = {
  id: 'day',
  written: '日',
  readings: ['ひ'],
  meanings: ['Day'],
  kind: 'word',
  grammar: '',
  conjugations: [],
  sources: [],
  notes: '',
  createdAt: 0,
  updatedAt: 0,
};
test('cached parts match the original algorithm and invalidate when reference content is replaced', () => {
  const kanji = new Map([['日', day]]),
    wholeWords = {};
  const first = cachedReadingParts('日', 'ひ', kanji, wholeWords);
  assert.deepEqual(first, classifyReading('日', 'ひ', kanji, wholeWords));
  assert.equal(cachedReadingParts('日', 'ひ', kanji, wholeWords), first);
  assert.deepEqual(cachedReadingParts('日', 'ひ', new Map(), wholeWords), [
    { text: 'ひ', kind: 'unknown' },
  ]);
  assert.deepEqual(cachedReadingParts('日', 'ひ', kanji, { 日: ['ひ'] }), [
    { text: 'ひ', kind: 'whole' },
  ]);
});
test('entry caches retain unchanged classifications and refresh after entry edits', () => {
  const reference = { kanji: new Map([['日', day]]), wholeWords: {} };
  const types = vocabularyReadingTypes(entry, reference);
  assert.equal(vocabularyReadingTypes(entry, reference), types);
  assert.ok(types.has('kun'));
  assert.ok(vocabularyReadingTypes({ ...entry, readings: ['にち'] }, reference).has('on'));
  assert.ok(matchesVocabularyText(entry, 'day'));
  assert.equal(matchesVocabularyText({ ...entry, meanings: ['Sun'] }, 'day'), false);
});
