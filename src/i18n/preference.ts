export type Language = 'en' | 'es' | 'pt';

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'es' || value === 'pt';
}

/** Match regional variants such as es-MX or pt-PT to a supported UI language. */
export function detectLanguage(locale: string | undefined): Language {
  const base = locale?.replace('_', '-').split('-')[0].toLowerCase();
  return isLanguage(base) ? base : 'en';
}

export function readLanguagePreference(): Language | null {
  try {
    const saved = localStorage.getItem('kanso-language');
    return isLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function initialBrowserLanguage(locale: string | undefined, saved: unknown): Language {
  return isLanguage(saved) ? saved : detectLanguage(locale);
}
