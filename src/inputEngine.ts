/** Small, app-owned romaji-to-kana composition engine. */
export type InputEdit = { start: number; end: number; text: string };

/** Shared by the input engine and the keyboard reference. */
export const KANA_SYMBOLS: Readonly<Record<string, string>> = {
  '-': 'ー',
  ',': '、',
  '.': '。',
  '~': '〜',
  '/': '・',
  '[': '「',
  ']': '」',
};

export const ROMAJI_TO_HIRAGANA: Readonly<Record<string, string>> = {
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  sa: 'さ',
  shi: 'し',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  ta: 'た',
  chi: 'ち',
  ti: 'ち',
  tsu: 'つ',
  tu: 'つ',
  te: 'て',
  to: 'と',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  fu: 'ふ',
  hu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  wa: 'わ',
  wo: 'を',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  za: 'ざ',
  ji: 'じ',
  zi: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  sya: 'しゃ',
  syu: 'しゅ',
  syo: 'しょ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  tya: 'ちゃ',
  tyu: 'ちゅ',
  tyo: 'ちょ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  gya: 'ぎゃ',
  gyu: 'ぎゅ',
  gyo: 'ぎょ',
  ja: 'じゃ',
  ju: 'じゅ',
  jo: 'じょ',
  zya: 'じゃ',
  zyu: 'じゅ',
  zyo: 'じょ',
  bya: 'びゃ',
  byu: 'びゅ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyu: 'ぴゅ',
  pyo: 'ぴょ',
  vu: 'ゔ',
  ...KANA_SYMBOLS,
};

export function isKanaInputKey(key: string) {
  return /^[a-z]$/i.test(key) || key === "'" || Object.hasOwn(KANA_SYMBOLS, key);
}

const validPrefixes = new Set(
  Object.keys(ROMAJI_TO_HIRAGANA).flatMap((key) =>
    Array.from({ length: key.length }, (_, index) => key.slice(0, index + 1)),
  ),
);

function toKatakana(text: string) {
  return text.replace(/[ぁ-ゖ]/g, (character) =>
    String.fromCharCode(character.charCodeAt(0) + 0x60),
  );
}

function convert(pending: string, key: string): { pending: string; output: string } {
  let input = pending + key;
  let output = '';
  while (input) {
    if (input.startsWith("n'")) {
      output += 'ん';
      input = input.slice(2);
      continue;
    }
    if (input.startsWith('nn')) {
      output += 'ん';
      input = input.slice(2);
      continue;
    }
    if (input.length > 1 && input[0] === input[1] && /^[bcdfghjklmpqrstvwxyz]$/.test(input[0])) {
      output += 'っ';
      input = input.slice(1);
      continue;
    }
    if (ROMAJI_TO_HIRAGANA[input]) {
      output += ROMAJI_TO_HIRAGANA[input];
      input = '';
      continue;
    }
    if (input === 'n' || validPrefixes.has(input)) return { pending: input, output };
    if (input.startsWith('n') && input.length > 1 && !/[aiueoyn']/i.test(input[1])) {
      output += 'ん';
      input = input.slice(1);
      continue;
    }
    if (input.length > 1 && validPrefixes.has(input.slice(0, -1)))
      return { pending: input, output };
    output += input[0];
    input = input.slice(1);
  }
  return { pending: '', output };
}

/** Holds the unfinished romaji composition for one text field. */
export class KanaInputEngine {
  private pending = '';
  private pendingStart = -1;
  private pendingKatakana = false;

  type(key: string, selectionStart: number, selectionEnd: number, katakana: boolean): InputEdit {
    let prior = this.pending;
    let start = selectionStart;
    if (prior && start === selectionEnd && start === this.pendingStart + prior.length)
      start = this.pendingStart;
    else {
      prior = '';
      this.reset();
    }

    const isSymbol = Object.hasOwn(KANA_SYMBOLS, key);
    const result = isSymbol
      ? {
          pending: '',
          output:
            (prior === 'n' ? (this.pendingKatakana ? 'ン' : 'ん') : prior) + KANA_SYMBOLS[key],
        }
      : convert(prior, key.toLowerCase());
    // Shift used for punctuation (such as ~) must not change the pending kana's script.
    const output = katakana && !isSymbol ? toKatakana(result.output) : result.output;
    this.pending = result.pending;
    this.pendingKatakana = Boolean(result.pending) && katakana;
    this.pendingStart = result.pending ? start + output.length : -1;
    return { start, end: selectionEnd, text: output + result.pending };
  }

  backspace(selectionStart: number, selectionEnd: number): InputEdit | null {
    if (
      !this.pending ||
      selectionStart !== selectionEnd ||
      selectionStart !== this.pendingStart + this.pending.length
    )
      return null;
    const nextPending = this.pending.slice(0, -1);
    const edit = { start: selectionStart - 1, end: selectionEnd, text: '' };
    this.pending = nextPending;
    this.pendingStart = nextPending ? this.pendingStart : -1;
    return edit;
  }

  reset() {
    this.pending = '';
    this.pendingStart = -1;
    this.pendingKatakana = false;
  }
}
