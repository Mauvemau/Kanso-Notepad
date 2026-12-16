import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { classifyReading } from './readingClassification.ts';
import type { KanjiEntry } from './models.ts';

const data = JSON.parse(
  readFileSync(new URL('../../public/dictionary/kanjidic.json', import.meta.url), 'utf8'),
);
const reference = new Map<string, KanjiEntry>(
  data.entries.map((entry: KanjiEntry) => [entry.character, entry]),
);
const wholeWords = JSON.parse(
  readFileSync(
    new URL('../../public/dictionary/whole-word-readings.json', import.meta.url),
    'utf8',
  ),
).entries;
const classify = (written: string, reading: string) =>
  classifyReading(written, reading, reference, wholeWords);

test('classifies single kanji without requiring a particular kana script', () => {
  assert.deepEqual(classify('水', 'みず'), [{ text: 'みず', kind: 'kun' }]);
  assert.deepEqual(classify('水', 'スイ'), [{ text: 'スイ', kind: 'on' }]);
});
test('aligns mixed compounds, okurigana, rendaku and common consonant changes', () => {
  assert.deepEqual(classify('水中', 'すいちゅう'), [{ text: 'すいちゅう', kind: 'on' }]);
  assert.deepEqual(classify('手本', 'てほん'), [
    { text: 'て', kind: 'kun' },
    { text: 'ほん', kind: 'on' },
  ]);
  assert.deepEqual(classify('重箱', 'じゅうばこ'), [
    { text: 'じゅう', kind: 'on' },
    { text: 'ばこ', kind: 'kun' },
  ]);
  assert.deepEqual(classify('学校', 'がっこう'), [{ text: 'がっこう', kind: 'on' }]);
  assert.deepEqual(classify('一杯', 'いっぱい'), [{ text: 'いっぱい', kind: 'on' }]);
  assert.deepEqual(classify('食べる', 'たべる'), [
    { text: 'た', kind: 'kun' },
    { text: 'べる', kind: 'kana' },
  ]);
  assert.deepEqual(classify('人々', 'ひとびと'), [{ text: 'ひとびと', kind: 'kun' }]);
});
test('uses attested whole-word readings and does not guess from a failed match', () => {
  assert.deepEqual(classify('下手', 'へた'), [{ text: 'へた', kind: 'whole' }]);
  assert.deepEqual(classify('今日', 'きょう'), [{ text: 'きょう', kind: 'whole' }]);
  assert.deepEqual(classify('水', 'ほげ'), [{ text: 'ほげ', kind: 'unknown' }]);
  assert.deepEqual(classify('未収録語', 'あああ'), [{ text: 'あああ', kind: 'unknown' }]);
});
test('ambiguous on/kun matches and name-only readings remain neutral', () => {
  const ambiguous = new Map<string, KanjiEntry>([
    [
      '水',
      { character: '水', on: ['スイ'], kun: ['すい'], names: ['あお'], meanings: [], frequency: 0 },
    ],
  ]);
  assert.deepEqual(classifyReading('水', 'すい', ambiguous, {}), [
    { text: 'すい', kind: 'unknown' },
  ]);
  assert.deepEqual(classifyReading('水', 'あお', ambiguous, {}), [
    { text: 'あお', kind: 'unknown' },
  ]);
});
