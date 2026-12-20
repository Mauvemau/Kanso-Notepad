import { useState } from 'react';
import type { KanjiEntry, Vocabulary } from './models';
import { useDictionaryText } from './text';
import { ToolbarIcon } from '../components/ToolbarIcon';
import copyIcon from '../../assets/icons/material-symbols-rounded/content_copy.svg';

type Props = {
  entry: KanjiEntry;
  words: Vocabulary[];
  onClose: () => void;
  onSelectVocabulary: (id: string) => void;
};

export function KanjiPreview({ entry, words, onClose, onSelectVocabulary }: Props) {
  const t = useDictionaryText();
  const [copyStatus, setCopyStatus] = useState('');
  return (
    <section className="kanji-detail kanji-inline-preview" aria-label={entry.character}>
      <header className="kanji-preview-heading">
        <strong className="kanji-large" lang="ja">
          {entry.character}
        </strong>
        <button
          className="kanji-preview-copy"
          type="button"
          aria-label={t('copy')}
          title={t('copy')}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(entry.character);
              setCopyStatus(t('copied'));
            } catch {
              setCopyStatus(t('copyFailed'));
            }
          }}
        >
          <ToolbarIcon src={copyIcon} />
        </button>
        <button
          className="kanji-preview-close"
          type="button"
          aria-label={t('closePreview')}
          title={t('closePreview')}
          onClick={onClose}
        >
          <span aria-hidden="true">×</span> {t('close')}
        </button>
      </header>
      <p>{entry.meanings.join(', ')}</p>
      <dl>
        {(
          [
            ['on', entry.on],
            ['kun', entry.kun],
            ['names', entry.names],
          ] as const
        ).map(([key, values]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd lang="ja">{values.join('、') || t('none')}</dd>
          </div>
        ))}
      </dl>
      <span role="status">{copyStatus}</span>
      <details key={entry.character} className="kanji-related-words dictionary-related-entries">
        <summary>
          {t('wordsUsingKanji')} <span>{words.length}</span>
        </summary>
        {words.length ? (
          words.map((word) => (
            <button key={word.id} type="button" onClick={() => onSelectVocabulary(word.id)}>
              <strong lang="ja">{word.written}</strong>
              <span lang="ja">{word.readings.join('・')}</span>
              <span>{word.meanings.join(' / ')}</span>
            </button>
          ))
        ) : (
          <p className="dictionary-muted">{t('noWordsUsingKanji')}</p>
        )}
      </details>
    </section>
  );
}
