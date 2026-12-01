import type { InputEdit } from './inputEngine';

export type JisKey = { code: string; label: string; kana: string; shift?: string };

// JIS 106/109 kana positions, expressed as browser physical-key codes.
// Reference: xkeyboard-config symbols/jp (kana), and W3C UI Events code values.
export const JIS_ROWS: readonly (readonly JisKey[])[] = [
  [
    { code: 'Digit1', label: '1', kana: 'ぬ' },
    { code: 'Digit2', label: '2', kana: 'ふ' },
    { code: 'Digit3', label: '3', kana: 'あ', shift: 'ぁ' },
    { code: 'Digit4', label: '4', kana: 'う', shift: 'ぅ' },
    { code: 'Digit5', label: '5', kana: 'え', shift: 'ぇ' },
    { code: 'Digit6', label: '6', kana: 'お', shift: 'ぉ' },
    { code: 'Digit7', label: '7', kana: 'や', shift: 'ゃ' },
    { code: 'Digit8', label: '8', kana: 'ゆ', shift: 'ゅ' },
    { code: 'Digit9', label: '9', kana: 'よ', shift: 'ょ' },
    { code: 'Digit0', label: '0', kana: 'わ', shift: 'を' },
    { code: 'Minus', label: '-', kana: 'ほ' },
    { code: 'Equal', label: '^', kana: 'へ' },
    { code: 'IntlYen', label: '¥', kana: 'ー' },
  ],
  [
    { code: 'KeyQ', label: 'Q', kana: 'た' },
    { code: 'KeyW', label: 'W', kana: 'て' },
    { code: 'KeyE', label: 'E', kana: 'い', shift: 'ぃ' },
    { code: 'KeyR', label: 'R', kana: 'す' },
    { code: 'KeyT', label: 'T', kana: 'か' },
    { code: 'KeyY', label: 'Y', kana: 'ん' },
    { code: 'KeyU', label: 'U', kana: 'な' },
    { code: 'KeyI', label: 'I', kana: 'に' },
    { code: 'KeyO', label: 'O', kana: 'ら' },
    { code: 'KeyP', label: 'P', kana: 'せ' },
    { code: 'BracketLeft', label: '@', kana: '゛' },
    { code: 'BracketRight', label: '[', kana: '゜', shift: '「' },
  ],
  [
    { code: 'KeyA', label: 'A', kana: 'ち' },
    { code: 'KeyS', label: 'S', kana: 'と' },
    { code: 'KeyD', label: 'D', kana: 'し' },
    { code: 'KeyF', label: 'F', kana: 'は' },
    { code: 'KeyG', label: 'G', kana: 'き' },
    { code: 'KeyH', label: 'H', kana: 'く' },
    { code: 'KeyJ', label: 'J', kana: 'ま' },
    { code: 'KeyK', label: 'K', kana: 'の' },
    { code: 'KeyL', label: 'L', kana: 'り' },
    { code: 'Semicolon', label: ';', kana: 'れ' },
    { code: 'Quote', label: ':', kana: 'け' },
    { code: 'Backslash', label: ']', kana: 'む', shift: '」' },
  ],
  [
    { code: 'KeyZ', label: 'Z', kana: 'つ', shift: 'っ' },
    { code: 'KeyX', label: 'X', kana: 'さ' },
    { code: 'KeyC', label: 'C', kana: 'そ' },
    { code: 'KeyV', label: 'V', kana: 'ひ' },
    { code: 'KeyB', label: 'B', kana: 'こ' },
    { code: 'KeyN', label: 'N', kana: 'み' },
    { code: 'KeyM', label: 'M', kana: 'も' },
    { code: 'Comma', label: ',', kana: 'ね', shift: '、' },
    { code: 'Period', label: '.', kana: 'る', shift: '。' },
    { code: 'Slash', label: '/', kana: 'め', shift: '・' },
    { code: 'IntlRo', label: '\\', kana: 'ろ' },
  ],
];

/** Extra Kanso shortcuts for keyboards that lack IntlRo and IntlYen. */
export const JIS_EXTRA_KEYS: readonly JisKey[] = [
  { code: 'Backquote', label: '`', kana: 'ろ', shift: 'ー' },
];
const keys = new Map([...JIS_ROWS.flat(), ...JIS_EXTRA_KEYS].map((key) => [key.code, key]));

export function jisOutput(code: string, shift: boolean, katakana: boolean): string | null {
  const key = keys.get(code);
  if (!key) return null;
  const output = shift ? (key.shift ?? key.kana) : key.kana;
  return katakana
    ? output.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60))
    : output;
}

/** Compose marks only with an adjacent kana, preserving punctuation and other text. */
export function jisEdit(text: string, start: number, end: number, output: string): InputEdit {
  if ((output === '゛' || output === '゜') && start === end) {
    const previous = text.slice(0, start).match(/[ぁ-ゖァ-ヺゝゞヽヾ][\u3099\u309a]?$/u)?.[0];
    if (previous) {
      const base = previous.normalize('NFD').replace(/[\u3099\u309a]/g, '');
      const voiced = (base + (output === '゛' ? '\u3099' : '\u309a')).normalize('NFC');
      if ([...voiced].length === 1) return { start: start - previous.length, end, text: voiced };
    }
  }
  return { start, end, text: output };
}
