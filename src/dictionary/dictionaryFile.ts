import type { Conjugation, DictionaryData, Vocabulary } from './models.ts';
import { grammarOptions } from './wordGrammar.ts';

export class DictionaryFileError extends Error {
  reason: 'invalid' | 'version';
  constructor(reason: 'invalid' | 'version') {
    super(reason === 'version' ? 'Unsupported KWDI version' : 'Invalid KWDI dictionary');
    this.reason = reason;
  }
}
export class ImportConfirmationRequired extends Error {
  constructor() {
    super('Confirm replacement of the current dictionary');
  }
}

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const invalid = (): never => {
  throw new DictionaryFileError('invalid');
};
const text = (value: unknown, required = false): string => {
  if (typeof value !== 'string' || (required && !value.trim())) return invalid();
  return value;
};
const list = (value: unknown, required = false): string[] => {
  if (!Array.isArray(value) || (required && !value.length)) return invalid();
  const result = value.map((item) => text(item, true));
  if (new Set(result).size !== result.length) return invalid();
  return result;
};
const timestamp = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : invalid();

function conjugation(value: unknown): Conjugation {
  if (!record(value)) return invalid();
  return {
    id: text(value.id, true),
    label: text(value.label, true),
    written: text(value.written, true),
    reading: text(value.reading),
    ...(value.category === undefined ? {} : { category: text(value.category) }),
  };
}
function vocabulary(value: unknown, sources: Set<string>, categories: Set<string>): Vocabulary {
  if (
    !record(value) ||
    typeof value.kind !== 'string' ||
    !['word', 'verb', 'adjective'].includes(value.kind) ||
    !Array.isArray(value.conjugations)
  )
    return invalid();
  const kind = value.kind as Vocabulary['kind'];
  const grammar = text(value.grammar);
  const allowedGrammar: readonly string[] = kind === 'word' ? [''] : grammarOptions[kind];
  if (!allowedGrammar.includes(grammar)) return invalid();
  const forms = value.conjugations.map(conjugation);
  if (new Set(forms.map((form) => form.id)).size !== forms.length) return invalid();
  const linked = list(value.sources);
  if (linked.some((source) => !sources.has(source))) return invalid();
  const category = value.category === undefined ? undefined : text(value.category);
  if (category && !categories.has(category)) return invalid();
  return {
    id: text(value.id, true),
    written: text(value.written, true),
    meanings: list(value.meanings, true),
    readings: list(value.readings, true),
    kind,
    grammar,
    conjugations: forms,
    sources: linked,
    ...(category === undefined ? {} : { category }),
    notes: text(value.notes),
    createdAt: timestamp(value.createdAt),
    updatedAt: timestamp(value.updatedAt),
  };
}
function dictionary(value: unknown): DictionaryData {
  if (!record(value) || !Array.isArray(value.entries)) return invalid();
  const sources = list(value.sources);
  const sourceSet = new Set(sources);
  const categories = value.categories === undefined ? undefined : list(value.categories);
  const entries = value.entries.map((entry) => vocabulary(entry, sourceSet, new Set(categories)));
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) return invalid();
  return { entries, sources, ...(categories === undefined ? {} : { categories }) };
}

/** Versioned UTF-8 JSON; only user data is exported, never the bundled reference dictionaries. */
export function encodeDictionaryFile(data: DictionaryData): string {
  return JSON.stringify(
    {
      format: 'kwdi',
      version: 2,
      exportedAt: new Date().toISOString(),
      dictionary: dictionary(data),
    },
    null,
    2,
  );
}
export function decodeDictionaryFile(content: string): DictionaryData {
  let file: unknown;
  try {
    file = JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch {
    return invalid();
  }
  if (!record(file) || file.format !== 'kwdi') return invalid();
  if (file.version !== 1 && file.version !== 2) throw new DictionaryFileError('version');
  return dictionary(file.dictionary);
}
