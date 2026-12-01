import { useEffect, useState } from 'react';
import {
  readFloatingKeyboard,
  type FloatingKeyboardPreferences,
  type KeyboardPosition,
} from '../floatingKeyboardState';

export function useFloatingKeyboard() {
  const [preferences, setPreferences] = useState<FloatingKeyboardPreferences>(() => {
    try {
      return readFloatingKeyboard(localStorage);
    } catch {
      return { open: false, position: null };
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('kanso-floating-keyboard', JSON.stringify(preferences));
    } catch {
      /* Position and visibility still work for this session. */
    }
  }, [preferences]);
  return {
    ...preferences,
    setOpen: (open: boolean) => setPreferences((value) => ({ ...value, open })),
    setPosition: (position: KeyboardPosition) =>
      setPreferences((value) => ({ ...value, position })),
  };
}
