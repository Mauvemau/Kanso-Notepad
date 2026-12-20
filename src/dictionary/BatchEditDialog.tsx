import { useEffect, useRef, useState } from 'react';
import type { Vocabulary } from './models';
import { normalizeReading } from './models';
import {
  commonValues,
  commonForms,
  formKey,
  valueKey,
  BatchEditError,
  type BatchPatch,
} from './batchEditing';
import { VocabularyTags, appendTag } from './VocabularyTags';
import { CategoryPicker, type CategoryPickerProps } from './CategoryPicker';
import { SourcePicker } from './SourcePicker';
import { useDictionaryText } from './text';

type Props = {
  entries: Vocabulary[];
  sources: string[];
  categoryProps: Omit<CategoryPickerProps, 'value' | 'onChange'>;
  onCreateSource: (name: string) => Promise<string>;
  onDeleteSource: (name: string) => Promise<boolean>;
  onSave: (patch: BatchPatch) => Promise<void>;
  onClose: () => void;
};
export function BatchEditDialog({
  entries,
  sources,
  categoryProps,
  onCreateSource,
  onDeleteSource,
  onSave,
  onClose,
}: Props) {
  const t = useDictionaryText();
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = useRef({
    meanings: commonValues(entries, 'meanings'),
    readings: commonValues(entries, 'readings'),
    sources: commonValues(entries, 'sources'),
  }).current;
  const initialForms = useRef(commonForms(entries)).current;
  const [values, setValues] = useState(initial);
  const [drafts, setDrafts] = useState({ meanings: '', readings: '' });
  const [forms, setForms] = useState(initialForms);
  const [formDraft, setFormDraft] = useState({ label: '', written: '', reading: '' });
  const sameKind = entries.every(
    (entry) => entry.kind === entries[0].kind && entry.grammar === entries[0].grammar,
  );
  const sameNotes = entries.every((entry) => entry.notes === entries[0].notes);
  const sameCategory = entries.every(
    (entry) => (entry.category ?? '') === (entries[0].category ?? ''),
  );
  const [changeCategory, setChangeCategory] = useState(false);
  const [category, setCategory] = useState(sameCategory ? (entries[0].category ?? '') : '');
  const [changeNotes, setChangeNotes] = useState(false);
  const [notes, setNotes] = useState(sameNotes ? entries[0].notes : '');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    setError('');
  }, [values, drafts, forms, formDraft, category, notes, changeCategory, changeNotes]);
  const submit = async () => {
    if (saving.current) return;
    const lists = {} as BatchPatch['lists'];
    for (const field of ['meanings', 'readings', 'sources'] as const) {
      const next =
        field === 'sources'
          ? values[field]
          : appendTag(values[field], drafts[field], (value) => valueKey(field, value));
      lists[field] = {
        add: next.filter(
          (value) => !initial[field].some((old) => valueKey(field, old) === valueKey(field, value)),
        ),
        remove: initial[field].filter(
          (value) => !next.some((other) => valueKey(field, other) === valueKey(field, value)),
        ),
      };
    }
    let nextForms = forms;
    if (Object.values(formDraft).some((value) => value.trim())) {
      if (!formDraft.label.trim() || !formDraft.written.trim()) {
        setError(t('incompleteForm'));
        return;
      }
      nextForms = [
        ...forms,
        {
          ...formDraft,
          id: 'new',
          label: formDraft.label.trim(),
          written: formDraft.written.trim(),
          reading: formDraft.reading.trim(),
        },
      ];
    }
    saving.current = true;
    setBusy(true);
    try {
      await onSave({
        lists,
        forms: {
          add: nextForms.filter(
            (form) => !initialForms.some((old) => formKey(form) === formKey(old)),
          ),
          remove: initialForms
            .filter((form) => !nextForms.some((other) => formKey(form) === formKey(other)))
            .map(formKey),
        },
        ...(changeCategory && (sameCategory || category) ? { category } : {}),
        ...(changeNotes
          ? {
              notes: {
                mode: sameNotes ? ('replace' as const) : ('append' as const),
                text: notes.trim(),
              },
            }
          : {}),
      });
      onClose();
    } catch (error) {
      setError(
        t(
          error instanceof BatchEditError
            ? error.reason === 'required'
              ? 'batchRequired'
              : error.reason === 'duplicate'
                ? 'duplicate'
                : 'batchChanged'
            : 'saveError',
        ),
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return (
    <dialog
      ref={dialog}
      className="dictionary-dialog"
      aria-labelledby="batch-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving.current) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <header className="dictionary-dialog-header">
          <h2 id="batch-title">
            {t('batchEdit')} · {entries.length}
          </h2>
        </header>
        <div className="dictionary-form-scroll">
          <fieldset disabled={busy} className="dictionary-form-fields">
            <p className="dictionary-hint">{t('batchHint')}</p>
            {(['meanings', 'readings'] as const).map((field) => (
              <section key={field}>
                <h3>{t(field === 'readings' ? 'readings' : 'meanings')}</h3>
                <VocabularyTags
                  id={`batch-${field}`}
                  label={t(field === 'readings' ? 'readings' : 'meanings')}
                  values={values[field]}
                  draft={drafts[field]}
                  onChange={(next) => setValues({ ...values, [field]: next })}
                  onDraftChange={(value) => setDrafts({ ...drafts, [field]: value })}
                  normalize={(value) =>
                    field === 'readings' ? normalizeReading(value) : valueKey(field, value)
                  }
                  {...(field === 'readings' ? { mode: 'kana' as const } : {})}
                />
                <p className="dictionary-hint">
                  {t('individualValues')} ·{' '}
                  {
                    new Set(
                      entries
                        .flatMap((entry) => entry[field])
                        .filter(
                          (value) =>
                            !initial[field].some(
                              (common) => valueKey(field, common) === valueKey(field, value),
                            ),
                        ),
                    ).size
                  }
                </p>
              </section>
            ))}
            <details className="dictionary-form-section">
              <summary>{t('categoriesAndSources')}</summary>
              <section>
                <h3>{t('sources')}</h3>
                <SourcePicker
                  sources={sources}
                  allowDelete={false}
                  selected={values.sources}
                  onChange={(next) => setValues({ ...values, sources: next })}
                  onCreate={onCreateSource}
                  onDelete={onDeleteSource}
                  mode="system"
                />
                <p className="dictionary-hint">
                  {t('individualValues')} ·{' '}
                  {
                    new Set(
                      entries
                        .flatMap((entry) => entry.sources)
                        .filter((source) => !initial.sources.includes(source)),
                    ).size
                  }
                </p>
              </section>
              <section>
                <label className="batch-check">
                  <input
                    type="checkbox"
                    checked={changeCategory}
                    onChange={(e) => setChangeCategory(e.target.checked)}
                  />
                  {t('batchCategory')}
                </label>
                {changeCategory ? (
                  <CategoryPicker
                    {...categoryProps}
                    value={category}
                    onChange={setCategory}
                    allowClear={sameCategory}
                  />
                ) : (
                  <p className="dictionary-hint">
                    {sameCategory ? entries[0].category || t('noCategory') : t('individualValues')}
                  </p>
                )}
              </section>
            </details>
            <details className="dictionary-related-entries">
              <summary>{t('conjugations')}</summary>
              <p className="dictionary-hint">{t('batchFormsHint')}</p>
              <div className="vocabulary-detail-tags">
                {forms.map((form) => (
                  <span key={formKey(form)}>
                    {form.label}: {form.written} {form.reading}
                    <button
                      type="button"
                      aria-label={`${t('remove')} ${form.written}`}
                      onClick={() =>
                        setForms(forms.filter((item) => formKey(item) !== formKey(form)))
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              {sameKind && entries[0].kind !== 'word' && (
                <div
                  className="batch-form-add"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      if (formDraft.label.trim() && formDraft.written.trim()) {
                        setForms([...forms, { ...formDraft, id: crypto.randomUUID() }]);
                        setFormDraft({ label: '', written: '', reading: '' });
                      }
                    }
                  }}
                >
                  {(['label', 'written', 'reading'] as const).map((field) => (
                    <input
                      key={field}
                      aria-label={t(
                        field === 'label'
                          ? 'formName'
                          : field === 'written'
                            ? 'written'
                            : 'readings',
                      )}
                      placeholder={t(
                        field === 'label'
                          ? 'formName'
                          : field === 'written'
                            ? 'written'
                            : 'readings',
                      )}
                      value={formDraft[field]}
                      onChange={(e) => setFormDraft({ ...formDraft, [field]: e.target.value })}
                    />
                  ))}
                  <button
                    type="button"
                    disabled={!formDraft.label.trim() || !formDraft.written.trim()}
                    onClick={() => {
                      setForms([...forms, { ...formDraft, id: crypto.randomUUID() }]);
                      setFormDraft({ label: '', written: '', reading: '' });
                    }}
                  >
                    {t('addForm')}
                  </button>
                </div>
              )}
            </details>
            <details className="dictionary-form-section">
              <summary>{t('extras')}</summary>
              <section>
                <label className="batch-check">
                  <input
                    type="checkbox"
                    checked={changeNotes}
                    onChange={(e) => setChangeNotes(e.target.checked)}
                  />
                  {t(sameNotes ? 'batchNotes' : 'batchAppendNotes')}
                </label>
                {changeNotes && (
                  <textarea
                    aria-label={t('notes')}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                )}
              </section>
            </details>
            <p className="dictionary-hint">{t('batchIndividualHint')}</p>
          </fieldset>
        </div>
        {error && (
          <p role="alert" className="dictionary-error">
            {error}
          </p>
        )}
        <footer className="dictionary-dialog-footer">
          <button type="button" disabled={busy} onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="dictionary-primary" disabled={busy}>
            {t(busy ? 'saving' : 'applySelected')}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
