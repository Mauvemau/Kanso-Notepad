import { useEffect, useRef, useState } from 'react';
import { KanaField } from '../components/KanaField';
import type { Mode } from '../models';
import { convertKana } from './converter';
import type { CandidatePath } from '../kanjiSuggestions';
import { useDictionaryText } from './text';
import { readInputBindings } from '../inputBindings';
import { isDictionaryAcceptanceKey } from './dictionaryInput';

type Props = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  mode: Mode;
  multiline?: boolean;
  placeholder?: string;
  conversions?: boolean;
  autoFocus?: boolean;
  label: string;
};

/** Shared kana input with field-local conversion candidates, including single-kana queries. */
export function DictionaryField({
  id,
  value,
  onChange,
  mode,
  multiline = false,
  placeholder,
  conversions = true,
  autoFocus,
  label,
}: Props) {
  const t = useDictionaryText();
  const element = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const composing = useRef(false);
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState(0);
  const [result, setResult] = useState<{
    start: number;
    end: number;
    text: string;
    items: CandidatePath[];
  } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | null>(null);
  useEffect(() => {
    setResult(null);
    setStatus(null);
    if (!focused || !conversions || mode !== 'kana' || value === dismissed) return;
    const input = element.current;
    if (!input || input.selectionStart !== input.selectionEnd) return;
    const end = input.selectionStart ?? caret;
    const reading = /[ぁ-ゖァ-ヺー]+$/u.exec(value.slice(0, end))?.[0];
    if (!reading) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setStatus('loading');
      void convertKana(reading)
        .then((items) => {
          if (!cancelled) {
            setStatus(null);
            setSelected(0);
            setResult(
              items.length ? { start: end - reading.length, end, text: value, items } : null,
            );
          }
        })
        .catch(() => {
          if (!cancelled) setStatus('error');
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, caret, focused, conversions, mode, dismissed]);

  const accept = (index: number) => {
    if (!result || result.text !== value) return;
    const candidate = result.items[index];
    if (!candidate) return;
    const next = value.slice(0, result.start) + candidate.text + value.slice(result.end);
    onChange(next);
    setResult(null);
    setDismissed(next);
    requestAnimationFrame(() => {
      element.current?.focus();
      const nextCaret = result.start + candidate.text.length;
      element.current?.setSelectionRange(nextCaret, nextCaret);
      setCaret(nextCaret);
    });
  };
  useEffect(() => {
    document.getElementById('dictionary-candidate-selected')?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  return (
    <div
      className="dictionary-field"
      onCompositionStartCapture={() => {
        composing.current = true;
      }}
      onCompositionEndCapture={() => {
        composing.current = false;
      }}
    >
      <KanaField
        id={id}
        value={value}
        onChange={onChange}
        mode={mode}
        katakana={false}
        multiline={multiline}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="dictionary-input"
        onElement={(input) => {
          element.current = input;
          input?.setAttribute('aria-label', label);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSelectionChange={() => setCaret(element.current?.selectionStart ?? 0)}
        onKeyDown={(event) => {
          if (
            !result ||
            result.text !== value ||
            !focused ||
            mode !== 'kana' ||
            !conversions ||
            composing.current ||
            event.nativeEvent.isComposing ||
            event.nativeEvent.keyCode === 229 ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.shiftKey
          )
            return;
          if (
            isDictionaryAcceptanceKey(
              event.nativeEvent,
              readInputBindings(localStorage).acceptSuggestion,
            )
          ) {
            event.preventDefault();
            event.stopPropagation();
            accept(selected);
            return;
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setSelected(
              (index) =>
                (index + (event.key === 'ArrowDown' ? 1 : -1) + result.items.length) %
                result.items.length,
            );
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setResult(null);
            setDismissed(value);
          }
        }}
      />
      {focused && status && (
        <p className="dictionary-hint" role="status">
          {t(status === 'loading' ? 'conversionLoading' : 'conversionError')}
        </p>
      )}
      {focused && result && (
        <div className="dictionary-candidates">
          {result.items.map((candidate, index) => (
            <button
              key={candidate.text}
              type="button"
              id={selected === index ? 'dictionary-candidate-selected' : undefined}
              className={selected === index ? 'selected' : ''}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => accept(index)}
            >
              {candidate.text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
