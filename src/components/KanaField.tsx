import { useRef, type KeyboardEvent } from 'react';
import { KanaInputEngine, isKanaInputKey } from '../inputEngine';
import type { Mode } from '../models';
type KanaFieldProps = {
  value: string;
  onChange: (value: string) => void;
  mode: Mode;
  katakana: boolean;
  multiline?: boolean;
  insertTabs?: boolean;
  className?: string;
  placeholder?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => void;
  onSelectionChange?: () => void;
  onCaretNavigation?: () => void;
  onWheel?: (event: globalThis.WheelEvent) => void;
  autoFocus?: boolean;
  onScroll?: (scrollTop: number, scrollLeft: number) => void;
  onElement?: (element: HTMLTextAreaElement | HTMLInputElement | null) => void;
};
export function KanaField({
  value,
  onChange,
  mode,
  katakana,
  multiline = true,
  insertTabs = false,
  className = '',
  placeholder,
  onKeyDown,
  onSelectionChange,
  onCaretNavigation,
  onWheel,
  autoFocus,
  onScroll,
  onElement,
}: KanaFieldProps) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const wheelHandler = useRef<((event: globalThis.WheelEvent) => void) | null>(null);
  const wheelCallback = useRef(onWheel);
  wheelCallback.current = onWheel;
  const engine = useRef(new KanaInputEngine());
  const replaceRange = (start: number, end: number, text: string) => {
    const el = ref.current;
    if (!el) return;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  };
  const handleKey = (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    onKeyDown?.(event);
    // Candidate acceptance runs first. Only unhandled editor Tabs insert text.
    if (
      insertTabs &&
      !event.defaultPrevented &&
      event.key === 'Tab' &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.nativeEvent.isComposing
    ) {
      const el = ref.current;
      if (el) {
        event.preventDefault();
        engine.current.reset();
        replaceRange(el.selectionStart ?? value.length, el.selectionEnd ?? value.length, '\t');
      }
      return;
    }
    if (
      !event.defaultPrevented &&
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
        'PageUp',
        'PageDown',
      ].includes(event.key)
    )
      onCaretNavigation?.();
    if (event.defaultPrevented && [' ', 'Tab', 'Enter'].includes(event.key)) engine.current.reset();
    if (
      event.defaultPrevented ||
      mode !== 'kana' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.nativeEvent.isComposing
    )
      return;
    const el = ref.current;
    if (event.key === 'Backspace' && el) {
      const edit = engine.current.backspace(el.selectionStart, el.selectionEnd);
      if (edit) {
        event.preventDefault();
        replaceRange(edit.start, edit.end, edit.text);
        return;
      }
    }
    if (isKanaInputKey(event.key)) {
      if (!el) return;
      event.preventDefault();
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? start;
      const edit = engine.current.type(event.key, start, end, katakana || event.shiftKey);
      replaceRange(edit.start, edit.end, edit.text);
      return;
    }
    engine.current.reset();
  };
  const props = {
    ref: (node: any) => {
      if (ref.current && wheelHandler.current)
        ref.current.removeEventListener('wheel', wheelHandler.current);
      ref.current = node;
      wheelHandler.current = null;
      if (node && wheelCallback.current) {
        wheelHandler.current = (event: globalThis.WheelEvent) => wheelCallback.current?.(event);
        node.addEventListener('wheel', wheelHandler.current, { passive: false });
      }
      if (onElement) onElement(node);
    },
    value,
    onChange: (e: any) => onChange(e.target.value),
    onKeyDown: handleKey,
    onSelect: () => onSelectionChange?.(),
    onPointerDown: () => onCaretNavigation?.(),
    onScroll: (e: any) => onScroll?.(e.currentTarget.scrollTop, e.currentTarget.scrollLeft),
    className,
    placeholder,
    autoFocus,
    autoCapitalize: 'off',
    autoCorrect: 'off',
    spellCheck: false,
  };
  return multiline ? <textarea {...props} /> : <input {...props} />;
}
