import { normalizeKana, type Conjugation } from './models.ts';
import { formLabels, type FormCategory } from './conjugationForms.ts';

export type ReadingTarget = { type: 'base'; index: number } | { type: 'form'; id: string };
export type ConjugationDraft = {
  category: FormCategory | 'dictionaryForm';
  reading: string;
  written: string;
  label: string;
  target: ReadingTarget | null;
};
export const emptyConjugationDraft = (): ConjugationDraft => ({
  category: 'dictionaryForm',
  reading: '',
  written: '',
  label: '',
  target: null,
});
export class ConjugationDraftError extends Error {
  reason: 'incomplete' | 'duplicate';
  constructor(reason: 'incomplete' | 'duplicate') {
    super(reason);
    this.reason = reason;
  }
}

/** Used by both Add and Save, so a final typed value is never silently discarded. */
export function applyConjugationDraft(
  readings: string[],
  forms: Conjugation[],
  draft: ConjugationDraft,
  createId: () => string,
): { readings: string[]; forms: Conjugation[] } {
  const reading = draft.reading.trim();
  if (!reading) {
    if (
      draft.target ||
      (draft.category !== 'dictionaryForm' && draft.written.trim()) ||
      (draft.category === 'customForm' && draft.label.trim())
    )
      throw new ConjugationDraftError('incomplete');
    return { readings, forms };
  }
  const nextReadings = readings.filter(
    (_, index) => draft.target?.type !== 'base' || index !== draft.target.index,
  );
  const nextForms = forms.filter(
    (form) => draft.target?.type !== 'form' || form.id !== draft.target.id,
  );
  if (draft.category === 'dictionaryForm') {
    if (nextReadings.some((value) => normalizeKana(value) === normalizeKana(reading)))
      throw new ConjugationDraftError('duplicate');
    const index =
      draft.target?.type === 'base'
        ? Math.min(draft.target.index, nextReadings.length)
        : nextReadings.length;
    nextReadings.splice(index, 0, reading);
    return { readings: nextReadings, forms: nextForms };
  }
  const label = draft.category === 'customForm' ? draft.label.trim() : formLabels[draft.category];
  if (!label) throw new ConjugationDraftError('incomplete');
  const written = draft.written.trim() || reading;
  if (
    nextForms.some(
      (form) =>
        form.category === draft.category &&
        form.label === label &&
        form.written === written &&
        normalizeKana(form.reading) === normalizeKana(reading),
    )
  )
    throw new ConjugationDraftError('duplicate');
  const target = draft.target;
  const previous =
    target?.type === 'form' ? forms.find((form) => form.id === target.id) : undefined;
  const form: Conjugation = {
    id: previous?.id ?? createId(),
    category: draft.category,
    label,
    written,
    reading,
  };
  const index = previous ? forms.indexOf(previous) : nextForms.length;
  nextForms.splice(Math.min(index, nextForms.length), 0, form);
  return { readings: nextReadings, forms: nextForms };
}
