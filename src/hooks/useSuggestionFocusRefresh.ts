import { useEffect } from 'react';

/** Recheck the current field after native prompts or backgrounding, without moving its caret. */
export function useSuggestionFocusRefresh(refresh: () => void) {
  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      if (document.visibilityState === 'hidden') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refresh);
    };
    const fieldFocus = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches('.editor, .filename')) schedule();
    };
    window.addEventListener('focus', schedule);
    window.addEventListener('pageshow', schedule);
    document.addEventListener('visibilitychange', schedule);
    document.addEventListener('focusin', fieldFocus);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('focus', schedule);
      window.removeEventListener('pageshow', schedule);
      document.removeEventListener('visibilitychange', schedule);
      document.removeEventListener('focusin', fieldFocus);
    };
  }, [refresh]);
}
