export type WordKind = 'word' | 'verb' | 'adjective';
export type Conjugation = {
  id: string;
  label: string;
  written: string;
  reading: string;
  category?: string;
};
export type Vocabulary = {
  id: string;
  written: string;
  meanings: string[];
  readings: string[];
  kind: WordKind;
  grammar: string;
  conjugations: Conjugation[];
  sources: string[];
  category?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
};
export type DictionaryData = { entries: Vocabulary[]; sources: string[]; categories?: string[] };
export type KanjiEntry = {
  character: string;
  on: string[];
  kun: string[];
  names: string[];
  meanings: string[];
  frequency: number;
};
export const emptyDictionary = (): DictionaryData => ({ entries: [], sources: [], categories: [] });
export const splitValues = (value: string) => [
  ...new Set(
    value
      .split(/[,、\n]+/u)
      .map((part) => part.trim())
      .filter(Boolean),
  ),
];
export const normalizeKana = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));

/** Ignore reading notation, but retain phonetic marks such as ー and dakuten. */
export const normalizeReading = (text: string) =>
  normalizeKana(text).replace(/[.・\-‐‑‒–—−\s]/gu, '');

export function matchesReadings(entry: KanjiEntry, query: string): boolean {
  const readings = [...entry.on, ...entry.kun, ...entry.names].map((reading) =>
    normalizeReading(reading),
  );
  return splitValues(query).every((part) => readings.includes(normalizeReading(part)));
}
