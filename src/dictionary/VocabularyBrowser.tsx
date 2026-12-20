import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Vocabulary } from './models';
import { ReadingText } from './ReadingColors';
import { VocabularyDetail } from './VocabularyDetail';
import { SelectableVocabularyCard } from './SelectableVocabularyCard';
import { useDictionaryText } from './text';

type Props = {
  items: Vocabulary[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onEdit: (entry: Vocabulary) => void;
  onDelete: (entry: Vocabulary) => void;
  onSelectKanji: (character: string) => void;
  selectionMode: boolean;
  checked: ReadonlySet<string>;
  onToggleChecked: (id: string) => void;
};

/** Pin the selected card row above an independently scrolling inline preview. */
export function VocabularyBrowser({
  items,
  selected,
  onSelect,
  onEdit,
  onDelete,
  onSelectKanji,
  selectionMode,
  checked,
  onToggleChecked,
}: Props) {
  const t = useDictionaryText();
  const viewport = useRef<HTMLDivElement>(null);
  const rowsElement = useRef<HTMLDivElement>(null);
  const lockedScroll = useRef(0);
  const [columns, setColumns] = useState(1);
  const [height, setHeight] = useState(0);
  const activeIndex = items.findIndex((item) => item.id === selected);
  const active = items[activeIndex];
  const activeRow = activeIndex < 0 ? -1 : Math.floor(activeIndex / columns);
  const rows: Vocabulary[][] = [];
  for (let index = 0; index < items.length; index += columns)
    rows.push(items.slice(index, index + columns));
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const resize = () => {
      const firstRow = rowsElement.current?.querySelector('.dictionary-cards');
      if (firstRow)
        setColumns(Math.max(1, getComputedStyle(firstRow).gridTemplateColumns.split(' ').length));
      setHeight(element.clientHeight);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [items.length]);
  useLayoutEffect(() => {
    const element = viewport.current;
    const row = rowsElement.current?.querySelector<HTMLElement>('[data-selected-row="true"]');
    if (!element || !row || !active) return;
    const align = () => {
      const style = getComputedStyle(element);
      const paddingTop = parseFloat(style.paddingTop);
      const paddingBottom = parseFloat(style.paddingBottom);
      element.style.setProperty(
        '--vocabulary-preview-height',
        `${Math.max(80, height - row.offsetHeight - 14 - paddingTop - paddingBottom)}px`,
      );
      element.scrollTop +=
        row.getBoundingClientRect().top - element.getBoundingClientRect().top - paddingTop;
      lockedScroll.current = element.scrollTop;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(row);
    return () => observer.disconnect();
  }, [active, columns, height, items]);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !active) return;
    const wheel = (event: WheelEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.vocabulary-detail'))
        event.preventDefault();
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [active]);
  const deselect = () => {
    const id = active?.id;
    onSelect(null);
    requestAnimationFrame(() =>
      document.getElementById(`vocabulary-card-${id}`)?.focus({ preventScroll: true }),
    );
  };
  return (
    <div
      ref={viewport}
      className={
        active
          ? 'dictionary-results-scroll vocabulary-browser selected'
          : 'dictionary-results-scroll vocabulary-browser'
      }
      onScroll={() => {
        if (active && viewport.current) viewport.current.scrollTop = lockedScroll.current;
      }}
      onKeyDown={(event) => {
        if (
          !active ||
          (event.target instanceof Element && event.target.closest('.vocabulary-detail'))
        )
          return;
        if (event.key === 'Escape') {
          event.preventDefault();
          deselect();
          return;
        }
        if (
          event.key === ' ' &&
          event.target instanceof Element &&
          event.target.closest('.vocabulary-card')
        )
          return;
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key))
          event.preventDefault();
      }}
    >
      <div ref={rowsElement} className="vocabulary-browser-rows">
        {rows.map((row, index) => (
          <Fragment key={row[0].id}>
            <div
              className="dictionary-cards"
              data-selected-row={index === activeRow}
              inert={!!active && index !== activeRow}
            >
              {row.map((entry) => (
                <SelectableVocabularyCard
                  key={entry.id}
                  id={entry.id}
                  expanded={selected === entry.id}
                  selectionMode={selectionMode}
                  checked={checked.has(entry.id)}
                  onToggle={() => onToggleChecked(entry.id)}
                  onOpen={() => (selected === entry.id ? deselect() : onSelect(entry.id))}
                  title={t('selectionHint')}
                >
                  <span className="vocabulary-card-top">
                    <strong lang="ja">{entry.written}</strong>
                    <span className="dictionary-badge">{t(entry.kind)}</span>
                  </span>
                  <span className="vocabulary-readings" lang="ja">
                    {entry.readings.map((reading, index) => (
                      <span key={reading}>
                        {index > 0 && '・'}
                        <ReadingText written={entry.written} reading={reading} compactRecognition />
                      </span>
                    ))}
                  </span>
                  <span className="vocabulary-meanings">{entry.meanings.join(' / ')}</span>
                  <span className="vocabulary-sources">{entry.sources.join(' · ')}</span>
                  {entry.category && <span className="vocabulary-category">{entry.category}</span>}
                </SelectableVocabularyCard>
              ))}
            </div>
            {active && index === activeRow && (
              <VocabularyDetail
                key={active.id}
                entry={active}
                onEdit={() => onEdit(active)}
                onDelete={() => onDelete(active)}
                onClose={deselect}
                onSelectKanji={onSelectKanji}
              />
            )}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
