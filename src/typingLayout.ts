export type TypingLayout = 'romaji' | 'jis';

export function readTypingLayout(storage: Pick<Storage, 'getItem'>): TypingLayout {
  try {
    return storage.getItem('kanso-typing-layout') === 'jis' ? 'jis' : 'romaji';
  } catch {
    return 'romaji';
  }
}

export const effectiveTypingLayout = (preferred: TypingLayout, mobile: boolean): TypingLayout =>
  mobile ? 'romaji' : preferred;
