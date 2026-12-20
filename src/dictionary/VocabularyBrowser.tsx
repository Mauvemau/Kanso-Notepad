import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Vocabulary } from './models';
import { ReadingText } from './ReadingColors';
import { VocabularyDetail } from './VocabularyDetail';
import { SelectableVocabularyCard } from './SelectableVocabularyCard';
import { useDictionaryText } from './text';
import { vocabularyRows, rowOffsets, rowAt, visibleRows } from './virtualVocabulary';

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
  byCategory?: boolean;
  viewKey?: string;
};
function MeasuredRow({
  rowKey,
  onHeight,
  children,
}: {
  rowKey: string;
  onHeight: (key: string, height: number) => void;
  children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const target = element.current;
    if (!target) return;
    const update = () => onHeight(rowKey, target.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(target);
    return () => observer.disconnect();
  }, [rowKey, onHeight]);
  return <div ref={element}>{children}</div>;
}

/** Render a measured window of rows, preserving ordinary scrolling and the pinned inline preview. */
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
  byCategory = false,
  viewKey = '',
}: Props) {
  const t = useDictionaryText();
  const viewport = useRef<HTMLDivElement>(null);
  const lockedScroll = useRef(0);
  const navigation = useRef<string | null>(null);
  const focusFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(focusFrame.current), []);
  const anchor = useRef<{ key: string; within: number } | null>(null);
  const previousView = useRef(viewKey);
  const [size, setSize] = useState({ width: 0, height: 600, padding: 22 });
  const [scrollTop, setScrollTop] = useState(0);
  const [heights, setHeights] = useState<Map<string, number>>(() => new Map());
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const columns = Math.max(1, Math.floor((size.width + 14) / 229));
  const rows = useMemo(
    () => vocabularyRows(items, columns, byCategory),
    [items, columns, byCategory],
  );
  const rowIndices = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((row, index) => {
      if (row.kind === 'cards') row.entries.forEach((entry) => map.set(entry.id, index));
    });
    return map;
  }, [rows]);
  const itemIndices = useMemo(
    () => new Map(items.map((entry, index) => [entry.id, index])),
    [items],
  );
  const rowKeys = useMemo(() => new Map(rows.map((row, index) => [row.key, index])), [rows]);
  const offsets = useMemo(() => rowOffsets(rows, heights), [rows, heights]);
  const active = selected ? items[itemIndices.get(selected) ?? -1] : undefined;
  const activeRow = active ? (rowIndices.get(active.id) ?? -1) : -1;
  const activeHeight = activeRow < 0 ? 0 : offsets[activeRow + 1] - offsets[activeRow] - 14;
  const previewHeight = Math.max(80, size.height - size.padding - activeHeight - 14);
  const measure = useCallback((key: string, height: number) => {
    if (!height) return;
    setHeights((previous) => {
      if (Math.abs((previous.get(key) ?? 0) - height) < 0.5) return previous;
      const next = new Map(previous);
      next.set(key, height);
      return next;
    });
  }, []);
  useLayoutEffect(() => {
    const target = viewport.current;
    if (!target) return;
    const resize = () => {
      const style = getComputedStyle(target);
      const width =
        target.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      setSize((previous) =>
        previous.width === width &&
        previous.height === target.clientHeight &&
        previous.padding === padding
          ? previous
          : { width, height: target.clientHeight, padding },
      );
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    setHeights(new Map());
  }, [size.width]);
  useLayoutEffect(() => {
    const target = viewport.current;
    if (!target) return;
    const changedView = previousView.current !== viewKey;
    previousView.current = viewKey;
    let top = target.scrollTop;
    if (activeRow >= 0) {
      top = offsets[activeRow];
      anchor.current = { key: rows[activeRow].key, within: 0 };
      lockedScroll.current = top;
    } else if (changedView) {
      top = 0;
      anchor.current = rows[0] ? { key: rows[0].key, within: 0 } : null;
    } else if (anchor.current) {
      const index = rowKeys.get(anchor.current.key);
      if (index !== undefined) top = offsets[index] + anchor.current.within;
    }
    if (Math.abs(target.scrollTop - top) > 0.5) target.scrollTop = top;
    setScrollTop(target.scrollTop);
  }, [offsets, activeRow, size.height, viewKey, rows, rowKeys]);
  useEffect(() => {
    const target = viewport.current;
    if (!target || !active) return;
    const wheel = (event: WheelEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.vocabulary-detail'))
        event.preventDefault();
    };
    target.addEventListener('wheel', wheel, { passive: false });
    return () => target.removeEventListener('wheel', wheel);
  }, [active]);
  const deselect = () => {
    const id = active?.id;
    onSelect(null);
    requestAnimationFrame(() =>
      document.getElementById(`vocabulary-card-${id}`)?.focus({ preventScroll: true }),
    );
  };
  const range = visibleRows(offsets, scrollTop, size.height);
  const indices = new Set<number>();
  if (activeRow >= 0) indices.add(activeRow);
  else {
    for (let index = range.start; index < range.end; index++) indices.add(index);
    const focusedRow = focusedId ? rowIndices.get(focusedId) : undefined;
    if (focusedRow !== undefined) indices.add(focusedRow);
  }
  const totalHeight = (offsets.at(-1) ?? 0) + (active ? previewHeight + 14 : 0);
  return (
    <div
      ref={viewport}
      className={
        active
          ? 'dictionary-results-scroll vocabulary-browser selected'
          : 'dictionary-results-scroll vocabulary-browser'
      }
      onScroll={(event) => {
        const target = event.currentTarget;
        if (active) {
          target.scrollTop = lockedScroll.current;
          return;
        }
        const top = target.scrollTop;
        setScrollTop(top);
        const index = rowAt(offsets, top);
        if (rows[index]) anchor.current = { key: rows[index].key, within: top - offsets[index] };
      }}
      onFocusCapture={(event) => {
        const card = (event.target as Element).closest<HTMLButtonElement>('.vocabulary-card');
        if (card) {
          navigation.current = null;
          setFocusedId(card.id.slice('vocabulary-card-'.length));
        }
      }}
      onKeyDown={(event) => {
        if (event.target instanceof Element && event.target.closest('.vocabulary-detail')) return;
        if (active) {
          if (event.key === 'Escape') {
            event.preventDefault();
            deselect();
            return;
          }
          if (event.key === ' ' && (event.target as Element).closest('.vocabulary-card')) return;
          if (
            ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)
          )
            event.preventDefault();
          return;
        }
        const card = (event.target as Element).closest<HTMLButtonElement>('.vocabulary-card');
        if (!card || event.ctrlKey || event.metaKey || event.altKey) return;
        const index = itemIndices.get(
          navigation.current ?? card.id.slice('vocabulary-card-'.length),
        );
        if (index === undefined) return;
        const step = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -columns,
          ArrowDown: columns,
          Tab: event.shiftKey ? -1 : 1,
        }[event.key];
        if (step === undefined) return;
        const next = index + step;
        if (next < 0 || next >= items.length) return;
        event.preventDefault();
        const entry = items[next];
        navigation.current = entry.id;
        setFocusedId(entry.id);
        const targetRow = rowIndices.get(entry.id)!;
        const top = offsets[targetRow];
        if (top < scrollTop || top + 184 > scrollTop + size.height) {
          anchor.current = { key: rows[targetRow].key, within: 0 };
          viewport.current!.scrollTop = top;
          setScrollTop(top);
        }
        cancelAnimationFrame(focusFrame.current);
        focusFrame.current = requestAnimationFrame(() => {
          document.getElementById(`vocabulary-card-${entry.id}`)?.focus({ preventScroll: true });
          navigation.current = null;
        });
      }}
    >
      <div className="vocabulary-virtual-rows" style={{ height: totalHeight }}>
        {[...indices]
          .sort((a, b) => a - b)
          .map((index) => {
            const row = rows[index];
            return (
              <div
                className="vocabulary-virtual-row"
                key={row.key}
                style={{ transform: `translateY(${offsets[index]}px)` }}
              >
                <MeasuredRow rowKey={row.key} onHeight={measure}>
                  {row.kind === 'category' ? (
                    <h2 className="vocabulary-category-heading">
                      <span>{row.category || t('noCategory')}</span>
                      <span>{row.count.toLocaleString()}</span>
                    </h2>
                  ) : (
                    <div
                      className="dictionary-cards"
                      data-selected-row={index === activeRow}
                      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                    >
                      {row.entries.map((entry) => (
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
                                <ReadingText
                                  written={entry.written}
                                  reading={reading}
                                  compactRecognition
                                />
                              </span>
                            ))}
                          </span>
                          <span className="vocabulary-meanings">{entry.meanings.join(' / ')}</span>
                          <span className="vocabulary-sources">{entry.sources.join(' · ')}</span>
                          {entry.category && (
                            <span className="vocabulary-category">{entry.category}</span>
                          )}
                        </SelectableVocabularyCard>
                      ))}
                    </div>
                  )}
                </MeasuredRow>
                {active && index === activeRow && (
                  <div
                    className="vocabulary-virtual-preview"
                    style={
                      { '--vocabulary-preview-height': `${previewHeight}px` } as React.CSSProperties
                    }
                  >
                    <VocabularyDetail
                      key={active.id}
                      entry={active}
                      onEdit={() => onEdit(active)}
                      onDelete={() => onDelete(active)}
                      onClose={deselect}
                      onSelectKanji={onSelectKanji}
                    />
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
