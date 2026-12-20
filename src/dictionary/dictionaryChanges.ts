import type { DictionaryData, Vocabulary } from './models.ts';
const signatures = new WeakMap<Vocabulary, string>();
const signature = (entry: Vocabulary) => {
  let value = signatures.get(entry);
  if (value === undefined) {
    value = JSON.stringify(entry);
    signatures.set(entry, value);
  }
  return value;
};

/** Retain object identities for unchanged entries so derived caches survive individual edits. */
export function dictionaryChanges(previous: DictionaryData, next: DictionaryData) {
  const old = new Map(previous.entries.map((entry) => [entry.id, entry]));
  const put: Vocabulary[] = [];
  const entries = next.entries.map((entry) => {
    const before = old.get(entry.id);
    old.delete(entry.id);
    if (before && (before === entry || signature(before) === signature(entry))) return before;
    put.push(entry);
    return entry;
  });
  const remove = [...old.keys()];
  const metadataChanged =
    JSON.stringify([previous.sources, previous.categories]) !==
    JSON.stringify([next.sources, next.categories]);
  const orderChanged =
    entries.length !== previous.entries.length ||
    entries.some((entry, index) => entry.id !== previous.entries[index].id);
  return {
    put,
    remove,
    metadataChanged,
    orderChanged,
    data:
      !metadataChanged && !orderChanged && !put.length && !remove.length
        ? previous
        : { ...next, entries },
  };
}
