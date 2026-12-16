import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';

type Props = {
  anchor: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: ReactNode;
};

/** A top-layer dropdown escapes the form's scrolling clip without moving its content. */
export function SourceDropdown({ anchor, onClose, children }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const popup = menu.current;
    const trigger = anchor.current;
    if (!popup || !trigger) return;
    popup.showPopover();
    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const body = trigger.closest('.dictionary-form-scroll')?.getBoundingClientRect();
      const top = Math.max(8, body?.top ?? 8);
      const bottom = Math.min(window.innerHeight - 8, body?.bottom ?? window.innerHeight - 8);
      if (rect.bottom < top || rect.top > bottom) {
        onClose();
        return;
      }
      const below = Math.max(0, bottom - rect.bottom - 6);
      const above = Math.max(0, rect.top - top - 6);
      const upwards = below < 220 && above > below;
      const height = Math.min(220, upwards ? above : below);
      popup.style.width = `${Math.min(rect.width, window.innerWidth - 16)}px`;
      popup.style.maxHeight = `${height}px`;
      popup.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8))}px`;
      popup.style.top = `${upwards ? rect.top - 6 - popup.getBoundingClientRect().height : rect.bottom + 6}px`;
    };
    position();
    const scroll = (event: Event) => {
      if (!popup.contains(event.target as Node)) position();
    };
    const observer = new ResizeObserver(position);
    observer.observe(trigger);
    observer.observe(popup);
    const body = trigger.closest('.dictionary-form-scroll');
    if (body) observer.observe(body);
    window.addEventListener('resize', position);
    document.addEventListener('scroll', scroll, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      document.removeEventListener('scroll', scroll, true);
      if (popup.matches(':popover-open')) popup.hidePopover();
    };
  }, [anchor, onClose]);
  return (
    <div
      ref={menu}
      id="source-picker-options"
      className="source-picker-options"
      popover="manual"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose();
          anchor.current?.focus();
        }
      }}
    >
      {children}
    </div>
  );
}
