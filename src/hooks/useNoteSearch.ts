import { useMemo, useState } from 'react';
import { findNoteMatches } from '../noteSearch';

export function useNoteSearch(text: string, documentId: number) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const matches = useMemo(
    () => (open ? findNoteMatches(text, query, caseSensitive) : []),
    [open, text, query, caseSensitive],
  );
  const key = JSON.stringify([documentId, query, caseSensitive]);
  const [cursor, setCursor] = useState({ key, index: 0 });
  const index = cursor.key === key ? Math.min(cursor.index, Math.max(0, matches.length - 1)) : 0;
  const navigate = (direction: number) => {
    if (matches.length)
      setCursor({ key, index: (index + direction + matches.length) % matches.length });
  };
  return {
    open,
    setOpen,
    query,
    setQuery,
    caseSensitive,
    setCaseSensitive,
    matches,
    index,
    navigate,
  };
}
