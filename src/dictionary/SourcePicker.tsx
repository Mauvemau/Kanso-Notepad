import { useCallback, useEffect, useRef, useState } from 'react';
import type { Mode } from '../models';
import { DictionaryField } from './DictionaryField';
import { TrashIcon } from './DictionaryIcons';
import { useDictionaryText } from './text';
import { SourceDropdown } from './SourceDropdown';

type Props = {
  sources: string[];
  selected: string[];
  onChange: (sources: string[]) => void;
  onCreate: (name: string) => Promise<string>;
  onDelete: (name: string) => Promise<boolean>;
  mode: Mode;
  allowDelete?: boolean;
};

export function SourcePicker({
  sources,
  selected,
  onChange,
  onCreate,
  onDelete,
  mode,
  allowDelete = true,
}: Props) {
  const t = useDictionaryText();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setError('');
  }, [name, selected, sources]);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeDropdown = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const source = await onCreate(name.trim());
      onChange([...new Set([...selected, source])]);
      setName('');
      setCreating(false);
    } catch {
      setError(t('sourceError'));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (source: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (await onDelete(source)) onChange(selected.filter((item) => item !== source));
    } catch {
      setError(t('sourceError'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="source-picker" ref={root}>
      <div className="source-picker-controls">
        <button
          type="button"
          ref={trigger}
          className="source-picker-trigger"
          aria-expanded={open}
          aria-controls="source-picker-options"
          disabled={busy}
          onClick={() => setOpen(!open)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <span>{selected.length ? selected.join(', ') : t('chooseSources')}</span>
          <span aria-hidden="true">▾</span>
        </button>
        <button
          type="button"
          className="source-create-button"
          aria-label={t('createSource')}
          title={t('createSource')}
          disabled={busy}
          onClick={() => {
            setCreating(!creating);
            setOpen(false);
          }}
        >
          +
        </button>
      </div>
      {open && (
        <SourceDropdown anchor={trigger} onClose={closeDropdown}>
          {!sources.length && <p className="dictionary-muted">{t('noSource')}</p>}
          {sources.map((source) => (
            <div className="source-picker-option" key={source}>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(source)}
                  disabled={busy}
                  onChange={(event) =>
                    onChange(
                      event.target.checked
                        ? [...selected, source]
                        : selected.filter((item) => item !== source),
                    )
                  }
                />
                <span>{source}</span>
              </label>
              {allowDelete && (
                <button
                  type="button"
                  className="source-trash"
                  aria-label={`${t('deleteSource')} ${source}`}
                  title={`${t('deleteSource')} ${source}`}
                  disabled={busy}
                  onClick={() => void remove(source)}
                >
                  <TrashIcon />
                </button>
              )}
            </div>
          ))}
        </SourceDropdown>
      )}
      {creating && (
        <div
          className="source-create-form"
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.nativeEvent.isComposing &&
              event.target instanceof HTMLInputElement
            ) {
              event.preventDefault();
              void create();
            }
          }}
        >
          <DictionaryField
            label={t('sourceName')}
            placeholder={t('sourceName')}
            value={name}
            onChange={setName}
            mode={mode}
            autoFocus
          />
          <div className="dictionary-row">
            <button type="button" disabled={busy} onClick={() => setCreating(false)}>
              {t('cancel')}
            </button>
            <button type="button" disabled={busy || !name.trim()} onClick={() => void create()}>
              {t('createSource')}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="dictionary-error">
          {error}
        </p>
      )}
    </div>
  );
}
