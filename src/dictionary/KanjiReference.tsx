import { useEffect, useMemo, useRef, useState } from 'react';
import { matchesReadings, type Vocabulary } from './models';
import { useDictionaryText } from './text';
import { KanjiBrowser } from './KanjiBrowser';
import { KanjiPagination } from './KanjiPagination';
import { DictionaryField } from './DictionaryField';
import type { Mode } from '../models';
import { useLocalization } from '../i18n/Localization';

import { loadKanjiReference, type KanjiReferenceData } from './referenceData';

const PAGE_SIZE = 120;
export type KanjiRequest = { character: string; revision: number };

type Reference = KanjiReferenceData;

type Props = {
  open: boolean;
  onToggle: () => void;
  entries: Vocabulary[];
  onSelectVocabulary: (id: string) => void;
  request?: KanjiRequest | null;
};

export function KanjiReference({ open, onToggle, entries, onSelectVocabulary, request }: Props) {
  const t = useDictionaryText();
  const { t: translate } = useLocalization();
  const [data, setData] = useState<Reference | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState<Mode>('system');
  const [page, setPage] = useState(1);
  const [pendingCharacter, setPendingCharacter] = useState<string | null>(null);
  useEffect(() => {
    if (!request) return;
    setQuery(request.character);
    setPage(1);
    setPendingCharacter(request.character);
  }, [request]);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) closeButton.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open || data) return;
    let cancelled = false;
    setFailed(false);
    void loadKanjiReference()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, data, attempt]);
  const matches = useMemo(() => {
    const value = query.trim();
    if (!value) return data?.entries ?? [];
    return (data?.entries ?? []).filter((entry) => {
      if (/[\p{Script=Han}]/u.test(value)) return value.includes(entry.character);
      if (/[ぁ-ゖァ-ヺ]/u.test(value)) return matchesReadings(entry, value);
      return entry.meanings.some((meaning) => meaning.toLowerCase().includes(value.toLowerCase()));
    });
  }, [data, query]);
  const usedCharacters = useMemo(() => {
    if (!open || !data) return new Set<string>();
    const supported = new Set(data?.entries.map((entry) => entry.character));
    const characters = new Set<string>();
    for (const entry of entries) {
      for (const character of entry.written) {
        if (supported.has(character)) characters.add(character);
      }
    }
    return characters;
  }, [entries, data, open]);
  const totalPages = Math.ceil(matches.length / PAGE_SIZE);
  const currentPage = Math.min(page, totalPages || 1);
  const pageItems = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <aside
      id="dictionary-kanji-panel"
      className="kanji-reference"
      aria-labelledby="dictionary-kanji-title"
      inert={!open}
      aria-hidden={!open}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.stopPropagation();
          onToggle();
        }
      }}
    >
      <header className="kanji-drawer-header">
        <h2 id="dictionary-kanji-title">{t('kanji')}</h2>
        <button ref={closeButton} type="button" className="kanji-drawer-close" onClick={onToggle}>
          <span aria-hidden="true">×</span> {t('close')}
        </button>
      </header>
      <div id="kanji-drawer-content" className="kanji-drawer-content">
        <div className="kanji-drawer-meta">
          <span>{data ? data.entries.length.toLocaleString() : '漢'}</span>
          <span>
            {t('usedKanji')} · {usedCharacters.size}
          </span>
        </div>
        <p className="dictionary-muted">{t('kanjiHelp')}</p>
        <label className="kanji-search-label" htmlFor="kanji-reference-search">
          {t('kanjiSearchLabel')}
        </label>
        <div className="kanji-search-controls">
          <DictionaryField
            id="kanji-reference-search"
            label={t('kanjiSearch')}
            placeholder="水 / すい、みず"
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            mode={searchMode}
            conversions={false}
          />
          <button
            type="button"
            className={searchMode === 'kana' ? 'kanji-search-mode active' : 'kanji-search-mode'}
            aria-label={t('kanjiSearchKana')}
            title={t('kanjiSearchKana')}
            aria-pressed={searchMode === 'kana'}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setSearchMode(searchMode === 'kana' ? 'system' : 'kana')}
          >
            <span
              className={searchMode === 'kana' ? 'rail-dot on' : 'rail-dot'}
              aria-hidden="true"
            />
            {searchMode === 'kana' ? translate('あ Kana') : translate('A System')}
          </button>
        </div>
        <p className="dictionary-hint kanji-search-hint">{t('kanjiSearchHint')}</p>
        {!data && !failed && <p role="status">{t('loading')}</p>}
        {failed && (
          <p role="alert">
            {t('dictionaryError')}{' '}
            <button type="button" onClick={() => setAttempt(attempt + 1)}>
              {t('retry')}
            </button>
          </p>
        )}
        {!!pageItems.length && (
          <KanjiBrowser
            key={currentPage + ':' + query}
            items={pageItems}
            usedCharacters={usedCharacters}
            words={entries}
            onSelectVocabulary={onSelectVocabulary}
            initialCharacter={pendingCharacter}
            onInitialHandled={() => setPendingCharacter(null)}
          />
        )}
        {data && !matches.length && <p>{t('noResults')}</p>}
        <footer className="kanji-drawer-footer">
          <KanjiPagination page={currentPage} total={totalPages} onChange={setPage} />
          <p className="dictionary-attribution">
            <a
              href="https://www.edrdg.org/wiki/KANJIDIC_Project.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('attribution')}
            </a>
          </p>
          {data && (
            <a
              className="dictionary-attribution"
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CC BY-SA 4.0 · {data.date}
            </a>
          )}
        </footer>
      </div>
    </aside>
  );
}
