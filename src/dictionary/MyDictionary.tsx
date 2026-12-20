import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { LanguageSelector } from '../components/LanguageSelector';
import type { Mode } from '../models';
import { KanjiReference, type KanjiRequest } from './KanjiReference';
import { VocabularyForm } from './VocabularyForm';
import { BatchEditDialog } from './BatchEditDialog';
import { applyBatchEdit, type BatchPatch } from './batchEditing';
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
  matchesVocabularyTerms,
  vocabularySearchTerms,
  matchesVocabularyFilters,
} from './vocabularyMatching';
import { useVocabularyReadingTypes } from './useVocabularyReadingTypes';
import './dictionary.css';
import './dictionaryWorkspace.css';
import { ReadingReferenceProvider, useReadingReference } from './ReadingColors';
import { VocabularyBrowser } from './VocabularyBrowser';
import { DictionaryTransferDialog } from './DictionaryTransferDialog';
import { encodeDictionaryFile, ImportConfirmationRequired } from './dictionaryFile';
import { ToolbarIcon } from '../components/ToolbarIcon';
import settingsIcon from '../../assets/icons/material-symbols-rounded/settings.svg';
import selectAllIcon from '../../assets/icons/material-symbols-rounded/select_all.svg';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';
import editIcon from '../../assets/icons/material-symbols-rounded/edit.svg';
import deleteIcon from '../../assets/icons/material-symbols-rounded/delete.svg';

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
  const deferredQuery = useDeferredValue(query);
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
  const [selectionMode, setSelectionMode] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const categories = data.categories ?? [];
  const selectedEntries = useMemo(
    () => data.entries.filter((entry) => checked.has(entry.id)),
    [data.entries, checked],
  );
  const entryIds = useMemo(() => new Set(data.entries.map((entry) => entry.id)), [data.entries]);
  const endSelection = useCallback(() => {
    setSelectionMode(false);
    setChecked(new Set());
    setBatchOpen(false);
  }, []);
  useEffect(() => {
    if (!selectionMode || batchBusy) return;
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        document.querySelector('dialog[open], [popover]:popover-open')
      )
        return;
      event.preventDefault();
      endSelection();
      if (document.activeElement?.closest('.dictionary-selection-bar'))
        requestAnimationFrame(() =>
          document.getElementById('dictionary-select-trigger')?.focus({ preventScroll: true }),
        );
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [selectionMode, batchBusy, endSelection]);
  useEffect(() => {
    setChecked((previous) => new Set([...previous].filter((id) => entryIds.has(id))));
  }, [entryIds]);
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
    endSelection();
    setQuery('');
    setFilters(emptyFilters());
  };
  const saveEntry = async (entry: Vocabulary) => {
    await persist((previous) => {
      const sanitized = {
        ...entry,
        sources: entry.sources.filter((source) => previous.sources.includes(source)),
        category: (previous.categories ?? []).includes(entry.category ?? '') ? entry.category : '',
      };
      return {
        ...previous,
        entries: previous.entries.some((item) => item.id === entry.id)
          ? previous.entries.map((item) => (item.id === entry.id ? sanitized : item))
          : [sanitized, ...previous.entries],
      };
    });
    endSelection();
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
      ...previous,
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
  const createCategory = async (name: string) => {
    const normalized = name.trim();
    if (!normalized) throw new Error('Empty category');
    const updated = await persist((previous) => ({
      ...previous,
      categories: (previous.categories ?? []).some(
        (category) => category.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
      )
        ? previous.categories
        : [...(previous.categories ?? []), normalized],
    }));
    return updated.categories!.find(
      (category) => category.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
    )!;
  };
  const deleteCategory = async (name: string) => {
    const latest = await loadDictionary();
    const count = latest.entries.filter((entry) => entry.category === name).length;
    if (
      !window.confirm(
        t('deleteCategoryConfirm').replace('{category}', name).replace('{count}', String(count)),
      )
    )
      return false;
    await persist((previous) => ({
      ...previous,
      categories: (previous.categories ?? []).filter((category) => category !== name),
      entries: previous.entries.map((entry) =>
        entry.category === name ? { ...entry, category: '', updatedAt: Date.now() } : entry,
      ),
    }));
    setFilters((previous) => ({
      ...previous,
      categories: previous.categories.filter((category) => category !== name),
    }));
    return true;
  };
  const saveBatch = async (patch: BatchPatch) => {
    await persist((previous) => applyBatchEdit(previous, checked, patch, Date.now()));
    endSelection();
  };
  const deleteBatch = async () => {
    if (
      batchBusy ||
      selectedEntries.length < 1 ||
      !window.confirm(
        selectedEntries.length === 1
          ? t('deleteConfirm')
          : t('batchDeleteConfirm').replace('{count}', String(selectedEntries.length)),
      )
    )
      return;
    setBatchBusy(true);
    try {
      await persist((previous) => ({
        ...previous,
        entries: previous.entries.filter((entry) => !checked.has(entry.id)),
      }));
      endSelection();
    } catch {
      setError(t('saveError'));
    } finally {
      setBatchBusy(false);
    }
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
  const needsReadingTypes = filters.readings.length > 0;
  const { types: readingTypes, ready: readingTypesReady } = useVocabularyReadingTypes(
    data.entries,
    reference,
    needsReadingTypes && reference.status === 'ready',
  );
  const sorted = useMemo(() => sortVocabulary(data.entries, sortOrder), [data.entries, sortOrder]);
  const searchTerms = useMemo(() => vocabularySearchTerms(deferredQuery), [deferredQuery]);
  const visible = useMemo(
    () =>
      sorted.filter(
        (entry) =>
          matchesVocabularyTerms(entry, searchTerms) &&
          matchesVocabularyFilters(entry, filters, readingTypes.get(entry.id)),
      ),
    [sorted, searchTerms, filters, readingTypes],
  );
  const visibleIds = useMemo(() => new Set(visible.map((entry) => entry.id)), [visible]);
  const hiddenSelectedCount = selectedEntries.reduce(
    (count, entry) => count + Number(!visibleIds.has(entry.id)),
    0,
  );
  const waitingForReadings =
    needsReadingTypes && (reference.status !== 'ready' || !readingTypesReady);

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
          <section
            className={selectionMode ? 'dictionary-library selection-mode' : 'dictionary-library'}
          >
            <div className="dictionary-library-tools">
              <div className="dictionary-library-heading">
                <div>
                  <h1>{t('vocabulary')}</h1>
                </div>
                {!selectionMode && data.entries.length > 0 && (
                  <button
                    type="button"
                    className="dictionary-select-trigger"
                    id="dictionary-select-trigger"
                    title={t('selectionHint')}
                    onClick={() => {
                      setSelected(null);
                      setSelectionMode(true);
                    }}
                  >
                    {t('selectEntries')}
                  </button>
                )}
                <button
                  type="button"
                  className="dictionary-primary"
                  disabled={!ready}
                  onClick={() => {
                    endSelection();
                    setEditor({ entry: null });
                  }}
                >
                  + {t('add')}
                </button>
              </div>
              <div className="dictionary-search-tools">
                <VocabularySearch value={query} onChange={setQuery} />
                <VocabularySort value={sortOrder} onChange={setSortOrder} />
                <VocabularyFilters
                  sources={data.sources}
                  categories={categories}
                  value={filters}
                  onChange={setFilters}
                  readingStatus={reference.status}
                />
              </div>
              <p className="dictionary-hint vocabulary-search-hint">{t('vocabularySearchHint')}</p>
              {selectionMode && (
                <div
                  className="dictionary-selection-bar"
                  role="region"
                  aria-label={t('selectionMode')}
                >
                  <div className="dictionary-selection-controls">
                    <strong role="status">
                      {t('selectedCount').replace('{count}', String(selectedEntries.length))}
                    </strong>
                    <button
                      type="button"
                      disabled={
                        batchBusy ||
                        !visible.length ||
                        query !== deferredQuery ||
                        waitingForReadings
                      }
                      onClick={() =>
                        setChecked(
                          (previous) => new Set([...previous, ...visible.map((entry) => entry.id)]),
                        )
                      }
                    >
                      <ToolbarIcon src={selectAllIcon} />
                      {t('selectAllFiltered')}
                    </button>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => {
                        endSelection();
                        requestAnimationFrame(() =>
                          document
                            .getElementById('dictionary-select-trigger')
                            ?.focus({ preventScroll: true }),
                        );
                      }}
                    >
                      <ToolbarIcon src={closeIcon} />
                      {t('exitSelection')}
                    </button>
                  </div>
                  <div className="dictionary-batch-actions">
                    <button
                      type="button"
                      className="dictionary-primary"
                      disabled={batchBusy || !selectedEntries.length}
                      onClick={() =>
                        selectedEntries.length === 1
                          ? setEditor({ entry: selectedEntries[0] })
                          : setBatchOpen(true)
                      }
                    >
                      <ToolbarIcon src={editIcon} />
                      <span className="selection-action-label">
                        <span aria-hidden="true">{t('batchEdit')}</span>
                        <span>{t(selectedEntries.length === 1 ? 'edit' : 'batchEdit')}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="dictionary-danger"
                      disabled={batchBusy || !selectedEntries.length}
                      onClick={() => void deleteBatch()}
                    >
                      <ToolbarIcon src={deleteIcon} />
                      <span className="selection-action-label">
                        <span aria-hidden="true">{t('batchDelete')}</span>
                        <span>{t(selectedEntries.length === 1 ? 'delete' : 'batchDelete')}</span>
                      </span>
                    </button>
                  </div>
                  {hiddenSelectedCount > 0 && (
                    <span className="dictionary-hint">
                      {t('hiddenSelected').replace('{count}', String(hiddenSelectedCount))}
                    </span>
                  )}
                </div>
              )}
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
            <div
              className="dictionary-results"
              aria-busy={query !== deferredQuery || waitingForReadings}
            >
              {ready && data.entries.length > 0 ? (
                <VocabularyBrowser
                  byCategory={sortOrder === 'category'}
                  viewKey={JSON.stringify([sortOrder, deferredQuery, filters])}
                  items={visible}
                  selected={selected}
                  onSelect={setSelected}
                  selectionMode={selectionMode}
                  checked={checked}
                  onToggleChecked={(id) => {
                    setSelected(null);
                    const next = new Set(checked);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    setChecked(next);
                    setSelectionMode(next.size > 0);
                  }}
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
              endSelection();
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
          key={editor.entry?.id ?? 'new'}
          entry={editor.entry}
          entries={data.entries}
          sources={data.sources}
          categories={categories}
          onCreateCategory={createCategory}
          onDeleteCategory={deleteCategory}
          initialSources={filters.sources}
          onCreateSource={createSource}
          onDeleteSource={deleteSource}
          mode={mode}
          setMode={setMode}
          onSave={saveEntry}
          onEditExisting={(entry) => setEditor({ entry })}
          onClose={() => setEditor(null)}
        />
      )}
      {batchOpen && selectedEntries.length > 1 && (
        <BatchEditDialog
          entries={selectedEntries}
          sources={data.sources}
          categoryProps={{ categories, onCreate: createCategory, onDelete: deleteCategory }}
          onCreateSource={createSource}
          onDeleteSource={deleteSource}
          onSave={saveBatch}
          onClose={() => setBatchOpen(false)}
        />
      )}
    </div>
  );
}
