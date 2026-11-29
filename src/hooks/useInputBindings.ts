import { useEffect, useState } from 'react';
import { DEFAULT_INPUT_BINDINGS, readInputBindings, type InputBindings } from '../inputBindings';

export function useInputBindings() {
  const [bindings, setBindings] = useState<InputBindings>(() => {
    try {
      return readInputBindings(localStorage);
    } catch {
      return { ...DEFAULT_INPUT_BINDINGS };
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('kanso-input-bindings', JSON.stringify(bindings));
    } catch {
      /* Bindings still work when preference storage is unavailable. */
    }
  }, [bindings]);
  return { bindings, setBindings };
}
