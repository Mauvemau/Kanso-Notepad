import { normalizeKana } from './models.ts';

/** Recognition checks vocabulary pairs; it says nothing about on/kun classification. */
export function recognizesReading(
  written: string,
  reading: string,
  entries: Record<string, string[]>,
): boolean {
  const spelling = written.normalize('NFKC').trim();
  const normalized = normalizeKana(reading.trim());
  return (
    Object.hasOwn(entries, spelling) &&
    entries[spelling].some((value) => normalizeKana(value) === normalized)
  );
}
