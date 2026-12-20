import { classifyReading, type ReadingPart } from './readingClassification.ts';
import type { KanjiEntry } from './models.ts';
const caches = new WeakMap<
  ReadonlyMap<string, KanjiEntry>,
  { wholeWords: Record<string, string[]>; values: Map<string, ReadingPart[]> }
>();

/** Bounded reference-dependent cache; the matching/classification rules are unchanged. */
export function cachedReadingParts(
  written: string,
  reading: string,
  reference: ReadonlyMap<string, KanjiEntry>,
  wholeWords: Record<string, string[]>,
): ReadingPart[] {
  let cache = caches.get(reference);
  if (!cache || cache.wholeWords !== wholeWords) {
    cache = { wholeWords, values: new Map() };
    caches.set(reference, cache);
  }
  const key = JSON.stringify([written, reading]);
  let parts = cache.values.get(key);
  if (!parts) {
    parts = classifyReading(written, reading, reference, wholeWords);
    if (cache.values.size >= 10000) cache.values.delete(cache.values.keys().next().value!);
    cache.values.set(key, parts);
  }
  return parts;
}
