import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadKanjiReference, loadWholeWordReadings } from './referenceData';
import type { KanjiEntry } from './models';
import { classifyReading, type ReadingKind } from './readingClassification';
import { useDictionaryText } from './text';

type Reference = {
  kanji: Map<string, KanjiEntry>;
  wholeWords: Record<string, string[]>;
  status: 'loading' | 'ready' | 'error';
};
const Context = createContext<Reference>({ kanji: new Map(), wholeWords: {}, status: 'loading' });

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

export function ReadingText({ written, reading }: { written: string; reading: string }) {
  const reference = useContext(Context);
  const t = useDictionaryText();
  const parts = useMemo(
    () => classifyReading(written, reading, reference.kanji, reference.wholeWords),
    [written, reading, reference],
  );
  return (
    <span className="classified-reading" lang="ja">
      {parts.map((part, index) => (
        <span
          className={`reading-${part.kind}`}
          key={index}
          title={
            reference.status === 'ready'
              ? t(labelKey[part.kind])
              : t(reference.status === 'loading' ? 'readingLoading' : 'readingUnavailable')
          }
        >
          {part.text}
        </span>
      ))}
    </span>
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
      <p className="dictionary-hint">{t('readingAccuracy')}</p>
      {status !== 'ready' && (
        <p role="status" className="dictionary-hint">
          {t(status === 'loading' ? 'readingLoading' : 'readingUnavailable')}
        </p>
      )}
      <a href="https://www.edrdg.org/" target="_blank" rel="noopener noreferrer">
        KANJIDIC2 + JMdict · EDRDG · CC BY-SA 4.0
      </a>
    </div>
  );
}
