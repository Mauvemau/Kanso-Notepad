import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JIS_ROWS, jisOutput, jisEdit } from './jisInput.ts';
import { effectiveTypingLayout, readTypingLayout } from './typingLayout.ts';

test('JIS physical rows match the kana layout, independently of Latin key labels', () => {
  assert.deepEqual(
    JIS_ROWS.map((row) => row.map((key) => jisOutput(key.code, false, false)).join('')),
    [
      'ぬふあうえおやゆよわほへー',
      'たていすかんなにらせ゛゜',
      'ちとしはきくまのりれけむ',
      'つさそひこみもねるめろ',
    ],
  );
  assert.equal(new Set(JIS_ROWS.flat().map((key) => key.code)).size, 48);
  assert.equal(jisOutput('KeyT', false, false), 'か');
  assert.equal(jisOutput('Space', false, false), null);
  assert.equal(jisOutput('Numpad1', false, false), null);
});

test('Shift selects small kana and punctuation, while Katakana is a separate modifier', () => {
  for (const [code, kana] of Object.entries({
    Digit3: 'ぁ',
    Digit4: 'ぅ',
    Digit5: 'ぇ',
    Digit6: 'ぉ',
    Digit7: 'ゃ',
    Digit8: 'ゅ',
    Digit9: 'ょ',
    Digit0: 'を',
    KeyE: 'ぃ',
    KeyZ: 'っ',
    Comma: '、',
    Period: '。',
    Slash: '・',
    BracketRight: '「',
    Backslash: '」',
  }))
    assert.equal(jisOutput(code, true, false), kana);
  assert.equal(jisOutput('KeyT', true, false), 'か');
  assert.equal(jisOutput('KeyT', false, true), 'カ');
  assert.equal(jisOutput('Digit7', true, true), 'ャ');
  assert.equal(jisOutput('Comma', true, true), '、');
});

test('dakuten and handakuten compose adjacent kana in either script', () => {
  for (const [text, mark, expected] of [
    ['は', '゛', 'ば'],
    ['は', '゜', 'ぱ'],
    ['ば', '゜', 'ぱ'],
    ['ぱ', '゛', 'ば'],
    ['か', '゛', 'が'],
    ['う', '゛', 'ゔ'],
    ['ハ', '゜', 'パ'],
    ['ウ', '゛', 'ヴ'],
    ['ワ', '゛', 'ヷ'],
    ['は\u3099', '゜', 'ぱ'],
  ]) {
    const edit = jisEdit(text, text.length, text.length, mark);
    assert.equal(text.slice(0, edit.start) + edit.text + text.slice(edit.end), expected);
  }
});

test('voicing edits preserve surrounding text and do not attach marks to incompatible characters', () => {
  assert.deepEqual(jisEdit('漢字は後', 3, 3, '゛'), { start: 2, end: 3, text: 'ば' });
  assert.deepEqual(jisEdit('🙂', 2, 2, '゛'), { start: 2, end: 2, text: '゛' });
  assert.deepEqual(jisEdit('か', 1, 1, '゜'), { start: 1, end: 1, text: '゜' });
  assert.deepEqual(jisEdit('は', 0, 1, '゛'), { start: 0, end: 1, text: '゛' });
  assert.deepEqual(jisEdit('あいう', 1, 2, 'か'), { start: 1, end: 2, text: 'か' });
});

test('non-Japanese keyboards can reach the extra kana with the documented backquote shortcuts', () => {
  assert.equal(jisOutput('Backquote', false, false), 'ろ');
  assert.equal(jisOutput('Backquote', true, false), 'ー');
  assert.equal(jisOutput('Backquote', false, true), 'ロ');
});

test('desktop layout preferences survive mobile fallback and invalid settings use Romaji', () => {
  assert.equal(readTypingLayout({ getItem: () => 'jis' }), 'jis');
  for (const value of [null, '', 'invalid'])
    assert.equal(readTypingLayout({ getItem: () => value }), 'romaji');
  assert.equal(
    readTypingLayout({
      getItem: () => {
        throw new Error('Unavailable');
      },
    }),
    'romaji',
  );
  assert.equal(effectiveTypingLayout('jis', true), 'romaji');
  assert.equal(effectiveTypingLayout('jis', false), 'jis');
});
