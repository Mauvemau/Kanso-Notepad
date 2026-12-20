import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useDictionaryText } from './text';
import { SORT_ORDERS, type SortOrder } from './vocabularySort';
import { SortIcon } from './DictionaryIcons';

export function VocabularySort({
  value,
  onChange,
}: {
  value: SortOrder;
  onChange: (value: SortOrder) => void;
}) {
  const t = useDictionaryText();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => {
    menu.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    if (!open || !menu.current || !trigger.current) return;
    const popup = menu.current;
    const position = () => {
      const box = trigger.current!.getBoundingClientRect();
      popup.style.left = `${Math.max(12, Math.min(box.right - popup.offsetWidth, innerWidth - popup.offsetWidth - 12))}px`;
      popup.style.top = `${Math.max(12, Math.min(box.bottom + 8, innerHeight - popup.offsetHeight - 12))}px`;
    };
    position();
    popup.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const scroll = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) menu.current?.hidePopover();
    };
    document.addEventListener('scroll', scroll, true);
    return () => document.removeEventListener('scroll', scroll, true);
  }, [open]);
  const labels = {
    newest: 'sortNewest',
    oldest: 'sortOldest',
    updated: 'sortUpdated',
    reading: 'sortReading',
    category: 'category',
  } as const;
  return (
    <div className="vocabulary-sort">
      <button
        type="button"
        ref={trigger}
        aria-haspopup="menu"
        aria-controls={id}
        aria-expanded={open}
        title={`${t('sort')}: ${t(labels[value])}`}
        onClick={() => menu.current?.togglePopover()}
      >
        <SortIcon />
        <span>{t('sort')}</span>
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={t('sort')}
        className="vocabulary-sort-menu"
        onToggle={(event) => setOpen(event.newState === 'open')}
        onKeyDown={(event) => {
          const buttons = [...(menu.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            const next =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? buttons.length - 1
                  : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) %
                    buttons.length;
            buttons[next]?.focus();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
          } else if (event.key === 'Tab') menu.current?.hidePopover();
        }}
      >
        {SORT_ORDERS.map((order) => (
          <button
            type="button"
            key={order}
            role="menuitemradio"
            aria-checked={value === order}
            tabIndex={value === order ? 0 : -1}
            title={order === 'reading' ? t('sortHint') : undefined}
            onClick={() => {
              onChange(order);
              close();
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              {value === order && <path d="m5 12 4 4L19 6" />}
            </svg>
            {t(labels[order])}
          </button>
        ))}
      </div>
    </div>
  );
}
