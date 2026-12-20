import type { Mode } from '../models';
import { DictionaryField } from './DictionaryField';
import { useDictionaryText } from './text';
import { ReadingText } from './ReadingColors';
import { ToolbarIcon } from '../components/ToolbarIcon';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';

type Props = {
  id: string;
  label: string;
  values: string[];
  draft: string;
  onDraftChange: (value: string) => void;
  onChange: (values: string[]) => void;
  normalize: (value: string) => string;
  mode?: Mode;
  written?: string;
};

export function appendTag(values: string[], draft: string, normalize: (value: string) => string) {
  const value = draft.trim();
  if (!value || values.some((item) => normalize(item) === normalize(value))) return values;
  return [...values, value];
}

export function VocabularyTags({
  id,
  label,
  values,
  draft,
  onDraftChange,
  onChange,
  normalize,
  mode,
  written,
}: Props) {
  const t = useDictionaryText();
  const add = () => {
    onChange(appendTag(values, draft, normalize));
    onDraftChange('');
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  };
  return (
    <div className="vocabulary-tags">
      <div
        className="vocabulary-tag-input"
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            !event.nativeEvent.isComposing &&
            event.nativeEvent.keyCode !== 229 &&
            event.target instanceof HTMLInputElement
          ) {
            event.preventDefault();
            add();
          }
        }}
      >
        {mode ? (
          <DictionaryField
            id={id}
            label={label}
            value={draft}
            onChange={onDraftChange}
            mode={mode}
            conversions={false}
          />
        ) : (
          <input
            id={id}
            aria-label={label}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
          />
        )}
        <button
          type="button"
          disabled={!draft.trim()}
          aria-label={`${t('addTag')} · ${label}`}
          title={t('addTag')}
          onClick={add}
        >
          +
        </button>
      </div>
      <ul className="vocabulary-tag-list" aria-label={label}>
        {values.map((value, index) => (
          <li key={`${index}-${value}`}>
            <span>
              {written === undefined ? (
                value
              ) : (
                <ReadingText written={written} reading={value} showRecognition />
              )}
            </span>
            <button
              type="button"
              aria-label={`${t('remove')} ${value}`}
              title={`${t('remove')} ${value}`}
              onClick={() => {
                onChange(values.filter((_, position) => position !== index));
                requestAnimationFrame(() => document.getElementById(id)?.focus());
              }}
            >
              <ToolbarIcon src={closeIcon} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
