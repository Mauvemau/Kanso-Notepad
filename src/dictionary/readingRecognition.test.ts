import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { recognizesReading } from './readingRecognition.ts';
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
