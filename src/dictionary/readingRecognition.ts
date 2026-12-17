import { normalizeReading, type KanjiEntry } from './models.ts';

/** Vocabulary pairs and single-kanji readings are separate evidence of recognition. */
export function recognizesReading(
  written: string,
  reading: string,
  entries: Record<string, string[]>,
  kanji?: ReadonlyMap<string, KanjiEntry>,
): boolean {
  const spelling = written.normalize('NFKC').trim();
  const normalized = normalizeReading(reading);
  if (!normalized) return false;
  if (
    Object.hasOwn(entries, spelling) &&
    entries[spelling].some((value) => normalizeReading(value) === normalized)
  )
    return true;
  if (!/^\p{Script=Han}$/u.test(spelling)) return false;
  const character = kanji?.get(spelling);
  if (!character) return false;
  return [...character.on, ...character.kun, ...character.names].some((value) =>
    // A dot marks written okurigana. Both the annotated reading and its kanji stem are useful.
    [value, value.split('.')[0]].some((candidate) => normalizeReading(candidate) === normalized),
  );
}
