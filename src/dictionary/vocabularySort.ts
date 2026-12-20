import { normalizeReading, type Vocabulary } from './models.ts';

export const SORT_ORDERS = ['newest', 'oldest', 'updated', 'reading', 'category'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];
export const SORT_STORAGE_KEY = 'kanso-dictionary-sort';
export function readSortOrder(storage: Pick<Storage, 'getItem'>): SortOrder {
  try {
    const saved = storage.getItem(SORT_STORAGE_KEY);
    if (SORT_ORDERS.includes(saved as SortOrder)) return saved as SortOrder;
  } catch {
    /* Use the default if storage is unavailable. */
  }
  return 'newest';
}
const collator = new Intl.Collator('ja', { numeric: true, sensitivity: 'variant' });
export function sortVocabulary(items: readonly Vocabulary[], order: SortOrder): Vocabulary[] {
  return [...items].sort((a, b) => {
    if (order === 'category')
      return (
        Number(!a.category) - Number(!b.category) ||
        collator.compare(a.category ?? '', b.category ?? '') ||
        collator.compare(
          normalizeReading(a.readings[0] ?? ''),
          normalizeReading(b.readings[0] ?? ''),
        )
      );
    if (order === 'oldest') return a.createdAt - b.createdAt;
    if (order === 'updated') return b.updatedAt - a.updatedAt;
    if (order === 'reading')
      return (
        collator.compare(
          normalizeReading(a.readings[0] ?? ''),
          normalizeReading(b.readings[0] ?? ''),
        ) || collator.compare(a.written, b.written)
      );
    return b.createdAt - a.createdAt;
  });
}
