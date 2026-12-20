import { useEffect, useState } from 'react';
import type { Vocabulary } from './models';
import {
  vocabularyReadingTypes,
  type ReadingReference,
  type ReadingFilter,
} from './vocabularyMatching';
const empty = new Map<string, Set<ReadingFilter>>();

/** Keep the first reading-type filter from monopolizing the UI thread for a large library. */
export function useVocabularyReadingTypes(
  entries: Vocabulary[],
  reference: ReadingReference,
  enabled: boolean,
) {
  const [result, setResult] = useState<{
    entries: Vocabulary[];
    reference: ReadingReference;
    types: Map<string, Set<ReadingFilter>>;
  } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false,
      index = 0;
    const types = new Map<string, Set<ReadingFilter>>();
    let timer: ReturnType<typeof setTimeout>;
    const chunk = () => {
      const until = performance.now() + 8;
      while (index < entries.length && performance.now() < until) {
        const entry = entries[index++];
        types.set(entry.id, vocabularyReadingTypes(entry, reference));
      }
      if (cancelled) return;
      if (index < entries.length) timer = setTimeout(chunk, 0);
      else setResult({ entries, reference, types });
    };
    timer = setTimeout(chunk, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [entries, reference, enabled]);
  const ready = result?.entries === entries && result.reference === reference;
  return { types: ready ? result.types : empty, ready: !enabled || ready };
}
