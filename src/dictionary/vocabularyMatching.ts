import { normalizeKana, type KanjiEntry, type Vocabulary, type WordKind } from './models.ts';
import { classifyReading } from './readingClassification.ts';
import { grammarCategory, grammarOptions, type GrammarKind } from './wordGrammar.ts';

export type ReadingFilter = 'on' | 'kun' | 'whole' | 'mixed' | 'unknown' | 'kana';
export type VocabularyFiltersValue = {
  sources: string[];
  withoutSource: boolean;
  categories: string[];
  withoutCategory: boolean;
  kinds: WordKind[];
  subtypes: Record<GrammarKind, string[]>;
  readings: ReadingFilter[];
};
export const emptyFilters = (): VocabularyFiltersValue => ({
  sources: [],
  withoutSource: false,
  categories: [],
  withoutCategory: false,
  kinds: [],
  subtypes: { verb: [], adjective: [] },
  readings: [],
});
export const filterCount = (value: VocabularyFiltersValue) =>
  value.sources.length +
  Number(value.withoutSource) +
  value.categories.length +
  Number(value.withoutCategory) +
  value.kinds.length +
  value.subtypes.verb.length +
  value.subtypes.adjective.length +
  value.readings.length;

export function selectWordKind(
  value: VocabularyFiltersValue,
  kind: WordKind,
  selected: boolean,
): VocabularyFiltersValue {
  return {
    ...value,
    kinds: [...value.kinds.filter((item) => item !== kind), ...(selected ? [kind] : [])],
    subtypes: kind === 'word' ? value.subtypes : { ...value.subtypes, [kind]: [] },
  };
}

export function selectWordSubtype(
  value: VocabularyFiltersValue,
  kind: GrammarKind,
  subtype: string,
  selected: boolean,
): VocabularyFiltersValue {
  const previous: readonly string[] = value.kinds.includes(kind)
    ? grammarOptions[kind]
    : value.subtypes[kind];
  const next = [...previous.filter((item) => item !== subtype), ...(selected ? [subtype] : [])];
  const all = grammarOptions[kind].every((item) => next.includes(item));
  return {
    ...value,
    kinds: [...value.kinds.filter((item) => item !== kind), ...(all ? [kind] : [])],
    subtypes: { ...value.subtypes, [kind]: all ? [] : next },
  };
}
export type ReadingReference = {
  kanji: ReadonlyMap<string, KanjiEntry>;
  wholeWords: Record<string, string[]>;
};

/** Search literal spelling, reading or meaning; kana scripts and Unicode width are equivalent. */
export function matchesVocabularyText(entry: Vocabulary, query: string): boolean {
  const terms = query
    .split(/[,、]+/u)
    .map((term) => normalizeKana(term.trim()).toLocaleLowerCase())
    .filter(Boolean);
  const fields = [entry.written, ...entry.readings, ...entry.meanings].map((value) =>
    normalizeKana(value).toLocaleLowerCase(),
  );
  return terms.every((term) => fields.some((value) => value.includes(term)));
}

export function vocabularyReadingTypes(
  entry: Vocabulary,
  reference: ReadingReference,
): Set<ReadingFilter> {
  const types = new Set<ReadingFilter>();
  for (const reading of entry.readings) {
    const parts = classifyReading(entry.written, reading, reference.kanji, reference.wholeWords);
    for (const part of parts) if (part.kind !== 'kana') types.add(part.kind);
    if (parts.some((part) => part.kind === 'on') && parts.some((part) => part.kind === 'kun'))
      types.add('mixed');
    if (parts.length && parts.every((part) => part.kind === 'kana')) types.add('kana');
  }
  return types;
}

/** OR within each group, AND between groups. Empty groups impose no restriction. */
export function matchesVocabularyFilters(
  entry: Vocabulary,
  filters: VocabularyFiltersValue,
  readingTypes?: ReadonlySet<ReadingFilter>,
): boolean {
  if (
    (filters.categories.length || filters.withoutCategory) &&
    !(
      filters.categories.includes(entry.category ?? '') ||
      (filters.withoutCategory && !entry.category)
    )
  )
    return false;
  if (
    (filters.sources.length || filters.withoutSource) &&
    !(
      entry.sources.some((source) => filters.sources.includes(source)) ||
      (filters.withoutSource && !entry.sources.length)
    )
  )
    return false;
  const hasTypes =
    filters.kinds.length || filters.subtypes.verb.length || filters.subtypes.adjective.length;
  const matchesType =
    filters.kinds.includes(entry.kind) ||
    (entry.kind !== 'word' &&
      filters.subtypes[entry.kind].includes(grammarCategory(entry.kind, entry.grammar)));
  if (hasTypes && !matchesType) return false;
  if (filters.readings.length && !filters.readings.some((kind) => readingTypes?.has(kind)))
    return false;
  return true;
}
