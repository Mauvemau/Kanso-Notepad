import { useEffect, useState } from 'react';
import type { Mode } from '../models';
import type { Conjugation, WordKind } from './models';
import { DictionaryField } from './DictionaryField';
import { conjugationGroups, isFormCategory } from './conjugationForms';
import { ConjugationTable } from './ConjugationTable';
import {
  applyConjugationDraft,
  ConjugationDraftError,
  emptyConjugationDraft,
  type ConjugationDraft,
  type ReadingTarget,
} from './conjugationDraft';
import { useDictionaryText } from './text';

type Props = {
  kind: WordKind;
  grammar: string;
  written: string;
  readings: string[];
  forms: Conjugation[];
  onChange: (readings: string[], forms: Conjugation[]) => void;
  draft: ConjugationDraft;
  setDraft: (value: ConjugationDraft) => void;
  mode: Mode;
};
export function ConjugationEditor({
  kind,
  grammar,
  written,
  readings,
  forms,
  onChange,
  draft,
  setDraft,
  mode,
}: Props) {
  const t = useDictionaryText();
  const [error, setError] = useState('');
  const [showWritten, setShowWritten] = useState(false);
  useEffect(() => {
    setError('');
  }, [draft, readings, forms]);
  const add = () => {
    try {
      const next = applyConjugationDraft(readings, forms, draft, () => crypto.randomUUID());
      onChange(next.readings, next.forms);
      setError('');
      setDraft({ ...emptyConjugationDraft(), category: draft.category });
      setShowWritten(false);
      requestAnimationFrame(() => document.getElementById('conjugation-reading')?.focus());
    } catch (error) {
      setError(
        t(
          error instanceof ConjugationDraftError && error.reason === 'duplicate'
            ? 'duplicateFormReading'
            : 'completeFormReading',
        ),
      );
    }
  };
  const edit = (target: ReadingTarget) => {
    setError('');
    if (target.type === 'base') {
      setDraft({ ...emptyConjugationDraft(), reading: readings[target.index], target });
      setShowWritten(false);
    } else {
      const form = forms.find((item) => item.id === target.id);
      if (!form) return;
      setDraft({
        category: isFormCategory(form.category) ? form.category : 'customForm',
        reading: form.reading || form.written,
        written: form.written === form.reading ? '' : form.written,
        label: form.label,
        target,
      });
      setShowWritten(form.written !== form.reading);
    }
    requestAnimationFrame(() => document.getElementById('conjugation-reading')?.focus());
  };
  const remove = (target: ReadingTarget) => {
    if (target.type === 'base')
      onChange(
        readings.filter((_, index) => index !== target.index),
        forms,
      );
    else
      onChange(
        readings,
        forms.filter((form) => form.id !== target.id),
      );
    const editing = draft.target;
    const removedEditing =
      editing?.type === target.type &&
      (target.type === 'base'
        ? editing.type === 'base' && editing.index === target.index
        : editing.type === 'form' && editing.id === target.id);
    if (removedEditing) {
      setDraft(emptyConjugationDraft());
      setError('');
      setShowWritten(false);
    } else if (target.type === 'base' && editing?.type === 'base' && target.index < editing.index) {
      setDraft({ ...draft, target: { type: 'base', index: editing.index - 1 } });
    }
  };
  return (
    <section className="conjugation-editor">
      <h3>{t('readingsAndConjugations')}</h3>
      <p className="dictionary-hint">{t('conjugationComposerHint')}</p>
      <div
        className="conjugation-composer"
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
        <div className="conjugation-composer-main">
          <div>
            <label htmlFor="conjugation-reading">{t('reading')}</label>
            <DictionaryField
              id="conjugation-reading"
              label={t('reading')}
              value={draft.reading}
              onChange={(value) => setDraft({ ...draft, reading: value })}
              mode={mode}
              conversions={false}
            />
          </div>
          <div>
            <label htmlFor="conjugation-category">{t('tableForm')}</label>
            <select
              id="conjugation-category"
              value={draft.category}
              onChange={(event) => {
                setDraft({
                  ...draft,
                  category: event.target.value as ConjugationDraft['category'],
                });
                setError('');
              }}
            >
              {conjugationGroups(kind).map((group) => (
                <optgroup label={t(group.key)} key={group.key}>
                  {group.key === 'plainForms' && (
                    <option value="dictionaryForm">
                      {t(kind === 'verb' || grammar === 'iAdj' ? 'dictionaryNonPast' : 'baseForm')}
                    </option>
                  )}
                  {group.categories
                    .filter(
                      (category) =>
                        category !== 'plainNonPast' ||
                        (kind === 'adjective' && grammar !== 'iAdj') ||
                        forms.some((form) => form.category === 'plainNonPast') ||
                        draft.category === 'plainNonPast',
                    )
                    .map((category) => (
                      <option value={category} key={category}>
                        {t(category)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="dictionary-primary"
            disabled={!draft.reading.trim()}
            onClick={add}
          >
            {t(draft.target ? 'updateReading' : 'addTag')}
          </button>
        </div>
        {draft.category === 'customForm' && (
          <div>
            <label htmlFor="conjugation-label">{t('formName')}</label>
            <input
              id="conjugation-label"
              value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
            />
          </div>
        )}
        {draft.category !== 'dictionaryForm' && (
          <details
            open={showWritten}
            onToggle={(event) => setShowWritten(event.currentTarget.open)}
            className="conjugation-written-option"
          >
            <summary>{t('optionalWrittenForm')}</summary>
            <p className="dictionary-hint">{t('optionalWrittenHint')}</p>
            <DictionaryField
              id="conjugation-written"
              label={t('optionalWrittenForm')}
              value={draft.written}
              onChange={(value) => setDraft({ ...draft, written: value })}
              mode={mode}
            />
          </details>
        )}
        {draft.target && (
          <button
            type="button"
            className="conjugation-cancel-edit"
            onClick={() => {
              setDraft(emptyConjugationDraft());
              setError('');
              setShowWritten(false);
            }}
          >
            {t('cancelEditReading')}
          </button>
        )}
        {error && (
          <p className="dictionary-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <ConjugationTable
        written={written}
        readings={readings}
        forms={forms}
        kind={kind}
        grammar={grammar}
        onEdit={edit}
        onRemove={remove}
      />
    </section>
  );
}
