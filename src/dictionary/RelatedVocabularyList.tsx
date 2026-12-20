import { useEffect, useRef, useState } from 'react';
import type { Vocabulary } from './models';
import { useDictionaryText } from './text';

/** A common kanji can be used by thousands of words; keep its shortcut list bounded too. */
export function RelatedVocabularyList({
  words,
  onSelect,
}: {
  words: Vocabulary[];
  onSelect: (id: string) => void;
}) {
  const t = useDictionaryText();
  const viewport = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [focused, setFocused] = useState<number | null>(null);
  const pending = useRef<number | null>(null),
    frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const virtual = words.length > 12;
  const first = Math.max(0, Math.floor(top / 76) - 2),
    last = Math.min(words.length, Math.ceil((top + 320) / 76) + 2);
  const indices = virtual
    ? Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i)
    : words.map((_, i) => i);
  if (virtual && focused !== null && focused < words.length && !indices.includes(focused))
    indices.push(focused);
  return (
    <div
      ref={viewport}
      className={virtual ? 'related-vocabulary-list virtual' : 'related-vocabulary-list'}
      role="list"
      aria-label={t('wordsUsingKanji')}
      style={virtual ? { height: 320 } : undefined}
      onScroll={(event) => setTop(event.currentTarget.scrollTop)}
      onFocusCapture={(event) => {
        const index = (event.target as HTMLElement).closest<HTMLElement>('[data-related-index]')
          ?.dataset.relatedIndex;
        if (index !== undefined) {
          setFocused(Number(index));
          pending.current = null;
        }
      }}
      onKeyDown={(event) => {
        if (!virtual || !['Tab', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
        const index = (event.target as HTMLElement).closest<HTMLElement>('[data-related-index]')
          ?.dataset.relatedIndex;
        if (index === undefined) return;
        const next =
          (pending.current ?? Number(index)) +
          (event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey) ? -1 : 1);
        if (next < 0 || next >= words.length) return;
        event.preventDefault();
        pending.current = next;
        setFocused(next);
        if (next * 76 < top || (next + 1) * 76 > top + 320) {
          viewport.current!.scrollTop = next * 76;
          setTop(next * 76);
        }
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          viewport.current
            ?.querySelector<HTMLButtonElement>(`[data-related-index="${next}"] button`)
            ?.focus({ preventScroll: true });
          pending.current = null;
        });
      }}
    >
      <div style={virtual ? { height: words.length * 76, position: 'relative' } : undefined}>
        {indices
          .sort((a, b) => a - b)
          .map((index) => {
            const word = words[index];
            return (
              <div
                key={word.id}
                className="related-vocabulary-item"
                role="listitem"
                aria-posinset={index + 1}
                aria-setsize={words.length}
                data-related-index={index}
                style={
                  virtual ? { position: 'absolute', top: index * 76, left: 0, right: 0 } : undefined
                }
              >
                <button
                  type="button"
                  onClick={() => onSelect(word.id)}
                  title={`${word.written} · ${word.readings.join('・')} · ${word.meanings.join(' / ')}`}
                >
                  <strong lang="ja">{word.written}</strong>
                  <span lang="ja">{word.readings.join('・')}</span>
                  <span>{word.meanings.join(' / ')}</span>
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
}
