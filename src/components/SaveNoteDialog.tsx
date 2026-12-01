import { useLocalization } from '../i18n/Localization';
import type { Dispatch, SetStateAction, KeyboardEvent, RefObject } from 'react';
import type { Mode } from '../models';
import { KanaField } from './KanaField';
import type { TypingLayout } from '../typingLayout';

export type SaveDialogState = {
  id: number;
  name: string;
  kind: 'save' | 'export';
  format: 'txt' | 'kwtxt';
};
type SaveNoteDialogProps = {
  saveDialog: SaveDialogState;
  setSaveDialog: Dispatch<SetStateAction<SaveDialogState | null>>;
  isDesktop: boolean;
  mode: Mode;
  setMode: Dispatch<SetStateAction<Mode>>;
  katakana: boolean;
  typingLayout: TypingLayout;
  filenameInput: RefObject<HTMLInputElement | null>;
  setCaretVersion: Dispatch<SetStateAction<number>>;
  handleFilenameKeyDown: (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => void;
  finishSave: () => Promise<void>;
};
export function SaveNoteDialog({
  saveDialog,
  setSaveDialog,
  isDesktop,
  mode,
  setMode,
  katakana,
  typingLayout,
  filenameInput,
  setCaretVersion,
  handleFilenameKeyDown,
  finishSave,
}: SaveNoteDialogProps) {
  const { t } = useLocalization();

  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setSaveDialog(null);
      }}
    >
      <section className="save-modal">
        <div className="modal-icon">文</div>
        <h2>
          {saveDialog.kind === 'export'
            ? t('Export your note')
            : isDesktop
              ? t('Save your note')
              : t('Save to this browser')}
        </h2>
        {saveDialog.kind === 'export' ? (
          <p>{t('Choose a filename and format to download to your computer.')}</p>
        ) : (
          <p>
            {isDesktop
              ? t('Choose a name. Add .txt for plain text or .kwtxt for a Kanso note.')
              : t('Saved locally in this browser as a Kanso note, preserving your readings.')}
          </p>
        )}
        <div className="filename-input-head">
          <label htmlFor="filename">{t('File name')}</label>
          <button
            type="button"
            className={`filename-mode-toggle ${mode === 'kana' ? 'active' : ''}`}
            title={t('Toggle kana/system input (Ctrl+Shift+Space)')}
            aria-label={t('Input mode: {0}', { '0': mode === 'kana' ? 'Kana' : t('System') })}
            aria-pressed={mode === 'kana'}
            onClick={() => setMode((value) => (value === 'kana' ? 'system' : 'kana'))}
          >
            <span className={`rail-dot ${mode === 'kana' ? 'on' : ''}`} />
            {mode === 'kana' ? t('あ Kana') : t('A System')}
          </button>
        </div>
        <KanaField
          id="filename"
          typingLayout={typingLayout}
          value={saveDialog.name}
          onChange={(name) => setSaveDialog((s) => (s ? { ...s, name } : s))}
          mode={mode}
          katakana={katakana}
          multiline={false}
          className="filename"
          placeholder={t('My Japanese notes')}
          autoFocus
          onElement={(el) => {
            filenameInput.current = el as HTMLInputElement | null;
          }}
          onSelectionChange={() => setCaretVersion((v) => v + 1)}
          onKeyDown={handleFilenameKeyDown}
        />
        {saveDialog.kind === 'export' && (
          <>
            <label htmlFor="export-format">{t('Format')}</label>
            <select
              id="export-format"
              className="filename format-select"
              value={saveDialog.format}
              onChange={(event) =>
                setSaveDialog((s) =>
                  s ? { ...s, format: event.target.value as 'txt' | 'kwtxt' } : s,
                )
              }
            >
              <option value="kwtxt">{t('Kanso note (.kwtxt)')}</option>
              <option value="txt">{t('Plain text (.txt)')}</option>
            </select>
            <p className="format-help">
              {t(
                'Kanso notes preserve your chosen furigana readings. Plain text exports only the text.',
              )}
            </p>
          </>
        )}
        <div className="modal-actions">
          <button className="secondary" onClick={() => setSaveDialog(null)}>
            {t('Cancel')}
          </button>
          <button className="primary" onClick={() => void finishSave()}>
            {saveDialog.kind === 'export'
              ? t('Download')
              : isDesktop
                ? t('Choose location…')
                : t('Save note')}
          </button>
        </div>
      </section>
    </div>
  );
}
