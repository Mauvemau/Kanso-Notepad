import type { Conjugation, WordKind } from './models.ts';
import type { ReadingTarget } from './conjugationDraft.ts';

export type TableReading = { key: string; written: string; reading: string; target: ReadingTarget };
export const coreRows = [
  { label: 'nonPastAffirmative', plain: 'plainNonPast', polite: 'politeNonPast' },
  { label: 'nonPastNegative', plain: 'plainNegative', polite: 'politeNegative' },
  { label: 'pastAffirmative', plain: 'plainPast', polite: 'politePast' },
  { label: 'pastNegative', plain: 'plainPastNegative', polite: 'politePastNegative' },
] as const;
export function buildConjugationTable(
  written: string,
  readings: string[],
  forms: Conjugation[],
  kind: WordKind,
  grammar: string,
) {
  const base = readings.map((reading, index): TableReading => ({
    key: `base-${index}`,
    written,
    reading,
    target: { type: 'base', index },
  }));
  const values = (category: string) =>
    forms
      .filter((form) => form.category === category)
      .map((form) => ({
        key: form.id,
        written: form.written,
        reading: form.reading,
        target: { type: 'form' as const, id: form.id },
      }));
  // な-adjectives have a base stem; it is not silently turned into a copula form.
  const baseIsPlain = kind === 'verb' || (kind === 'adjective' && grammar === 'iAdj');
  const rows = coreRows.map((row) => ({
    ...row,
    plainValues: [
      ...(row.plain === 'plainNonPast' && baseIsPlain ? base : []),
      ...values(row.plain),
    ],
    politeValues: values(row.polite),
  }));
  const categories = new Set<string>(coreRows.flatMap((row) => [row.plain, row.polite]));
  return {
    base: baseIsPlain ? [] : base,
    rows,
    additional: forms.filter((form) => !form.category || !categories.has(form.category)),
  };
}
