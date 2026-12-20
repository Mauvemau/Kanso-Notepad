import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Mode } from '../models';
import { DictionaryField } from './DictionaryField';
import { normalizeKana, type Conjugation, type Vocabulary, type WordKind } from './models';
import { useDictionaryText } from './text';
import { SourcePicker } from './SourcePicker';
import { CategoryPicker } from './CategoryPicker';
import { VocabularyTags, appendTag } from './VocabularyTags';
import { ReadingLegend, ReadingReferenceNote } from './ReadingColors';
import { ConjugationEditor } from './ConjugationEditor';
import {
  applyConjugationDraft,
  ConjugationDraftError,
  emptyConjugationDraft,
} from './conjugationDraft';
import { useLocalization } from '../i18n/Localization';
import { grammarOptions as wordGrammarOptions } from './wordGrammar';
import { findWrittenMatches } from './vocabularyMatching';
import { ToolbarIcon } from '../components/ToolbarIcon';
import editIcon from '../../assets/icons/material-symbols-rounded/edit.svg';

type Props = {
  entry: Vocabulary | null;
  entries: Vocabulary[];
  sources: string[];
  categories: string[];
  onCreateCategory: (name: string) => Promise<string>;
  onDeleteCategory: (name: string) => Promise<boolean>;
  initialSources?: string[];
  onCreateSource: (name: string) => Promise<string>;
  onDeleteSource: (name: string) => Promise<boolean>;
  mode: Mode;
  setMode: (mode: Mode) => void;
  onClose: () => void;
  onSave: (entry: Vocabulary) => Promise<void>;
  onEditExisting: (entry: Vocabulary) => void;
};

export function VocabularyForm({
  entry,
  entries,
  sources,
  categories,
  onCreateCategory,
  onDeleteCategory,
  initialSources = [],
  onCreateSource,
  onDeleteSource,
  mode,
  setMode,
  onClose,
  onSave,
  onEditExisting,
}: Props) {
  const t = useDictionaryText();
  const { t: translate } = useLocalization();
  const dialog = useRef<HTMLDialogElement>(null);
  const [written, setWritten] = useState(entry?.written ?? '');
  const [meanings, setMeanings] = useState(entry?.meanings ?? []);
  const [readings, setReadings] = useState(entry?.readings ?? []);
  const [meaningDraft, setMeaningDraft] = useState('');
  const [readingDraft, setReadingDraft] = useState('');
  const [conjugationDraft, setConjugationDraft] = useState(emptyConjugationDraft);
  const [kind, setKind] = useState<WordKind>(entry?.kind ?? 'word');
  const [grammar, setGrammar] = useState(entry?.grammar ?? '');
  const [conjugations, setConjugations] = useState<Conjugation[]>(entry?.conjugations ?? []);
  const [selectedSources, setSelectedSources] = useState(entry?.sources ?? initialSources);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [category, setCategory] = useState(entry?.category ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const existingMatches = useMemo(
    () => findWrittenMatches(entries, written, entry?.id),
    [entries, written, entry?.id],
  );
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    setSelectedSources((selected) => selected.filter((source) => sources.includes(source)));
  }, [sources]);
  useEffect(() => {
    setError('');
  }, [
    written,
    meanings,
    readings,
    meaningDraft,
    readingDraft,
    conjugationDraft,
    kind,
    grammar,
    conjugations,
    selectedSources,
    notes,
    category,
    mode,
  ]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving.current) return;
    const nextMeanings = appendTag(meanings, meaningDraft, (value) =>
      value.normalize('NFKC').toLowerCase(),
    );
    let nextReadings =
      kind === 'word' ? appendTag(readings, readingDraft, normalizeKana) : readings;
    let nextConjugations = conjugations;
    if (kind !== 'word') {
      try {
        const next = applyConjugationDraft(readings, conjugations, conjugationDraft, () =>
          crypto.randomUUID(),
        );
        nextReadings = next.readings;
        nextConjugations = next.forms;
      } catch (error) {
        setError(
          t(
            error instanceof ConjugationDraftError && error.reason === 'duplicate'
              ? 'duplicateFormReading'
              : 'completeFormReading',
          ),
        );
        return;
      }
    }
    if (!written.trim() || !nextMeanings.length || !nextReadings.length) {
      setError(t(kind === 'word' ? 'required' : 'requiredInflected'));
      return;
    }
    const duplicate = existingMatches.some((other) =>
      other.readings.some((reading) =>
        nextReadings.some((next) => normalizeKana(next) === normalizeKana(reading)),
      ),
    );
    if (duplicate) {
      setError(t('duplicate'));
      return;
    }
    if (
      kind !== 'word' &&
      nextConjugations.some((form) => !form.label.trim() || !form.written.trim())
    ) {
      setError(t('incompleteForm'));
      return;
    }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave({
        id: entry?.id ?? crypto.randomUUID(),
        written: written.trim(),
        meanings: nextMeanings,
        readings: nextReadings,
        kind,
        grammar: kind === 'word' ? '' : grammar,
        conjugations:
          kind === 'word'
            ? []
            : nextConjugations.map((form) => ({
                ...form,
                label: form.label.trim(),
                written: form.written.trim(),
                reading: form.reading.trim(),
              })),
        sources: selectedSources,
        category,
        notes: notes.trim(),
        createdAt: entry?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      });
      onClose();
    } catch {
      setError(t('saveError'));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  const grammarOptions = wordGrammarOptions[kind === 'verb' ? 'verb' : 'adjective'].filter(
    (option) => option !== '',
  );
  return (
    <dialog
      ref={dialog}
      className="dictionary-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving.current) onClose();
      }}
      onClose={onClose}
      aria-labelledby="vocabulary-form-title"
    >
      <form onSubmit={(event) => void submit(event)}>
        <header className="dictionary-dialog-header">
          <h2 id="vocabulary-form-title">{entry ? t('editWord') : t('add')}</h2>
          <button
            type="button"
            className={mode === 'kana' ? 'kanji-search-mode active' : 'kanji-search-mode'}
            aria-pressed={mode === 'kana'}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setMode(mode === 'kana' ? 'system' : 'kana')}
          >
            <span className={mode === 'kana' ? 'rail-dot on' : 'rail-dot'} aria-hidden="true" />
            {mode === 'kana' ? translate('あ Kana') : translate('A System')}
          </button>
        </header>
        <div className="dictionary-form-scroll">
          <fieldset disabled={busy} className="dictionary-form-fields">
            <div className="dictionary-form-columns">
              <div>
                <label htmlFor="word-kind">{t('kind')}</label>
                <select
                  id="word-kind"
                  value={kind}
                  onChange={(event) => {
                    setKind(event.target.value as WordKind);
                    setGrammar('');
                    setConjugationDraft(emptyConjugationDraft());
                  }}
                >
                  {(['word', 'verb', 'adjective'] as const).map((value) => (
                    <option value={value} key={value}>
                      {t(value)}
                    </option>
                  ))}
                </select>
              </div>
              {kind !== 'word' && (
                <div>
                  <label htmlFor="word-grammar">{t('grammar')}</label>
                  <select
                    id="word-grammar"
                    value={grammar}
                    onChange={(event) => setGrammar(event.target.value)}
                  >
                    <option value="">{t('unsure')}</option>
                    {grammarOptions.map((value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <label htmlFor="word-written">
              {t(kind === 'word' ? 'written' : 'dictionaryForm')}
            </label>
            <DictionaryField
              id="word-written"
              label={t(kind === 'word' ? 'written' : 'dictionaryForm')}
              value={written}
              onChange={setWritten}
              mode={mode}
              autoFocus
            />
            {!!existingMatches.length && (
              <aside className="vocabulary-existing-notice" aria-label={t('existingWrittenTitle')}>
                <div role="status">
                  <strong>{t('existingWrittenTitle')}</strong>
                  <p className="dictionary-hint">{t('existingWrittenHint')}</p>
                </div>
                <ul>
                  {existingMatches.map((existing) => (
                    <li key={existing.id}>
                      <div className="vocabulary-existing-summary">
                        <strong lang="ja">{existing.written}</strong>
                        <span lang="ja">{existing.readings.join('・')}</span>
                        <span className="dictionary-hint">{existing.meanings.join(' / ')}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`${t('editExistingVocabulary')}: ${existing.written} (${existing.readings.join('・')})`}
                        onClick={() => onEditExisting(existing)}
                      >
                        <ToolbarIcon src={editIcon} />
                        {t('editExistingVocabulary')}
                      </button>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            <div
              className={kind === 'word' ? 'dictionary-form-columns' : 'dictionary-meanings-only'}
            >
              <div>
                <label htmlFor="word-meanings">{t('meanings')}</label>
                <VocabularyTags
                  id="word-meanings"
                  label={t('meanings')}
                  values={meanings}
                  onChange={setMeanings}
                  draft={meaningDraft}
                  onDraftChange={setMeaningDraft}
                  normalize={(value) => value.normalize('NFKC').toLowerCase()}
                />
                <p className="dictionary-hint">{t('meaningsHint')}</p>
              </div>
              {kind === 'word' && (
                <div>
                  <label htmlFor="word-readings">
                    {t(kind === 'word' ? 'readings' : 'dictionaryReadings')}
                  </label>
                  <VocabularyTags
                    id="word-readings"
                    label={t(kind === 'word' ? 'readings' : 'dictionaryReadings')}
                    values={readings}
                    onChange={setReadings}
                    draft={readingDraft}
                    onDraftChange={setReadingDraft}
                    normalize={normalizeKana}
                    written={written}
                    mode={mode}
                  />
                  <p className="dictionary-hint">
                    {t(/^\p{Script=Han}$/u.test(written.trim()) ? 'singleHint' : 'readingsHint')}
                  </p>
                </div>
              )}
            </div>
            {kind !== 'word' && (
              <ConjugationEditor
                kind={kind}
                grammar={grammar}
                written={written}
                readings={readings}
                forms={conjugations}
                onChange={(nextReadings, nextForms) => {
                  setReadings(nextReadings);
                  setConjugations(nextForms);
                }}
                draft={conjugationDraft}
                setDraft={setConjugationDraft}
                mode={mode}
              />
            )}
            <ReadingLegend />
            <details className="dictionary-form-section">
              <summary>{t('categoriesAndSources')}</summary>
              <section>
                <h3>{t('category')}</h3>
                <p className="dictionary-hint">{t('categoryHint')}</p>
                <CategoryPicker
                  categories={categories}
                  value={category}
                  onChange={setCategory}
                  onCreate={onCreateCategory}
                  onDelete={onDeleteCategory}
                />
              </section>
              <section>
                <h3>{t('sources')}</h3>
                <p className="dictionary-hint">{t('sourceHint')}</p>
                <SourcePicker
                  sources={sources}
                  selected={selectedSources}
                  onChange={setSelectedSources}
                  onCreate={onCreateSource}
                  onDelete={onDeleteSource}
                  mode={mode}
                />
              </section>
            </details>
            <details className="dictionary-form-section">
              <summary>{t('extras')}</summary>
              <label htmlFor="word-notes">{t('notes')}</label>
              <textarea
                id="word-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </details>
            <ReadingReferenceNote />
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
            {busy ? t('saving') : t('save')}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
