import { useEffect, useRef, type KeyboardEvent } from 'react';
import { KanaInputEngine, isKanaInputKey } from '../inputEngine';
import { jisEdit, jisOutput } from '../jisInput';
import type { TypingLayout } from '../typingLayout';
import type { Mode } from '../models';
import { useKanaInputController, type KanaFieldHandle } from './KanaInputProvider';
import { VIRTUAL_KANA_EVENT, virtualKeyFallback } from '../virtualKanaKey';
type KanaFieldProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  mode: Mode;
  katakana: boolean;
  typingLayout?: TypingLayout;
  multiline?: boolean;
  insertTabs?: boolean;
  className?: string;
  placeholder?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => void;
  onSelectionChange?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onCaretNavigation?: () => void;
  onWheel?: (event: globalThis.WheelEvent) => void;
  autoFocus?: boolean;
  onScroll?: (scrollTop: number, scrollLeft: number) => void;
  onElement?: (element: HTMLTextAreaElement | HTMLInputElement | null) => void;
};
export function KanaField({
  id,
  value,
  onChange,
  mode,
  katakana,
  typingLayout = 'romaji',
  multiline = true,
  insertTabs = false,
  className = '',
  placeholder,
  onKeyDown,
  onSelectionChange,
  onFocus,
  onBlur,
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
  const composing = useRef(false);
  const controller = useKanaInputController();
  const inputHandle = useRef<KanaFieldHandle | null>(null);
  useEffect(() => controller?.register(inputHandle), [controller]);
  useEffect(() => engine.current.reset(), [typingLayout, mode]);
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
      event.nativeEvent.isComposing ||
      event.key === 'Process'
    )
      return;
    const el = ref.current;
    if (typingLayout === 'jis') {
      engine.current.reset();
      // Let native Japanese mode-switch keys remain available to the OS.
      if (['ZenkakuHankaku', 'Hankaku', 'Zenkaku', 'KanjiMode'].includes(event.key)) return;
      const output = jisOutput(
        event.code,
        event.shiftKey,
        katakana || event.getModifierState('CapsLock'),
      );
      if (output !== null && el) {
        event.preventDefault();
        const edit = jisEdit(value, el.selectionStart, el.selectionEnd, output);
        replaceRange(edit.start, edit.end, edit.text);
      }
      return;
    }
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
      const edit = engine.current.type(
        event.key,
        start,
        end,
        katakana || event.getModifierState('CapsLock') || event.shiftKey,
      );
      replaceRange(edit.start, edit.end, edit.text);
      return;
    }
    engine.current.reset();
  };
  inputHandle.current = {
    get element() {
      return ref.current;
    },
    press(key) {
      const el = ref.current;
      if (!el || mode !== 'kana' || typingLayout !== 'jis' || composing.current) return;
      const start = el.selectionStart,
        end = el.selectionEnd;
      el.focus({ preventScroll: true });
      el.setSelectionRange(start, end);
      const event = new window.KeyboardEvent('keydown', {
        key: key.key,
        code: key.code,
        shiftKey: key.shift,
        modifierCapsLock: key.katakana,
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(event, VIRTUAL_KANA_EVENT, { value: true });
      el.dispatchEvent(event);
      if (!event.defaultPrevented) {
        const edit = virtualKeyFallback(value, start, end, key.code, multiline);
        if (edit) {
          engine.current.reset();
          replaceRange(edit.start, edit.end, edit.text);
        }
      }
    },
  };
  const props = {
    id,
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
    onFocus: () => {
      controller?.remember(inputHandle);
      onFocus?.();
    },
    onBlur,
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: () => {
      composing.current = false;
    },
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
