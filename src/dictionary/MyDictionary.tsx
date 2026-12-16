import { useEffect, useMemo, useRef, useState } from 'react';
import { LanguageSelector } from '../components/LanguageSelector';
import type { Mode } from '../models';
import { KanjiReference } from './KanjiReference';
import { VocabularyForm } from './VocabularyForm';
import { emptyDictionary, type DictionaryData, type Vocabulary } from './models';
import { loadDictionary, saveDictionary } from './store';
import { useDictionaryText } from './text';
import icon from '../../assets/kanso-mark.svg';
import { KansoToolNavigation } from '../components/KansoToolNavigation';
import { VocabularyFilters } from './VocabularyFilters';
import { VocabularySearch } from './VocabularySearch';
import {
  emptyFilters,
  matchesVocabularyText,
  matchesVocabularyFilters,
  vocabularyReadingTypes,
} from './vocabularyMatching';
import './dictionary.css';
import { ReadingReferenceProvider, ReadingText, useReadingReference } from './ReadingColors';
import { VocabularyDetail } from './VocabularyDetail';

export default function MyDictionary() {
  return (
    <ReadingReferenceProvider>
      <DictionaryWorkspace />
    </ReadingReferenceProvider>
  );
}

function DictionaryWorkspace() {
  const t = useDictionaryText();
  const [data, setData] = useState<DictionaryData>(emptyDictionary);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(emptyFilters);
  const reference = useReadingReference();
  const [kanjiOpen, setKanjiOpen] = useState(false);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<{ entry: Vocabulary | null } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('kana');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('kanso-theme');
    return saved === 'light' || saved === 'dark'
      ? saved
      : matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  });
  const writing = useRef(false);
  useEffect(() => {
    document.getElementById('site-loading')?.remove();
    document.documentElement.classList.remove('site-booting');
    document.documentElement.dataset.app = 'mydictionary';
    return () => {
      delete document.documentElement.dataset.app;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('kanso-theme', theme);
    } catch {
      /* Theme switching still works. */
    }
  }, [theme]);
  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    void loadDictionary()
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  useEffect(() => {
    const refresh = () => {
      if (!writing.current)
        void loadDictionary()
          .then(setData)
          .catch(() => {});
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const persist = async (update: (previous: DictionaryData) => DictionaryData) => {
    if (!ready || writing.current) throw new Error('Dictionary is not ready');
    writing.current = true;
    try {
      const next = await saveDictionary(update);
      setData(next);
      setError('');
      return next;
    } finally {
      writing.current = false;
    }
  };
  const saveEntry = async (entry: Vocabulary) => {
    await persist((previous) => {
      const sanitized = {
        ...entry,
        sources: entry.sources.filter((source) => previous.sources.includes(source)),
      };
      return {
        sources: previous.sources,
        entries: previous.entries.some((item) => item.id === entry.id)
          ? previous.entries.map((item) => (item.id === entry.id ? sanitized : item))
          : [sanitized, ...previous.entries],
      };
    });
    setSelected(entry.id);
  };
  const createSource = async (name: string): Promise<string> => {
    const updated = await persist((previous) => ({
      ...previous,
      sources: previous.sources.some(
        (source) => source.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
        ? previous.sources
        : [...previous.sources, name],
    }));
    return updated.sources.find(
      (source) => source.toLocaleLowerCase() === name.toLocaleLowerCase(),
    )!;
  };
  const deleteSource = async (name: string): Promise<boolean> => {
    if (!window.confirm(t('deleteSourceConfirm').replace('{source}', name))) return false;
    const latest = await loadDictionary();
    const count = latest.entries.filter((entry) => entry.sources.includes(name)).length;
    if (count && !window.confirm(t('deleteLinkedSource').replace('{count}', String(count))))
      return false;
    await persist((previous) => ({
      sources: previous.sources.filter((source) => source !== name),
      entries: previous.entries.map((entry) => ({
        ...entry,
        sources: entry.sources.filter((source) => source !== name),
      })),
    }));
    setFilters((previous) => ({
      ...previous,
      sources: previous.sources.filter((source) => source !== name),
    }));
    return true;
  };
  const deleteEntry = async (entry: Vocabulary) => {
    if (!window.confirm(t('deleteConfirm'))) return;
    try {
      await persist((previous) => ({
        ...previous,
        entries: previous.entries.filter((item) => item.id !== entry.id),
      }));
      setSelected(null);
    } catch {
      setError(t('saveError'));
    }
  };
  const readingTypes = useMemo(
    () =>
      reference.status === 'ready'
        ? new Map(data.entries.map((entry) => [entry.id, vocabularyReadingTypes(entry, reference)]))
        : new Map(),
    [data.entries, reference],
  );
  const visible = data.entries.filter(
    (entry) =>
      matchesVocabularyText(entry, query) &&
      matchesVocabularyFilters(entry, filters, readingTypes.get(entry.id)),
  );
  const waitingForReadings = filters.readings.length > 0 && reference.status !== 'ready';
  const current = data.entries.find((entry) => entry.id === selected);
  useEffect(() => {
    if (!selected || editor) return;
    const detail = document.getElementById('dictionary-vocabulary-detail');
    detail?.focus({ preventScroll: true });
    detail?.querySelector('header')?.scrollIntoView({ block: 'start' });
  }, [selected, editor]);

  return (
    <div className="dictionary-app">
      <header className="browser-brandbar dictionary-topbar">
        <img src={icon} alt="" />
        <span className="browser-wordmark dictionary-wordmark">
          <strong>Kanso</strong>
          <span>MyDictionary</span>
        </span>
        <KansoToolNavigation active="mydictionary" />
        <div className="dictionary-header-actions">
          <button
            type="button"
            aria-label={t(theme === 'dark' ? 'lightTheme' : 'darkTheme')}
            title={t(theme === 'dark' ? 'lightTheme' : 'darkTheme')}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <LanguageSelector />
        </div>
      </header>
      <main className={kanjiOpen ? 'dictionary-workspace kanji-open' : 'dictionary-workspace'}>
        <div className="dictionary-main-column">
          <section className="dictionary-library">
            <div className="dictionary-library-heading">
              <div>
                <span className="dictionary-eyebrow">MYDICTIONARY</span>
                <h1>{t('vocabulary')}</h1>
              </div>
              <button
                type="button"
                className="dictionary-primary"
                disabled={!ready}
                onClick={() => setEditor({ entry: null })}
              >
                + {t('add')}
              </button>
            </div>
            <div className="dictionary-search-tools">
              <VocabularySearch value={query} onChange={setQuery} />
              <VocabularyFilters
                sources={data.sources}
                value={filters}
                onChange={setFilters}
                readingStatus={reference.status}
              />
            </div>
            <p className="dictionary-hint vocabulary-search-hint">{t('vocabularySearchHint')}</p>
            {waitingForReadings && (
              <p role="status">
                {t(reference.status === 'error' ? 'readingUnavailable' : 'readingLoading')}
              </p>
            )}
            {error && (
              <p role="alert" className="dictionary-error">
                {error}
              </p>
            )}
            {!ready && (
              <p role={loadFailed ? 'alert' : 'status'}>
                {loadFailed ? t('loadError') : t('loading')}
                {loadFailed && (
                  <button type="button" onClick={() => setAttempt(attempt + 1)}>
                    {t('retry')}
                  </button>
                )}
              </p>
            )}
            {ready && !data.entries.length && (
              <div className="dictionary-empty">
                <span className="dictionary-empty-mark" aria-hidden="true">
                  言
                </span>
                <h2>{t('empty')}</h2>
                <p>{t('emptyText')}</p>
                <button
                  type="button"
                  className="dictionary-primary"
                  onClick={() => setEditor({ entry: null })}
                >
                  + {t('add')}
                </button>
              </div>
            )}
            {ready && !!data.entries.length && !visible.length && !waitingForReadings && (
              <p className="dictionary-muted">{t('noResults')}</p>
            )}
            <div className="dictionary-cards">
              {visible.map((entry) => (
                <button
                  type="button"
                  className={selected === entry.id ? 'vocabulary-card selected' : 'vocabulary-card'}
                  key={entry.id}
                  id={`vocabulary-card-${entry.id}`}
                  aria-expanded={selected === entry.id}
                  onClick={() => setSelected(selected === entry.id ? null : entry.id)}
                >
                  <span className="vocabulary-card-top">
                    <strong lang="ja">{entry.written}</strong>
                    <span className="dictionary-badge">{t(entry.kind)}</span>
                  </span>
                  <span className="vocabulary-readings" lang="ja">
                    {entry.readings.map((reading, index) => (
                      <span key={reading}>
                        {index > 0 && '・'}
                        <ReadingText written={entry.written} reading={reading} compactRecognition />
                      </span>
                    ))}
                  </span>
                  <span className="vocabulary-meanings">{entry.meanings.join(' / ')}</span>
                  <span className="vocabulary-sources">{entry.sources.join(' · ')}</span>
                </button>
              ))}
            </div>
            {current && (
              <VocabularyDetail
                key={current.id}
                entry={current}
                onEdit={() => setEditor({ entry: current })}
                onDelete={() => void deleteEntry(current)}
                onClose={() => {
                  setSelected(null);
                  document.getElementById(`vocabulary-card-${current.id}`)?.focus();
                }}
              />
            )}
            <p className="dictionary-storage">{t('storage')}</p>
          </section>
        </div>
        <div className="dictionary-side-area">
          <section
            className="dictionary-panel dictionary-recent"
            inert={kanjiOpen}
            aria-hidden={kanjiOpen}
          >
            <div className="dictionary-row">
              <h2>{t('recent')}</h2>
              <span className="dictionary-badge">{t('planned')}</span>
            </div>
            <p className="dictionary-muted">{t('recentText')}</p>
          </section>
          <KanjiReference
            open={kanjiOpen}
            onToggle={() => {
              setKanjiOpen(false);
              requestAnimationFrame(() =>
                document.getElementById('dictionary-kanji-trigger')?.focus(),
              );
            }}
            entries={data.entries}
            onSelectVocabulary={setSelected}
          />
          <aside className="dictionary-side-toolbar" aria-label={t('sideToolbar')}>
            <button
              id="dictionary-kanji-trigger"
              type="button"
              aria-label={t('kanji')}
              title={t('kanji')}
              aria-expanded={kanjiOpen}
              aria-controls="dictionary-kanji-panel"
              className={kanjiOpen ? 'active' : ''}
              onClick={() => setKanjiOpen(!kanjiOpen)}
            >
              漢
            </button>
          </aside>
        </div>
      </main>
      {editor && (
        <VocabularyForm
          entry={editor.entry}
          entries={data.entries}
          sources={data.sources}
          initialSources={filters.sources}
          onCreateSource={createSource}
          onDeleteSource={deleteSource}
          mode={mode}
          setMode={setMode}
          onSave={saveEntry}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}
