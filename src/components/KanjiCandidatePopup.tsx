import { mobileCandidatePosition } from '../mobileCandidatePosition';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { CandidatePath } from '../kanjiSuggestions';
import { useLocalization } from '../i18n/Localization';

export type CandidateAnchor = { left: number; top: number; lineHeight: number };

type Props = {
  mobile: boolean;
  acceptKeyLabel: string;
  anchor: CandidateAnchor;
  reading: string;
  items: CandidatePath[];
  selected: number;
  onSelect: (index: number) => void;
  onAccept: (index: number) => void;
};

/** Shared candidates; mobile placement follows the visible area above the soft keyboard. */
export function KanjiCandidatePopup({
  mobile,
  acceptKeyLabel,
  anchor,
  reading,
  items,
  selected,
  onSelect,
  onAccept,
}: Props) {
  const { t } = useLocalization();
  const popup = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [mobileStyle, setMobileStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => setExpanded(false), [reading, mobile]);
  useLayoutEffect(() => {
    if (selected >= 2) setExpanded(true);
  }, [selected]);
  useLayoutEffect(() => {
    if (!mobile || !popup.current) return;
    const element = popup.current;
    const update = () => {
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const app = element.closest('.window')!.getBoundingClientRect();
      setMobileStyle(
        mobileCandidatePosition(
          anchor,
          {
            left: viewportLeft,
            right: viewportLeft + viewportWidth,
            top: viewportTop,
            bottom: viewportTop + viewportHeight,
          },
          app,
          { height: element.getBoundingClientRect().height, scrollHeight: element.scrollHeight },
        ),
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [mobile, anchor, expanded, items.length]);
  useLayoutEffect(() => {
    const element = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!element || !list.current) return;
    if (!mobile) {
      element.scrollIntoView({ block: 'nearest' });
      return;
    }
    // Scroll only the choices, never the page or focused field on a phone.
    const row = element.getBoundingClientRect();
    const bounds = list.current.getBoundingClientRect();
    if (row.top < bounds.top) list.current.scrollTop -= bounds.top - row.top;
    else if (row.bottom > bounds.bottom) list.current.scrollTop += row.bottom - bounds.bottom;
  }, [selected, expanded, items, mobile]);
  const visibleItems = mobile && !expanded ? items.slice(0, 2) : items;
  return (
    <aside
      ref={popup}
      className="candidate-popup"
      style={mobile ? mobileStyle : { left: anchor.left, top: anchor.top }}
    >
      <div className="candidate-heading">
        <span className="candidate-reading">{reading}</span>
        {!mobile && (
          <span className="candidate-hint">
            {t('↑↓ choose · {0} accept suggestion · Esc close', { 0: acceptKeyLabel })}
          </span>
        )}
      </div>
      <div
        className="candidate-list"
        ref={list}
        role="listbox"
        aria-label={t('Kanji conversions for {0}', { 0: reading })}
      >
        {visibleItems.map((item, index) => (
          <button
            key={`${item.text}-${index}`}
            role="option"
            aria-selected={index === selected}
            className={`candidate-option ${index === selected ? 'selected' : ''}`}
            onPointerDown={(event) => {
              if (mobile) event.preventDefault();
            }}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onSelect(index)}
            onClick={() => onAccept(index)}
          >
            <span className="candidate-number">{index + 1}</span>
            <span>{item.text}</span>
            {!mobile && index === selected && <kbd>{acceptKeyLabel}</kbd>}
          </button>
        ))}
      </div>
      {mobile && items.length > 2 && (
        <button
          type="button"
          className="candidate-expand"
          aria-expanded={expanded}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t('Fewer suggestions') : t('More suggestions ({0})', { 0: items.length - 2 })}
          <span aria-hidden="true">{expanded ? '▴' : '▾'}</span>
        </button>
      )}
    </aside>
  );
}
