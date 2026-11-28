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

test('kana before and after kanji stays outside the ruby span', () => {
  assert.deepEqual(splitKanjiReading('お願い', 'おねがい'), [
    { surface: 'お' },
    { surface: '願', reading: 'ねが' },
    { surface: 'い' },
  ]);
  assert.deepEqual(splitKanjiReading('お茶', 'おちゃ'), [
    { surface: 'お' },
    { surface: '茶', reading: 'ちゃ' },
  ]);
  assert.deepEqual(splitKanjiReading('お母さん', 'おかあさん'), [
    { surface: 'お' },
    { surface: '母', reading: 'かあ' },
    { surface: 'さん' },
  ]);
});

test('kana between kanji runs anchors their readings without splitting compounds', () => {
  assert.deepEqual(splitKanjiReading('取り扱う', 'とりあつかう'), [
    { surface: '取', reading: 'と' },
    { surface: 'り' },
    { surface: '扱', reading: 'あつか' },
    { surface: 'う' },
  ]);
  assert.deepEqual(splitKanjiReading('申し込む', 'もうしこむ'), [
    { surface: '申', reading: 'もう' },
    { surface: 'し' },
    { surface: '込', reading: 'こ' },
    { surface: 'む' },
  ]);
  assert.deepEqual(splitKanjiReading('お好み焼き', 'おこのみやき'), [
    { surface: 'お' },
    { surface: '好', reading: 'この' },
    { surface: 'み' },
    { surface: '焼', reading: 'や' },
    { surface: 'き' },
  ]);
  assert.deepEqual(splitKanjiReading('お祝い', 'おいわい'), [
    { surface: 'お' },
    { surface: '祝', reading: 'いわ' },
    { surface: 'い' },
  ]);
  assert.deepEqual(splitKanjiReading('大人', 'おとな'), [{ surface: '大人', reading: 'おとな' }]);
});

test('ambiguous or mismatched kana anchors preserve the supplied whole-word reading', () => {
  assert.deepEqual(splitKanjiReading('お漢あ字い', 'おかああじい'), [
    { surface: 'お' },
    { surface: '漢あ字', reading: 'かああじ' },
    { surface: 'い' },
  ]);
  assert.deepEqual(splitKanjiReading('取り扱う', 'べつのよみ'), [
    { surface: '取り扱う', reading: 'べつのよみ' },
  ]);
  assert.deepEqual(splitKanjiReading('取り扱う', 'トリアツカウ'), [
    { surface: '取', reading: 'ト' },
    { surface: 'り' },
    { surface: '扱', reading: 'アツカ' },
    { surface: 'う' },
  ]);
});

test('inferred readings keep correct positions across mixed-script words and lines', () => {
  assert.deepEqual(
    makeFuriganaAnnotations('お願い\n取り扱う\nお茶', [
      [{ key: 'おねがい', candidates: ['お願い'] }],
      [{ key: 'とりあつかう', candidates: ['取り扱う'] }],
      [{ key: 'おちゃ', candidates: ['お茶'] }],
    ]),
    [
      { start: 1, surface: '願', reading: 'ねが' },
      { start: 4, surface: '取', reading: 'と' },
      { start: 6, surface: '扱', reading: 'あつか' },
      { start: 10, surface: '茶', reading: 'ちゃ' },
    ],
  );
});

test('existing saved readings are realigned without losing occurrence-specific choices', () => {
  const text = '📚お願い、お茶、お茶、取り扱う';
  const secondTea = text.lastIndexOf('お茶');
  const saved = [
    { start: text.indexOf('お願い'), surface: 'お願', reading: 'おねが' },
    { start: text.indexOf('お茶'), surface: 'お茶', reading: 'おちゃ' },
    { start: secondTea, surface: 'お茶', reading: 'おてぃー' },
    { start: text.indexOf('取り扱う'), surface: '取り扱', reading: 'とりあつか' },
  ];
  const expected = [
    { start: text.indexOf('願'), surface: '願', reading: 'ねが' },
    { start: text.indexOf('茶'), surface: '茶', reading: 'ちゃ' },
    { start: secondTea + 1, surface: '茶', reading: 'てぃー' },
    { start: text.indexOf('取'), surface: '取', reading: 'と' },
    { start: text.indexOf('扱'), surface: '扱', reading: 'あつか' },
  ];
  const decoded = decodeKwtxt(
    JSON.stringify({ format: 'kanso-note', version: 1, text, furigana: saved }),
  );
  assert.deepEqual(decoded.rubyOverrides, expected);
  assert.deepEqual(sanitizeRubyOverrides(text, expected), expected);
  const document = {
    id: 1,
    name: 'test.kwtxt',
    path: null,
    dirty: false,
    text,
    rubyOverrides: saved,
  };
  assert.deepEqual(decodeKwtxt(encodeDocument(document, 'test.kwtxt')), decoded);
  assert.equal(encodeDocument(document, 'test.txt'), text);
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
