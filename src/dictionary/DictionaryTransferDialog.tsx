import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { DictionaryData } from './models';
import {
  decodeDictionaryFile,
  DictionaryFileError,
  ImportConfirmationRequired,
} from './dictionaryFile';
import { useDictionaryText } from './text';
import { ToolbarIcon } from '../components/ToolbarIcon';
import downloadIcon from '../../assets/icons/material-symbols-rounded/file_download.svg';
import uploadIcon from '../../assets/icons/material-symbols-rounded/file_upload.svg';
import './DictionaryTransferDialog.css';

type Props = {
  hasEntries: boolean;
  onExport: () => Promise<void>;
  onImport: (data: DictionaryData, overwriteConfirmed: boolean) => Promise<void>;
  onClose: () => void;
};
export function DictionaryTransferDialog({ hasEntries, onExport, onImport, onClose }: Props) {
  const t = useDictionaryText();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ name: string; data: DictionaryData } | null>(null);
  const [requireConfirmation, setRequireConfirmation] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || working.current) return;
    working.current = true;
    setBusy(true);
    setPending(null);
    setError('');
    setMessage('');
    setRequireConfirmation(false);
    try {
      if (!/\.kwdi$/i.test(file.name)) throw new DictionaryFileError('invalid');
      const data = decodeDictionaryFile(await file.text());
      setPending({ name: file.name, data });
    } catch (error) {
      setError(
        t(
          error instanceof DictionaryFileError && error.reason === 'version'
            ? 'kwdiVersionError'
            : 'kwdiInvalid',
        ),
      );
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const exportFile = async () => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await onExport();
      setMessage(t('dictionaryExported'));
    } catch {
      setError(t('dictionaryExportError'));
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const replace = async () => {
    if (!pending || working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await onImport(pending.data, hasEntries || requireConfirmation);
      setPending(null);
      setMessage(t('dictionaryImported'));
    } catch (error) {
      if (error instanceof ImportConfirmationRequired) setRequireConfirmation(true);
      else setError(t('dictionaryImportError'));
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const overwrites = hasEntries || requireConfirmation;
  return (
    <dialog
      ref={dialog}
      className="dictionary-transfer-dialog"
      aria-labelledby="dictionary-transfer-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!working.current) onClose();
      }}
      onClose={onClose}
    >
      <header className="dictionary-row">
        <h2 id="dictionary-transfer-title">{t('dictionaryTransfer')}</h2>
        <button type="button" disabled={busy} onClick={onClose}>
          <span aria-hidden="true">×</span> {t('close')}
        </button>
      </header>
      <div className="dictionary-transfer-body">
        <p className="dictionary-hint">{t('dictionaryTransferHint')}</p>
        <section className="dictionary-transfer-section">
          <h3>{t('exportDictionary')}</h3>
          <p className="dictionary-hint">{t('exportDictionaryHint')}</p>
          <button type="button" disabled={busy} onClick={() => void exportFile()}>
            <ToolbarIcon src={downloadIcon} />
            {t('exportDictionary')}
          </button>
        </section>
        <section className="dictionary-transfer-section">
          <h3>{t('importDictionary')}</h3>
          <p className="dictionary-hint">{t('importDictionaryHint')}</p>
          <input
            ref={input}
            type="file"
            accept=".kwdi"
            hidden
            aria-label={t('chooseDictionaryFile')}
            onChange={(event) => void readFile(event)}
          />
          <button type="button" disabled={busy} onClick={() => input.current?.click()}>
            <ToolbarIcon src={uploadIcon} />
            {t('chooseDictionaryFile')}
          </button>
          {pending && (
            <div className="dictionary-import-preview">
              <strong>{pending.name}</strong>
              <p>
                {t('dictionaryImportSummary')
                  .replace('{entries}', String(pending.data.entries.length))
                  .replace('{sources}', String(pending.data.sources.length))}
              </p>
              {overwrites && (
                <p className="dictionary-import-warning" role="alert">
                  {t('dictionaryOverwriteWarning')}
                </p>
              )}
              <div className="dictionary-transfer-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setPending(null);
                    setError('');
                    setRequireConfirmation(false);
                  }}
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  className={overwrites ? 'dictionary-delete' : 'dictionary-primary'}
                  disabled={busy}
                  onClick={() => void replace()}
                >
                  {t(overwrites ? 'replaceDictionary' : 'importDictionary')}
                </button>
              </div>
            </div>
          )}
        </section>
        {error && (
          <p className="dictionary-error" role="alert">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </dialog>
  );
}
