import { normalizeKana, type KanjiEntry, type Vocabulary, type WordKind } from './models.ts';
import { cachedReadingParts } from './readingCache.ts';
import { grammarCategory, grammarOptions, type GrammarKind } from './wordGrammar.ts';

/** Match the written form early, before the user has entered meanings or readings. */
const writtenIndices = new WeakMap<readonly Vocabulary[], Map<string, Vocabulary[]>>();
export function findWrittenMatches(
  entries: readonly Vocabulary[],
  written: string,
  excludeId?: string,
): Vocabulary[] {
  const key = written.trim().normalize('NFKC');
  if (!key) return [];
  let index = writtenIndices.get(entries);
  if (!index) {
    index = new Map();
    for (const entry of entries) {
      const spelling = entry.written.trim().normalize('NFKC');
      const matches = index.get(spelling) ?? [];
      matches.push(entry);
      index.set(spelling, matches);
    }
    writtenIndices.set(entries, index);
  }
  return (index.get(key) ?? []).filter((entry) => entry.id !== excludeId);
}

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
export function vocabularySearchTerms(query: string): string[] {
  return query
    .split(/[,、]+/u)
    .map((term) => normalizeKana(term.trim()).toLocaleLowerCase())
    .filter(Boolean);
}
const searchCache = new WeakMap<Vocabulary, string[]>();
export function matchesVocabularyTerms(entry: Vocabulary, terms: readonly string[]): boolean {
  if (!terms.length) return true;
  let fields = searchCache.get(entry);
  if (!fields) {
    fields = [entry.written, ...entry.readings, ...entry.meanings].map((value) =>
      normalizeKana(value).toLocaleLowerCase(),
    );
    searchCache.set(entry, fields);
  }
  return terms.every((term) => fields.some((value) => value.includes(term)));
}
export function matchesVocabularyText(entry: Vocabulary, query: string): boolean {
  return matchesVocabularyTerms(entry, vocabularySearchTerms(query));
}

const typeCache = new WeakMap<
  Vocabulary,
  {
    kanji: ReadingReference['kanji'];
    wholeWords: ReadingReference['wholeWords'];
    types: Set<ReadingFilter>;
  }
>();

export function vocabularyReadingTypes(
  entry: Vocabulary,
  reference: ReadingReference,
): Set<ReadingFilter> {
  const cached = typeCache.get(entry);
  if (cached?.kanji === reference.kanji && cached.wholeWords === reference.wholeWords)
    return cached.types;
  const types = new Set<ReadingFilter>();
  for (const reading of entry.readings) {
    const parts = cachedReadingParts(entry.written, reading, reference.kanji, reference.wholeWords);
    for (const part of parts) if (part.kind !== 'kana') types.add(part.kind);
    if (parts.some((part) => part.kind === 'on') && parts.some((part) => part.kind === 'kun'))
      types.add('mixed');
    if (parts.length && parts.every((part) => part.kind === 'kana')) types.add('kana');
  }
  typeCache.set(entry, { kanji: reference.kanji, wholeWords: reference.wholeWords, types });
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
