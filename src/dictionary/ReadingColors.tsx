import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadKanjiReference, loadWholeWordReadings, loadVocabularyReadings } from './referenceData';
import { recognizesReading } from './readingRecognition';
import type { KanjiEntry } from './models';
import type { ReadingKind } from './readingClassification';
import { cachedReadingParts } from './readingCache';
import { useDictionaryText } from './text';

type Reference = {
  kanji: Map<string, KanjiEntry>;
  wholeWords: Record<string, string[]>;
  status: 'loading' | 'ready' | 'error';
};
const Context = createContext<Reference>({ kanji: new Map(), wholeWords: {}, status: 'loading' });

export function useReadingReference() {
  return useContext(Context);
}

export function ReadingReferenceProvider({ children }: { children: ReactNode }) {
  const [reference, setReference] = useState<Reference>({
    kanji: new Map(),
    wholeWords: {},
    status: 'loading',
  });
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadKanjiReference(), loadWholeWordReadings()])
      .then(([data, whole]) => {
        if (!cancelled)
          setReference({
            kanji: new Map(data.entries.map((entry) => [entry.character, entry])),
            wholeWords: whole.entries,
            status: 'ready',
          });
      })
      .catch(() => {
        if (!cancelled) setReference({ kanji: new Map(), wholeWords: {}, status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return <Context.Provider value={reference}>{children}</Context.Provider>;
}

const labelKey = {
  on: 'on',
  kun: 'kun',
  whole: 'wholeReading',
  unknown: 'unclassifiedReading',
  kana: 'kanaPart',
} as const;

function ReadingRecognition({
  written,
  reading,
  unclassified,
  children,
  compact = false,
}: {
  written: string;
  reading: string;
  unclassified: boolean;
  children: ReactNode;
  compact?: boolean;
}) {
  const t = useDictionaryText();
  const spelling = written.normalize('NFKC').trim();
  const reference = useReadingReference();
  const [lookup, setLookup] = useState<{
    spelling: string;
    status: 'ready' | 'error';
    entries: Record<string, string[]>;
  } | null>(null);
  useEffect(() => {
    if (!spelling) return;
    let cancelled = false;
    void loadVocabularyReadings(spelling)
      .then((data) => {
        if (!cancelled) setLookup({ spelling, status: 'ready', entries: data.entries });
      })
      .catch(() => {
        if (!cancelled) setLookup({ spelling, status: 'error', entries: {} });
      });
    return () => {
      cancelled = true;
    };
  }, [spelling]);
  if (!spelling || !reading.trim()) return <span className="classified-reading">{children}</span>;
  const vocabulary = lookup?.spelling === spelling ? lookup : null;
  const recognized = recognizesReading(
    spelling,
    reading,
    vocabulary?.entries ?? {},
    reference.kanji,
  );
  const needsKanji = /^\p{Script=Han}$/u.test(spelling);
  const status = recognized
    ? 'recognized'
    : !vocabulary || (needsKanji && reference.status === 'loading')
      ? 'loading'
      : vocabulary.status === 'error' || (needsKanji && reference.status === 'error')
        ? 'error'
        : 'unlisted';
  const label = {
    loading: 'recognitionLoading',
    error: 'recognitionUnavailable',
    recognized: 'recognizedReading',
    unlisted: 'readingNotFound',
  } as const;
  const hint =
    status === 'recognized'
      ? `${t('recognizedReadingHint')}${unclassified ? ` ${t('readingTypeUnknown')}.` : ''}`
      : status === 'unlisted'
        ? t('readingNotFoundHint')
        : t(label[status]);
  return (
    <span
      className={
        compact
          ? 'classified-reading reading-compact-recognition'
          : 'classified-reading reading-with-recognition'
      }
      data-recognition={status}
      title={hint}
    >
      {children}
      {!compact && (status === 'unlisted' || status === 'error') && (
        <span className="reading-recognition">{t(label[status])}</span>
      )}
    </span>
  );
}

export function ReadingText({
  written,
  reading,
  showRecognition = false,
  compactRecognition = false,
}: {
  written: string;
  reading: string;
  showRecognition?: boolean;
  compactRecognition?: boolean;
}) {
  const reference = useContext(Context);
  const t = useDictionaryText();
  const parts = useMemo(
    () => cachedReadingParts(written, reading, reference.kanji, reference.wholeWords),
    [written, reading, reference],
  );
  const content = (
    <span lang="ja">
      {parts.map((part, index) => (
        <span
          className={`reading-${part.kind}`}
          key={index}
          title={
            (showRecognition || compactRecognition) && part.kind === 'unknown'
              ? undefined
              : reference.status === 'ready'
                ? t(labelKey[part.kind])
                : t(reference.status === 'loading' ? 'readingLoading' : 'readingUnavailable')
          }
        >
          {part.text}
        </span>
      ))}
    </span>
  );
  return showRecognition || compactRecognition ? (
    <ReadingRecognition
      written={written}
      reading={reading}
      unclassified={parts.some((part) => part.kind === 'unknown')}
      compact={compactRecognition && !showRecognition}
    >
      {content}
    </ReadingRecognition>
  ) : (
    <span className="classified-reading">{content}</span>
  );
}

export function ReadingLegend() {
  const t = useDictionaryText();
  const { status } = useContext(Context);
  return (
    <div className="reading-legend">
      <div>
        {(['on', 'kun', 'whole', 'unknown'] as ReadingKind[]).map((kind) => (
          <span className={`reading-${kind}`} key={kind}>
            {t(labelKey[kind])}
          </span>
        ))}
      </div>
      {status !== 'ready' && (
        <p role="status" className="dictionary-hint">
          {t(status === 'loading' ? 'readingLoading' : 'readingUnavailable')}
        </p>
      )}
    </div>
  );
}

export function ReadingReferenceNote() {
  const t = useDictionaryText();
  return (
    <div className="reading-reference-note">
      <p className="dictionary-hint">{t('readingAccuracy')}</p>
      <a href="https://www.edrdg.org/" target="_blank" rel="noopener noreferrer">
        KANJIDIC2 + JMdict · EDRDG · CC BY-SA 4.0
      </a>
    </div>
  );
}
