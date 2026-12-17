import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { recognizesReading } from './readingRecognition.ts';
import type { KanjiEntry } from './models.ts';
import { normalizeReading, matchesReadings } from './models.ts';
import { classifyReading } from './readingClassification.ts';
const shard = (spelling: string) =>
  JSON.parse(
    readFileSync(
      new URL(
        '../../public/dictionary/vocabulary-readings/' +
          (spelling.codePointAt(0)! % 64).toString(16).padStart(2, '0') +
          '.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ).entries;

test('both readings of 日本 are recognized independently of their on/kun classification', () => {
  const entries = shard('日本');
  assert.equal(recognizesReading('日本', 'にほん', entries), true);
  assert.equal(recognizesReading('日本', 'にっぽん', entries), true);
  assert.equal(recognizesReading(' 日本 ', 'ニホン', entries), true);
  assert.equal(recognizesReading('日本', 'ほげ', entries), false);
});
test('spelling and reading must match the same vocabulary pair', () => {
  assert.equal(recognizesReading('水', 'みず', { 水: ['みず'] }), true);
  assert.equal(recognizesReading('水', 'ひ', { 水: ['みず'], 日: ['ひ'] }), false);
  assert.equal(recognizesReading('constructor', 'test', {}), false);
  assert.deepEqual(classifyReading('constructor', 'test', new Map(), {}), [
    { text: 'test', kind: 'unknown' },
  ]);
});

const kanjiData = JSON.parse(
  readFileSync(new URL('../../public/dictionary/kanjidic.json', import.meta.url), 'utf8'),
);
const kanjiReference = new Map<string, KanjiEntry>(
  kanjiData.entries.map((entry: KanjiEntry) => [entry.character, entry]),
);

test('single-kanji recognition accepts character readings missing from the vocabulary dictionary', () => {
  const entries = shard('日');
  assert.equal(recognizesReading('日', 'じつ', entries), false);
  assert.equal(recognizesReading('日', 'び', entries), false);
  for (const reading of [
    'にち',
    'じつ',
    'ひ',
    'か',
    'び',
    'ニチ',
    'ジツ',
    'ヒ',
    '-ビ',
    '－か',
    '．じつ',
  ]) {
    assert.equal(recognizesReading('日', reading, entries, kanjiReference), true, reading);
  }
  assert.equal(recognizesReading('日', 'ほげ', entries, kanjiReference), false);
  assert.equal(recognizesReading('日本', 'じつほん', {}, kanjiReference), false);
});

test('notation and kana normalization are symmetric without erasing phonetic differences', () => {
  assert.equal(recognizesReading('日', 'び', { 日: ['-ビ'] }), true);
  assert.equal(recognizesReading('日', '-ビ', { 日: ['び'] }), true);
  assert.equal(recognizesReading('食べる', 'たべる', { 食べる: ['タ.ベル'] }), true);
  assert.equal(normalizeReading(' －タ．ベ・ル '), 'たべる');
  assert.equal(recognizesReading('珈琲', 'こひ', { 珈琲: ['コーヒー'] }), false);
  assert.equal(recognizesReading('水', 'みす', {}, kanjiReference), false);
  assert.equal(recognizesReading('日', '-', {}, kanjiReference), false);
  assert.equal(matchesReadings(kanjiReference.get('日')!, '-ビ'), true);
});

test('classification ignores notation while preserving the displayed reading', () => {
  assert.deepEqual(classifyReading('日', '-ジツ', kanjiReference, {}), [
    { text: '-ジツ', kind: 'on' },
  ]);
  assert.deepEqual(classifyReading('手本', 'て・ほん', kanjiReference, {}), [
    { text: 'て・', kind: 'kun' },
    { text: 'ほん', kind: 'on' },
  ]);
});
