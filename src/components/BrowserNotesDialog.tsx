import { useEffect, useRef } from 'react';
import type { BrowserSavedDocument } from '../browserDocumentStore';
import { MAX_OPEN_TABS } from '../editorSettings';
import { useLocalization } from '../i18n/Localization';
import { decodeKwtxt } from '../noteFormat';

type Props = {
  notes: BrowserSavedDocument[];
  atTabLimit: boolean;
  canOpen: (note: BrowserSavedDocument) => boolean;
  onOpen: (note: BrowserSavedDocument) => void;
  onDelete: (note: BrowserSavedDocument) => void;
  onClose: () => void;
};

/** Keep the heading and footer visible while only the saved-note list scrolls. */
export function BrowserNotesDialog({
  notes,
  atTabLimit,
  canOpen,
  onOpen,
  onDelete,
  onClose,
}: Props) {
  const { t, locale } = useLocalization();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panel}
        className="save-modal library-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-title"
        aria-describedby="library-description"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
          }
          if (event.key !== 'Tab') return;
          const buttons =
            panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
          if (!buttons?.length) return;
          const first = buttons[0],
            last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <header className="library-header">
          <div className="modal-icon">文</div>
          <h2 id="library-title">{t('Open a saved note')}</h2>
          {atTabLimit && (
            <p>
              {t('You can open up to {0} tabs. Close a tab before opening another.', {
                0: MAX_OPEN_TABS,
              })}
            </p>
          )}
          <p id="library-description">
            {t(
              'These notes are stored in this browser on this device. Clearing browser site data can remove them; export a backup to keep a copy.',
            )}
          </p>
        </header>
        <div className="browser-note-list">
          {notes.length ? (
            notes.map((note) => {
              const preview = decodeKwtxt(note.content).text.replace(/\s+/g, ' ').trim();
              return (
                <div key={note.id} className="browser-note-row">
                  <button
                    className="browser-note"
                    disabled={!canOpen(note)}
                    onClick={() => onOpen(note)}
                  >
                    <span className="browser-note-title" title={note.name}>
                      {note.name}
                    </span>
                    <span className="browser-note-preview">{preview || t('Empty note')}</span>
                    <span className="browser-note-date">
                      {t('Updated')} {new Date(note.updatedAt).toLocaleString(locale)}
                    </span>
                  </button>
                  <button
                    className="browser-note-delete"
                    onClick={() => onDelete(note)}
                    aria-label={t('Delete {0}', { 0: note.name })}
                    title={t('Delete saved note')}
                  >
                    {t('Delete')}
                  </button>
                </div>
              );
            })
          ) : (
            <div className="empty-library">{t('No notes saved in this browser yet.')}</div>
          )}
        </div>
        <footer className="modal-actions">
          <button className="secondary" onClick={onClose}>
            {t('Close')}
          </button>
        </footer>
      </section>
    </div>
  );
}
