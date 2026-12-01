import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  locales,
  translate,
  type Language,
  type LocalizedMessage,
  type MessageKey,
  type MessageValues,
} from './messages';
import english from '../../shared/locales/en.json';
import { initialBrowserLanguage, isLanguage, readLanguagePreference } from './preference';
import { browserLanguageUrl, browserPageLanguage, updateBrowserMetadata } from './browserPages';

type Localization = {
  language: Language;
  locale: string;
  setLanguage: (language: Language) => void;
  t: (input: MessageKey | LocalizedMessage, values?: MessageValues) => string;
  formatError: (error: unknown) => string;
};
const Context = createContext<Localization | null>(null);

export function LocalizationProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<Language>(() =>
    window.kanso
      ? 'en'
      : (browserPageLanguage(location.pathname, new URL(document.baseURI).pathname) ??
        initialBrowserLanguage(navigator.language, readLanguagePreference())),
  );
  const [ready, setReady] = useState(!window.kanso);
  useEffect(() => {
    const desktop = window.kanso;
    if (!desktop) return;
    let cancelled = false;
    // Electron resolves the saved preference or OS language before creating the window.
    void desktop
      .getLanguage()
      .then((value) => {
        if (!cancelled) {
          updateLanguage(isLanguage(value) ? value : 'en');
          setReady(true);
        }
      })
      .catch((error) => {
        console.error('Could not read the desktop UI language.', error);
        if (!cancelled) {
          updateLanguage(readLanguagePreference() ?? 'en');
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locales[language];
    if (!window.kanso) updateBrowserMetadata(language);
  }, [language, ready]);
  useEffect(() => {
    if (window.kanso) return;
    const onPopState = () => {
      const next = browserPageLanguage(location.pathname, new URL(document.baseURI).pathname);
      if (next) updateLanguage(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const setLanguage = (value: Language) => {
    if (!window.kanso) {
      const url = browserLanguageUrl(value);
      url.search = location.search;
      url.hash = location.hash;
      if (url.href !== location.href) history.pushState(null, '', url);
    }
    updateLanguage(value);
    // Only an explicit selection is saved: automatic defaults can follow the environment.
    try {
      localStorage.setItem('kanso-language', value);
    } catch {
      /* The UI can still switch languages. */
    }
    void window.kanso?.setLanguage(value).catch((error) => {
      console.error('Could not persist the desktop UI language.', error);
    });
  };
  const t: Localization['t'] = (input, values) => translate(language, input, values);
  const formatError = (error: unknown) => {
    const text = error instanceof Error ? error.message : String(error);
    return Object.hasOwn(english, text) ? t(text as MessageKey) : text;
  };
  if (!ready) return null;
  return (
    <Context.Provider value={{ language, locale: locales[language], setLanguage, t, formatError }}>
      {children}
    </Context.Provider>
  );
}

export function useLocalization() {
  const context = useContext(Context);
  if (!context) throw new Error('LocalizationProvider is missing.');
  return context;
}
