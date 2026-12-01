import { useEffect, useState } from 'react';
import { readTypingLayout, type TypingLayout } from '../typingLayout';

export function useTypingLayout() {
  const [typingLayout, setTypingLayout] = useState<TypingLayout>(() => {
    try {
      return readTypingLayout(localStorage);
    } catch {
      return 'romaji';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('kanso-typing-layout', typingLayout);
    } catch {
      /* The selected layout remains usable without preference storage. */
    }
  }, [typingLayout]);
  return { typingLayout, setTypingLayout };
}
