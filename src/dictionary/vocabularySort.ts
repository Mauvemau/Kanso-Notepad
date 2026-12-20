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
const readings = new WeakMap<Vocabulary, string>();
const firstReading = (entry: Vocabulary) => {
  let value = readings.get(entry);
  if (value === undefined) {
    value = normalizeReading(entry.readings[0] ?? '');
    readings.set(entry, value);
  }
  return value;
};
export function sortVocabulary(items: readonly Vocabulary[], order: SortOrder): Vocabulary[] {
  return [...items].sort((a, b) => {
    if (order === 'category')
      return (
        Number(!a.category) - Number(!b.category) ||
        collator.compare(a.category ?? '', b.category ?? '') ||
        collator.compare(firstReading(a), firstReading(b))
      );
    if (order === 'oldest') return a.createdAt - b.createdAt;
    if (order === 'updated') return b.updatedAt - a.updatedAt;
    if (order === 'reading')
      return (
        collator.compare(firstReading(a), firstReading(b)) || collator.compare(a.written, b.written)
      );
    return b.createdAt - a.createdAt;
  });
}
