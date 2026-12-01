import type { InputEdit } from './inputEngine';

export type VirtualKanaKey = { code: string; key: string; shift: boolean; katakana: boolean };
export const VIRTUAL_KANA_EVENT = 'kansoVirtualKanaKey';

/** Synthetic key events have no browser editing default, so supply only that fallback. */
export function virtualKeyFallback(
  text: string,
  start: number,
  end: number,
  code: string,
  multiline: boolean,
): InputEdit | null {
  if (code === 'Space') return { start, end, text: ' ' };
  if (multiline && code === 'Enter') return { start, end, text: '\n' };
  if (code !== 'Backspace') return null;
  if (start !== end) return { start, end, text: '' };
  if (!start) return null;
  const segments = [
    ...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text.slice(0, start)),
  ];
  return { start: segments.at(-1)?.index ?? 0, end, text: '' };
}
