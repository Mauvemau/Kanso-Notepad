import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasKanji, makeFuriganaAnnotations, splitKanjiReading } from './furigana.ts';
import { decodeKwtxt, encodeDocument, sanitizeRubyOverrides } from './noteFormat.ts';

test('kana, emoji, symbols and Latin candidate choices do not acquire readings', () => {
  for (const [surface, reading] of [
    ['アニメ', 'あにめ'],
    ['ほん', 'ほん'],
    ['📚', 'ほん'],
    ['📖', 'ほん'],
    ['㊙', 'ひみつ'],
    ['ABC', 'えーびーしー'],
  ]) {
    assert.equal(hasKanji(surface), false, surface);
    assert.deepEqual(splitKanjiReading(surface, reading), [{ surface }]);
    assert.deepEqual(sanitizeRubyOverrides(surface, [{ start: 0, surface, reading }]), []);
    assert.deepEqual(
      makeFuriganaAnnotations(surface, [[{ key: reading, candidates: [surface] }]]),
      [],
    );
  }
});

test('kanji words and mixed kana/kanji retain their readings and okurigana handling', () => {
  assert.deepEqual(splitKanjiReading('日本語', 'にほんご'), [
    { surface: '日本語', reading: 'にほんご' },
  ]);
  assert.deepEqual(splitKanjiReading('丸い', 'まるい'), [
    { surface: '丸', reading: 'まる' },
    { surface: 'い' },
  ]);
  assert.equal(hasKanji('𠮷'), true);
  assert.equal(hasKanji('〇'), true);
  assert.deepEqual(
    makeFuriganaAnnotations('📚本', [
      [
        { key: 'ほん', candidates: ['📚'] },
        { key: 'ほん', candidates: ['本'] },
      ],
    ]),
    [{ start: 2, surface: '本', reading: 'ほん' }],
  );
});

test('old KWTXT metadata drops non-kanji readings while preserving occurrence-specific kanji readings', () => {
  const text = '政、政、アニメ、📚、𠮷';
  const valid = [
    { start: 0, surface: '政', reading: 'まつりごと' },
    { start: 2, surface: '政', reading: 'せい' },
    { start: text.indexOf('𠮷'), surface: '𠮷', reading: 'よし' },
  ];
  const decoded = decodeKwtxt(
    JSON.stringify({
      format: 'kanso-note',
      version: 1,
      text,
      furigana: [
        ...valid,
        { start: text.indexOf('アニメ'), surface: 'アニメ', reading: 'あにめ' },
        { start: text.indexOf('📚'), surface: '📚', reading: 'ほん' },
      ],
    }),
  );
  assert.equal(decoded.text, text);
  assert.deepEqual(decoded.rubyOverrides, valid);
  const document = {
    id: 1,
    name: 'test.kwtxt',
    path: null,
    dirty: false,
    text,
    rubyOverrides: valid,
  };
  assert.deepEqual(decodeKwtxt(encodeDocument(document, 'test.kwtxt')), decoded);
  assert.equal(encodeDocument(document, 'test.txt'), text);
});
