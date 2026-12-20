import type { Vocabulary } from './models.ts';

export type VocabularyRow =
  | { key: string; kind: 'category'; category: string; count: number }
  | { key: string; kind: 'cards'; entries: Vocabulary[] };

export function vocabularyRows(
  items: readonly Vocabulary[],
  columns: number,
  byCategory: boolean,
): VocabularyRow[] {
  const rows: VocabularyRow[] = [];
  const size = Math.max(1, columns);
  let start = 0;
  while (start < items.length) {
    const category = items[start].category ?? '';
    let end = byCategory ? start + 1 : items.length;
    if (byCategory) while (end < items.length && (items[end].category ?? '') === category) end++;
    if (byCategory)
      rows.push({ key: `category:${category}`, kind: 'category', category, count: end - start });
    for (let index = start; index < end; index += size) {
      const entries = items.slice(index, Math.min(end, index + size));
      rows.push({ key: `cards:${entries[0].id}`, kind: 'cards', entries });
    }
    start = end;
  }
  return rows;
}

export function rowOffsets(
  rows: readonly VocabularyRow[],
  heights: ReadonlyMap<string, number>,
): number[] {
  const offsets = [0];
  for (const row of rows)
    offsets.push(
      offsets.at(-1)! + (heights.get(row.key) ?? (row.kind === 'category' ? 38 : 184)) + 14,
    );
  return offsets;
}
/** Find the row at an arbitrary scroll position without scanning the library. */
export function rowAt(offsets: readonly number[], position: number): number {
  let low = 0,
    high = Math.max(0, offsets.length - 2);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (offsets[middle] <= position) low = middle;
    else high = middle - 1;
  }
  return low;
}
export function visibleRows(
  offsets: readonly number[],
  scrollTop: number,
  height: number,
  overscan = 3,
): { start: number; end: number } {
  if (offsets.length < 2) return { start: 0, end: 0 };
  return {
    start: Math.max(0, rowAt(offsets, scrollTop) - overscan),
    end: Math.min(offsets.length - 1, rowAt(offsets, scrollTop + height) + overscan + 1),
  };
}
