import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { useLocalization } from '../i18n/Localization';
import type { LocalizedMessage, MessageKey } from '../i18n/messages';

type Confirmation = { message: LocalizedMessage; action: MessageKey };
type PendingConfirmation = Confirmation & {
  resolve: (answer: boolean) => void;
  focus: HTMLElement | null;
};
const Context = createContext<((options: Confirmation) => Promise<boolean>) | null>(null);

/** App-owned confirmations keep action labels in the selected UI language. */
export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const { t } = useLocalization();
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const current = useRef<PendingConfirmation | null>(null);
  const confirm = (options: Confirmation) =>
    new Promise<boolean>((resolve) => {
      // A second request must not leave the previous promise unresolved.
      current.current?.resolve(false);
      current.current = {
        ...options,
        resolve,
        focus: document.activeElement as HTMLElement | null,
      };
      setPending(current.current);
    });
  const finish = (answer: boolean) => {
    const request = current.current;
    current.current = null;
    setPending(null);
    request?.resolve(answer);
    requestAnimationFrame(() => request?.focus?.isConnected && request.focus.focus());
  };
  return (
    <Context.Provider value={confirm}>
      {children}
      {pending && (
        <div
          className="overlay confirmation-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) finish(false);
          }}
        >
          <section
            className="save-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            aria-describedby="confirmation-description"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                finish(false);
              }
              if (event.key === 'Tab') {
                const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
                const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
                if (
                  (event.shiftKey && index === 0) ||
                  (!event.shiftKey && index === buttons.length - 1)
                ) {
                  event.preventDefault();
                  buttons[event.shiftKey ? buttons.length - 1 : 0]?.focus();
                }
              }
            }}
          >
            <h2 id="confirmation-title">{t(pending.action)}</h2>
            <p id="confirmation-description">{t(pending.message)}</p>
            <div className="modal-actions">
              <button autoFocus className="secondary" onClick={() => finish(false)}>
                {t('Cancel')}
              </button>
              <button className="browser-note-delete" onClick={() => finish(true)}>
                {t(pending.action)}
              </button>
            </div>
          </section>
        </div>
      )}
    </Context.Provider>
  );
}

export function useConfirmation() {
  const confirm = useContext(Context);
  if (!confirm) throw new Error('ConfirmationProvider is missing.');
  return confirm;
}
