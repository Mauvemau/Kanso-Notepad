export type SearchMatch = { start: number; end: number };

/** Literal, non-overlapping matches. Never transliterate or search reading metadata. */
export function findNoteMatches(text: string, query: string, caseSensitive = false): SearchMatch[] {
  if (!query) return [];
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Array.from(text.matchAll(new RegExp(escaped, caseSensitive ? 'gu' : 'giu')), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}
