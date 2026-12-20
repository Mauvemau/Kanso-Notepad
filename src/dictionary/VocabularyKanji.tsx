import { useMemo } from 'react';
import { useReadingReference } from './ReadingColors';
import { useDictionaryText } from './text';

export function VocabularyKanji({
  written,
  onSelect,
}: {
  written: string;
  onSelect: (character: string) => void;
}) {
  const t = useDictionaryText();
  const reference = useReadingReference();
  const characters = useMemo(
    () => [
      ...new Set(
        [...written].filter((character) => character !== '々' && /\p{Script=Han}/u.test(character)),
      ),
    ],
    [written],
  );
  if (!characters.length) return null;
  return (
    <details key={written} className="dictionary-related-entries vocabulary-kanji">
      <summary>
        {t('kanjiInWord')} <span>{characters.length}</span>
      </summary>
      <div className="vocabulary-kanji-links">
        {characters.map((character) => {
          const entry = reference.kanji.get(character);
          return (
            <button
              type="button"
              key={character}
              disabled={!entry}
              title={
                entry
                  ? entry.meanings.join(', ')
                  : t(reference.status === 'loading' ? 'loading' : 'kanjiReferenceUnavailable')
              }
              onClick={() => onSelect(character)}
            >
              <span lang="ja">{character}</span>
            </button>
          );
        })}
      </div>
    </details>
  );
}
