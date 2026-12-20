import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { FilterIcon } from './DictionaryIcons';
import { useDictionaryText } from './text';
import {
  emptyFilters,
  filterCount,
  type VocabularyFiltersValue,
  type ReadingFilter,
} from './vocabularyMatching';
import { WordTypeFilters } from './WordTypeFilters';

type Props = {
  sources: string[];
  categories: string[];
  value: VocabularyFiltersValue;
  onChange: (value: VocabularyFiltersValue) => void;
  readingStatus: 'loading' | 'ready' | 'error';
};
const readingLabels = {
  on: 'on',
  kun: 'kun',
  whole: 'wholeReading',
  mixed: 'mixedReading',
  unknown: 'readingTypeUnknown',
  kana: 'kanaOnly',
} as const;
const toggle = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

export function VocabularyFilters({ sources, categories, value, onChange, readingStatus }: Props) {
  const t = useDictionaryText();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties>({});
  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (!open || !popup.current || !trigger.current) return;
    popup.current.showPopover();
    const update = () => {
      const box = trigger.current!.getBoundingClientRect();
      const below = window.innerHeight - box.bottom - 16;
      const above = box.top - 16;
      const upwards = below < 280 && above > below;
      const width = Math.min(360, window.innerWidth - 24);
      setPosition({
        width,
        left: Math.max(12, Math.min(box.right - width, window.innerWidth - width - 12)),
        top: upwards ? undefined : box.bottom + 8,
        bottom: upwards ? window.innerHeight - box.top + 8 : undefined,
        maxHeight: Math.max(100, Math.min(560, upwards ? above : below)),
      });
    };
    update();
    const scroll = (event: Event) => {
      if (!popup.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('resize', update);
    document.addEventListener('scroll', scroll, true);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('scroll', scroll, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open, close]);
  const count = filterCount(value);
  return (
    <div
      className="dictionary-filter"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className={count ? 'active' : ''}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="vocabulary-filters"
        onClick={() => setOpen(!open)}
      >
        <FilterIcon />
        <span>
          {t('filter')}
          {count ? ` · ${count}` : ''}
        </span>
      </button>
      {open && (
        <div
          ref={popup}
          id="vocabulary-filters"
          className="dictionary-filter-popup"
          popover="manual"
          role="dialog"
          aria-label={t('filter')}
          style={position}
        >
          <header className="dictionary-row">
            <strong>{t('filter')}</strong>
            <button type="button" onClick={close}>
              <span aria-hidden="true">×</span> {t('close')}
            </button>
          </header>
          <p className="dictionary-hint">{t('filterHelp')}</p>
          <div className="vocabulary-filter-groups">
            <details className="category-filter-group">
              <summary>
                {t('categories')}
                {value.categories.length || value.withoutCategory
                  ? ` · ${value.categories.length + Number(value.withoutCategory)}`
                  : ''}
              </summary>
              <div className="vocabulary-filter-source-list">
                {categories.map((category) => (
                  <label key={category}>
                    <input
                      type="checkbox"
                      checked={value.categories.includes(category)}
                      onChange={() =>
                        onChange({ ...value, categories: toggle(value.categories, category) })
                      }
                    />
                    <span>{category}</span>
                  </label>
                ))}
                <label>
                  <input
                    type="checkbox"
                    checked={value.withoutCategory}
                    onChange={(e) => onChange({ ...value, withoutCategory: e.target.checked })}
                  />
                  <span>{t('noCategory')}</span>
                </label>
              </div>
            </details>
            <fieldset>
              <legend>{t('sources')}</legend>
              <div className="vocabulary-filter-source-list">
                {sources.map((source) => (
                  <label key={source}>
                    <input
                      type="checkbox"
                      checked={value.sources.includes(source)}
                      onChange={() =>
                        onChange({ ...value, sources: toggle(value.sources, source) })
                      }
                    />
                    <span>{source}</span>
                  </label>
                ))}
                <label>
                  <input
                    type="checkbox"
                    checked={value.withoutSource}
                    onChange={(e) => onChange({ ...value, withoutSource: e.target.checked })}
                  />
                  <span>{t('noSource')}</span>
                </label>
              </div>
            </fieldset>
            <WordTypeFilters value={value} onChange={onChange} />
            <fieldset>
              <legend>{t('readingType')}</legend>
              {readingStatus !== 'ready' && (
                <p role="status" className="dictionary-hint">
                  {t(readingStatus === 'loading' ? 'readingLoading' : 'readingUnavailable')}
                </p>
              )}
              {(['on', 'kun', 'whole', 'mixed', 'unknown', 'kana'] as ReadingFilter[]).map(
                (kind) => (
                  <label key={kind}>
                    <input
                      type="checkbox"
                      disabled={readingStatus !== 'ready'}
                      checked={value.readings.includes(kind)}
                      onChange={() =>
                        onChange({ ...value, readings: toggle(value.readings, kind) })
                      }
                    />
                    <span>{t(readingLabels[kind])}</span>
                  </label>
                ),
              )}
              <p className="dictionary-hint">{t('readingFilterHint')}</p>
            </fieldset>
          </div>
          <footer>
            <button type="button" disabled={!count} onClick={() => onChange(emptyFilters())}>
              {t('clearFilters')}
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
