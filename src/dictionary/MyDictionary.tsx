import { useEffect, useMemo, useRef, useState } from 'react';
import { LanguageSelector } from '../components/LanguageSelector';
import type { Mode } from '../models';
import { KanjiReference, type KanjiRequest } from './KanjiReference';
import { VocabularyForm } from './VocabularyForm';
import { emptyDictionary, type DictionaryData, type Vocabulary } from './models';
import { loadDictionary, saveDictionary } from './store';
import { useDictionaryText } from './text';
import icon from '../../assets/kanso-mark.svg';
import { KansoToolNavigation } from '../components/KansoToolNavigation';
import { VocabularyFilters } from './VocabularyFilters';
import { VocabularySearch } from './VocabularySearch';
import { VocabularySort } from './DictionarySortControl';
import { readSortOrder, sortVocabulary, SORT_STORAGE_KEY } from './vocabularySort';
import {
  emptyFilters,
  matchesVocabularyText,
  matchesVocabularyFilters,
  vocabularyReadingTypes,
} from './vocabularyMatching';
import './dictionary.css';
import './dictionaryWorkspace.css';
import { ReadingReferenceProvider, useReadingReference } from './ReadingColors';
import { VocabularyBrowser } from './VocabularyBrowser';
import { DictionaryTransferDialog } from './DictionaryTransferDialog';
import { encodeDictionaryFile, ImportConfirmationRequired } from './dictionaryFile';
import { ToolbarIcon } from '../components/ToolbarIcon';
import settingsIcon from '../../assets/icons/material-symbols-rounded/settings.svg';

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
  const [sortOrder, setSortOrder] = useState(() => {
    try {
      return readSortOrder(localStorage);
    } catch {
      return 'newest' as const;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(SORT_STORAGE_KEY, sortOrder);
    } catch {
      /* Sorting remains available. */
    }
  }, [sortOrder]);
  const [filters, setFilters] = useState(emptyFilters);
  const reference = useReadingReference();
  const [kanjiOpen, setKanjiOpen] = useState(false);
  const [kanjiRequest, setKanjiRequest] = useState<KanjiRequest | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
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
  const exportDictionary = async () => {
    const latest = await loadDictionary();
    const content = encodeDictionaryFile(latest);
    const url = URL.createObjectURL(
      new Blob([content], { type: 'application/json;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `kanso-mydictionary-${new Date().toISOString().slice(0, 10)}.kwdi`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importDictionary = async (imported: DictionaryData, confirmed: boolean) => {
    let needsConfirmation = false;
    await persist((previous) => {
      // Check the actual stored contents inside the same transaction as replacement.
      if (previous.entries.length && !confirmed) {
        needsConfirmation = true;
        return previous;
      }
      return imported;
    });
    if (needsConfirmation) throw new ImportConfirmationRequired();
    setSelected(null);
    setQuery('');
    setFilters(emptyFilters());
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
  const visible = useMemo(
    () =>
      sortVocabulary(
        data.entries.filter(
          (entry) =>
            matchesVocabularyText(entry, query) &&
            matchesVocabularyFilters(entry, filters, readingTypes.get(entry.id)),
        ),
        sortOrder,
      ),
    [data.entries, query, filters, readingTypes, sortOrder],
  );
  const waitingForReadings = filters.readings.length > 0 && reference.status !== 'ready';

  return (
    <div className="dictionary-app">
      <header className="browser-brandbar dictionary-topbar">
        <img src={icon} alt="" />
        <span
          className="browser-wordmark dictionary-wordmark"
          role="img"
          aria-label="Kanso Dictionary"
        >
          <strong aria-hidden="true">Kanso</strong>
          <span aria-hidden="true">
            {[...'DICTIONARY'].map((letter, index) => (
              <span key={index}>{letter}</span>
            ))}
          </span>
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
            <div className="dictionary-library-tools">
              <div className="dictionary-library-heading">
                <div>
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
                <VocabularySort value={sortOrder} onChange={setSortOrder} />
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
            </div>
            <div className="dictionary-results">
              {ready && data.entries.length > 0 ? (
                <VocabularyBrowser
                  items={visible}
                  selected={selected}
                  onSelect={setSelected}
                  onEdit={(entry) => setEditor({ entry })}
                  onDelete={(entry) => void deleteEntry(entry)}
                  onSelectKanji={(character) => {
                    setKanjiRequest((previous) => ({
                      character,
                      revision: (previous?.revision ?? 0) + 1,
                    }));
                    setKanjiOpen(true);
                  }}
                />
              ) : (
                <div className="dictionary-results-scroll">
                  {ready && (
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
                </div>
              )}
              {ready && !!data.entries.length && !visible.length && !waitingForReadings && (
                <p className="dictionary-muted dictionary-no-results">{t('noResults')}</p>
              )}
            </div>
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
            request={kanjiRequest}
            onSelectVocabulary={(id) => {
              setQuery('');
              setFilters(emptyFilters());
              setSelected(id);
            }}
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
            <div className="dictionary-toolbar-settings">
              <span className="dictionary-toolbar-label">{t('settings')}</span>
              <button
                id="dictionary-transfer-trigger"
                type="button"
                disabled={!ready}
                className={transferOpen ? 'active' : ''}
                aria-label={t('dictionaryTransfer')}
                title={t('dictionaryTransfer')}
                aria-haspopup="dialog"
                onClick={() => setTransferOpen(true)}
              >
                <ToolbarIcon src={settingsIcon} />
              </button>
            </div>
          </aside>
        </div>
      </main>
      {transferOpen && (
        <DictionaryTransferDialog
          hasEntries={data.entries.length > 0}
          onExport={exportDictionary}
          onImport={importDictionary}
          onClose={() => {
            setTransferOpen(false);
            requestAnimationFrame(() =>
              document
                .getElementById('dictionary-transfer-trigger')
                ?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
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
