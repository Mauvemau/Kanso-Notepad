import { useEffect, useRef, useState } from 'react';
import { FilterIcon } from './DictionaryIcons';
import { useDictionaryText } from './text';

export type SourceFilterValue = string | null | undefined;
type Props = {
  sources: string[];
  value: SourceFilterValue;
  onChange: (value: SourceFilterValue) => void;
};

export function SourceFilter({ sources, value, onChange }: Props) {
  const t = useDictionaryText();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!open) return;
    select.current?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div
      className="dictionary-filter"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
          root.current?.querySelector<HTMLButtonElement>('button')?.focus();
        }
      }}
    >
      <button
        type="button"
        className={value === undefined ? '' : 'active'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <FilterIcon />
        <span>
          {t('filter')}
          {value !== undefined ? ` · ${value ?? t('noSource')}` : ''}
        </span>
      </button>
      {open && (
        <div className="dictionary-filter-popup">
          <label htmlFor="dictionary-source-filter">{t('sources')}</label>
          <select
            id="dictionary-source-filter"
            ref={select}
            value={value === undefined ? 'all' : value === null ? 'none' : `source:${value}`}
            onChange={(event) => {
              const next = event.target.value;
              onChange(next === 'all' ? undefined : next === 'none' ? null : next.slice(7));
            }}
          >
            <option value="all">{t('all')}</option>
            <option value="none">{t('noSource')}</option>
            {sources.map((source) => (
              <option key={source} value={`source:${source}`}>
                {source}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
