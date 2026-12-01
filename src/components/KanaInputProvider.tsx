import { createContext, useContext, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import type { VirtualKanaKey } from '../virtualKanaKey';

export type KanaFieldHandle = {
  readonly element: HTMLTextAreaElement | HTMLInputElement | null;
  press: (key: VirtualKanaKey) => void;
};
type Field = RefObject<KanaFieldHandle | null>;
type Controller = {
  register: (field: Field) => () => void;
  remember: (field: Field) => void;
  press: (key: VirtualKanaKey) => boolean;
};
const Context = createContext<Controller | null>(null);

/** Remember input fields rather than copying their text or selection into the keyboard. */
export function KanaInputProvider({ children }: { children: ReactNode }) {
  const fields = useRef(new Set<Field>());
  const recent = useRef<Field[]>([]);
  const controller = useMemo<Controller>(
    () => ({
      register(field) {
        fields.current.add(field);
        if (field.current?.element === document.activeElement)
          recent.current = [field, ...recent.current.filter((item) => item !== field)];
        return () => {
          fields.current.delete(field);
          recent.current = recent.current.filter((item) => item !== field);
        };
      },
      remember(field) {
        recent.current = [field, ...recent.current.filter((item) => item !== field)];
      },
      press(key) {
        const focused = [...fields.current].filter(
          (field) => field.current?.element === document.activeElement,
        );
        const ordered = [...focused, ...recent.current, ...fields.current];
        const field = ordered.find((item) => {
          const el = item.current?.element;
          return el?.isConnected && !el.disabled && !el.readOnly && el.getClientRects().length > 0;
        });
        const el = field?.current?.element;
        if (!el || !field?.current) return false;
        // Do not type through a dialog into a field behind it.
        const dialogs = [
          ...document.querySelectorAll('.overlay, dialog[open], [aria-modal="true"]'),
        ];
        if (dialogs.some((dialog) => !dialog.contains(el))) return false;
        field.current.press(key);
        return true;
      },
    }),
    [],
  );
  return <Context.Provider value={controller}>{children}</Context.Provider>;
}

export const useKanaInputController = () => useContext(Context);
