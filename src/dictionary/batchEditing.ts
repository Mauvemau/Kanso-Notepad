import {
  normalizeReading,
  type Conjugation,
  type DictionaryData,
  type Vocabulary,
} from './models.ts';

export type ListField = 'meanings' | 'readings' | 'sources';
export const valueKey = (field: ListField, value: string) =>
  field === 'readings' ? normalizeReading(value) : value.normalize('NFKC').toLocaleLowerCase();
export const formKey = (form: Conjugation) =>
  JSON.stringify([form.category ?? '', form.label, form.written, normalizeReading(form.reading)]);
export function commonValues(entries: readonly Vocabulary[], field: ListField): string[] {
  return (
    entries[0]?.[field].filter((value) =>
      entries.every((entry) =>
        entry[field].some((other) => valueKey(field, other) === valueKey(field, value)),
      ),
    ) ?? []
  );
}
export function commonForms(entries: readonly Vocabulary[]): Conjugation[] {
  return (
    entries[0]?.conjugations.filter((form) =>
      entries.every((entry) =>
        entry.conjugations.some((other) => formKey(other) === formKey(form)),
      ),
    ) ?? []
  );
}
export type BatchPatch = {
  lists: Record<ListField, { add: string[]; remove: string[] }>;
  category?: string;
  notes?: { mode: 'replace' | 'append'; text: string };
  forms: { add: Conjugation[]; remove: string[] };
};
export class BatchEditError extends Error {
  reason: 'required' | 'duplicate' | 'changed';
  constructor(reason: 'required' | 'duplicate' | 'changed') {
    super(reason);
    this.reason = reason;
  }
}
/** Apply deltas to the latest stored values. Never overwrite unrelated or differing fields. */
export function applyBatchEdit(
  data: DictionaryData,
  ids: ReadonlySet<string>,
  patch: BatchPatch,
  now: number,
): DictionaryData {
  const selected = data.entries.filter((entry) => ids.has(entry.id));
  if (selected.length !== ids.size || selected.length < 2) throw new BatchEditError('changed');
  for (const field of ['meanings', 'readings', 'sources'] as const) {
    const common = new Set(commonValues(selected, field).map((value) => valueKey(field, value)));
    if (patch.lists[field].remove.some((value) => !common.has(valueKey(field, value))))
      throw new BatchEditError('changed');
  }
  const sharedForms = new Set(commonForms(selected).map(formKey));
  if (patch.forms.remove.some((key) => !sharedForms.has(key))) throw new BatchEditError('changed');
  if (
    patch.forms.add.length &&
    !selected.every(
      (entry) => entry.kind === selected[0].kind && entry.grammar === selected[0].grammar,
    )
  )
    throw new BatchEditError('changed');
  if (
    patch.notes?.mode === 'replace' &&
    !selected.every((entry) => entry.notes === selected[0].notes)
  )
    throw new BatchEditError('changed');
  if (patch.category && !(data.categories ?? []).includes(patch.category))
    throw new BatchEditError('changed');
  if (
    patch.category === '' &&
    !selected.every((entry) => (entry.category ?? '') === (selected[0].category ?? ''))
  )
    throw new BatchEditError('changed');
  if (patch.lists.sources.add.some((source) => !data.sources.includes(source)))
    throw new BatchEditError('changed');
  const entries = data.entries.map((entry) => {
    if (!ids.has(entry.id)) return entry;
    const next = { ...entry };
    for (const field of ['meanings', 'readings', 'sources'] as const) {
      const remove = new Set(patch.lists[field].remove.map((value) => valueKey(field, value)));
      next[field] = entry[field].filter((value) => !remove.has(valueKey(field, value)));
      for (const value of patch.lists[field].add.map((value) => value.trim()).filter(Boolean))
        if (!next[field].some((other) => valueKey(field, other) === valueKey(field, value)))
          next[field].push(value);
    }
    if (!next.meanings.length || !next.readings.length) throw new BatchEditError('required');
    next.conjugations = entry.conjugations.filter(
      (form) => !patch.forms.remove.includes(formKey(form)),
    );
    for (const form of patch.forms.add) {
      if (entry.kind === 'word' || !form.label.trim() || !form.written.trim())
        throw new BatchEditError('changed');
      if (!next.conjugations.some((other) => formKey(other) === formKey(form)))
        next.conjugations.push({ ...form, id: crypto.randomUUID() });
    }
    if (patch.category !== undefined) next.category = patch.category;
    if (patch.notes)
      next.notes =
        patch.notes.mode === 'replace'
          ? patch.notes.text
          : [entry.notes, patch.notes.text].filter(Boolean).join('\n\n');
    if (JSON.stringify(next) !== JSON.stringify(entry)) next.updatedAt = now;
    return next;
  });
  // Reject newly introduced spelling/reading collisions; leave existing legacy pairs alone.
  const groups = new Map<string, number[]>();
  entries.forEach((entry, index) => {
    const key = entry.written.normalize('NFKC');
    const group = groups.get(key) ?? [];
    group.push(index);
    groups.set(key, group);
  });
  for (const group of groups.values())
    for (let left = 0; left < group.length; left++)
      for (let right = left + 1; right < group.length; right++) {
        const i = group[left],
          j = group[right];
        if (!ids.has(entries[i].id) && !ids.has(entries[j].id)) continue;
        const overlaps = (a: Vocabulary, b: Vocabulary) =>
          a.written.normalize('NFKC') === b.written.normalize('NFKC') &&
          a.readings.some((reading) =>
            b.readings.some((other) => normalizeReading(reading) === normalizeReading(other)),
          );
        if (overlaps(entries[i], entries[j]) && !overlaps(data.entries[i], data.entries[j]))
          throw new BatchEditError('duplicate');
      }
  return { ...data, entries };
}
