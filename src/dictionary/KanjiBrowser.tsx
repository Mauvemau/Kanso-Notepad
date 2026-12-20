import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KanjiEntry, Vocabulary } from './models';
import { KanjiPreview } from './KanjiPreview';
import { useDictionaryText } from './text';

type Props = {
  items: KanjiEntry[];
  usedCharacters: Set<string>;
  words: Vocabulary[];
  onSelectVocabulary: (id: string) => void;
  initialCharacter?: string | null;
  onInitialHandled?: () => void;
};

/** Freeze the character list at the selected row, with a separately scrollable preview. */
export function KanjiBrowser({
  items,
  usedCharacters,
  words,
  onSelectVocabulary,
  initialCharacter,
  onInitialHandled,
}: Props) {
  const t = useDictionaryText();
  const viewport = useRef<HTMLDivElement>(null);
  const rowsElement = useRef<HTMLDivElement>(null);
  const lockedScroll = useRef(0);
  const [columns, setColumns] = useState(1);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState<KanjiEntry | null>(null);
  const relatedWords = useMemo(
    () => (active ? words.filter((word) => word.written.includes(active.character)) : []),
    [words, active],
  );
  useEffect(() => {
    if (!initialCharacter) return;
    const entry = items.find((item) => item.character === initialCharacter);
    if (!entry) return;
    setActive(entry);
    onInitialHandled?.();
    requestAnimationFrame(() => {
      const button = [
        ...(viewport.current?.querySelectorAll<HTMLButtonElement>('[data-kanji]') ?? []),
      ].find((button) => button.dataset.kanji === entry.character);
      button?.focus({ preventScroll: true });
    });
  }, [initialCharacter, items, onInitialHandled]);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const resize = () => {
      const style = getComputedStyle(element);
      const width =
        element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setColumns(Math.max(1, Math.floor((width + 6) / 46)));
      setHeight(element.clientHeight);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const activeIndex = active ? items.findIndex((item) => item.character === active.character) : -1;
  const activeRow = activeIndex < 0 ? -1 : Math.floor(activeIndex / columns);
  const rows: KanjiEntry[][] = [];
  for (let index = 0; index < items.length; index += columns)
    rows.push(items.slice(index, index + columns));

  useLayoutEffect(() => {
    const element = viewport.current;
    const row = rowsElement.current?.querySelector<HTMLElement>('[data-selected-row="true"]');
    if (!element || !row || !active) return;
    element.style.setProperty(
      '--kanji-preview-height',
      `${Math.max(80, height - row.offsetHeight - 12)}px`,
    );
    const padding = parseFloat(getComputedStyle(element).paddingTop);
    element.scrollTop +=
      row.getBoundingClientRect().top - element.getBoundingClientRect().top - padding;
    lockedScroll.current = element.scrollTop;
  }, [active, columns, height]);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !active) return;
    const blockListWheel = (event: WheelEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.kanji-inline-preview'))
        event.preventDefault();
    };
    element.addEventListener('wheel', blockListWheel, { passive: false });
    return () => element.removeEventListener('wheel', blockListWheel);
  }, [active]);
  const deselect = () => {
    const character = active?.character;
    setActive(null);
    requestAnimationFrame(() => {
      const button = [
        ...(viewport.current?.querySelectorAll<HTMLButtonElement>('[data-kanji]') ?? []),
      ].find((element) => element.dataset.kanji === character);
      button?.focus({ preventScroll: true });
    });
  };
  return (
    <div
      ref={viewport}
      className={active ? 'kanji-grid kanji-browser selected' : 'kanji-grid kanji-browser'}
      aria-label={t('kanji')}
      onScroll={() => {
        if (active && viewport.current) viewport.current.scrollTop = lockedScroll.current;
      }}
      onKeyDown={(event) => {
        if (
          !active ||
          (event.target instanceof Element && event.target.closest('.kanji-inline-preview'))
        )
          return;
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key))
          event.preventDefault();
      }}
    >
      <div ref={rowsElement} className="kanji-browser-rows">
        {rows.map((row, rowIndex) => (
          <Fragment key={row[0].character}>
            <div
              className="kanji-browser-row"
              data-selected-row={rowIndex === activeRow}
              inert={!!active && rowIndex !== activeRow}
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {row.map((entry) => (
                <button
                  key={entry.character}
                  type="button"
                  data-kanji={entry.character}
                  aria-pressed={entry.character === active?.character}
                  className={usedCharacters.has(entry.character) ? 'kanji-used' : 'kanji-unused'}
                  title={usedCharacters.has(entry.character) ? t('usedKanji') : t('unusedKanji')}
                  onClick={() => {
                    if (entry.character === active?.character) deselect();
                    else setActive(entry);
                  }}
                >
                  {entry.character}
                </button>
              ))}
            </div>
            {active && rowIndex === activeRow && (
              <KanjiPreview
                key={active.character}
                entry={active}
                words={relatedWords}
                onClose={deselect}
                onSelectVocabulary={onSelectVocabulary}
              />
            )}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
