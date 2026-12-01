import { useEffect, useState } from 'react';
import { VIRTUAL_KANA_EVENT } from '../virtualKanaKey';

/** Observe modifier state without intercepting shortcuts or native typing. */
export function useKeyboardFeedback() {
  const [modifiers, setModifiers] = useState({ shift: false, katakana: false });
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const releases = new Map<string, ReturnType<typeof setTimeout>>();
    const update = (event: KeyboardEvent) => {
      if (VIRTUAL_KANA_EVENT in event) return;
      setModifiers({ shift: event.shiftKey, katakana: event.getModifierState('CapsLock') });
      clearTimeout(releases.get(event.code));
      if (event.type === 'keydown') setPressed((value) => new Set([...value, event.code]));
      else
        releases.set(
          event.code,
          setTimeout(() => {
            setPressed((value) => {
              const next = new Set(value);
              next.delete(event.code);
              return next;
            });
            releases.delete(event.code);
          }, 100),
        );
    };
    const clear = () => {
      for (const timer of releases.values()) clearTimeout(timer);
      releases.clear();
      setPressed(new Set());
      setModifiers((value) => ({ ...value, shift: false }));
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') clear();
    };
    window.addEventListener('keydown', update, true);
    window.addEventListener('keyup', update, true);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      for (const timer of releases.values()) clearTimeout(timer);
      window.removeEventListener('keydown', update, true);
      window.removeEventListener('keyup', update, true);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  return { ...modifiers, pressed };
}
