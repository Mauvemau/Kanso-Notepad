import english from '../../shared/locales/en.json';
import spanish from '../../shared/locales/es.json';
import portuguese from '../../shared/locales/pt.json';

export type { Language } from './preference';
import type { Language } from './preference';
export type MessageKey = keyof typeof english;
export type MessageValues = Record<string, string | number>;
export type LocalizedMessage = { key: MessageKey; values?: MessageValues };
export const locales = { en: 'en-US', es: 'es-AR', pt: 'pt-BR' } as const;
export const catalogs = { en: english, es: spanish, pt: portuguese };

export function message(key: MessageKey, values?: MessageValues): LocalizedMessage {
  return { key, values };
}

export function translate(
  language: Language,
  input: MessageKey | LocalizedMessage,
  values?: MessageValues,
) {
  const entry = typeof input === 'string' ? message(input, values) : input;
  const template = catalogs[language][entry.key] ?? english[entry.key];
  return template.replace(/\{(\w+)\}/g, (placeholder, name) =>
    String(entry.values?.[name] ?? placeholder),
  );
}
