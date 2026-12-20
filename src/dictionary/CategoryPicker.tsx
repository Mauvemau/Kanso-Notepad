import { useEffect, useState } from 'react';
import { TrashIcon } from './DictionaryIcons';
import { useDictionaryText } from './text';

export type CategoryPickerProps = {
  categories: string[];
  value: string;
  onChange: (value: string) => void;
  onCreate: (name: string) => Promise<string>;
  onDelete: (name: string) => Promise<boolean>;
  allowClear?: boolean;
};
export function CategoryPicker({
  categories,
  value,
  onChange,
  onCreate,
  onDelete,
  allowClear = true,
}: CategoryPickerProps) {
  const t = useDictionaryText();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (value && !categories.includes(value)) onChange('');
  }, [value, categories, onChange]);
  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      onChange(await onCreate(name.trim()));
      setName('');
      setCreating(false);
    } catch {
      setError(t('saveError'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="category-picker">
      <div className="category-picker-controls">
        <select
          aria-label={t('category')}
          value={value}
          disabled={busy}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="" disabled={!allowClear}>
            {t('noCategory')}
          </option>
          {categories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy}
          aria-label={t('createCategory')}
          title={t('createCategory')}
          onClick={() => setCreating(!creating)}
        >
          +
        </button>
        {value && (
          <button
            type="button"
            disabled={busy}
            aria-label={t('deleteCategory')}
            title={t('deleteCategory')}
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                if (await onDelete(value)) onChange('');
              } catch {
                setError(t('saveError'));
              } finally {
                setBusy(false);
              }
            }}
          >
            <TrashIcon />
          </button>
        )}
      </div>
      {creating && (
        <div
          className="category-create"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void create();
            }
          }}
        >
          <input
            aria-label={t('categoryName')}
            placeholder={t('categoryName')}
            value={name}
            autoFocus
            disabled={busy}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
          />
          <button type="button" disabled={busy || !name.trim()} onClick={() => void create()}>
            {t('createCategory')}
          </button>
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
