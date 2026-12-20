import type { Vocabulary } from './models';
import { useState } from 'react';
import { ToolbarIcon } from '../components/ToolbarIcon';
import copyIcon from '../../assets/icons/material-symbols-rounded/content_copy.svg';
import editIcon from '../../assets/icons/material-symbols-rounded/edit.svg';
import deleteIcon from '../../assets/icons/material-symbols-rounded/delete.svg';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';
import { ReadingLegend, ReadingText, ReadingReferenceNote } from './ReadingColors';
import { ConjugationTable } from './ConjugationTable';
import { useDictionaryText } from './text';
import { VocabularyKanji } from './VocabularyKanji';

type Props = {
  entry: Vocabulary;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
  onSelectKanji: (character: string) => void;
};

export function VocabularyDetail({ entry, onEdit, onDelete, onClose, onSelectKanji }: Props) {
  const t = useDictionaryText();
  const [copyStatus, setCopyStatus] = useState('');
  return (
    <section
      id="dictionary-vocabulary-detail"
      className="dictionary-panel vocabulary-detail"
      aria-label={entry.written}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="dictionary-row">
        <div className="vocabulary-detail-title">
          <h2 lang="ja">{entry.written}</h2>
          <button
            type="button"
            className="kanji-preview-copy"
            aria-label={t('copyWord')}
            title={t('copyWord')}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(entry.written);
                setCopyStatus(t('copied'));
              } catch {
                setCopyStatus(t('copyFailed'));
              }
            }}
          >
            <ToolbarIcon src={copyIcon} />
          </button>
          <span className="vocabulary-copy-feedback" role="status">
            {copyStatus}
          </span>
        </div>
        <div className="dictionary-row vocabulary-preview-actions">
          <button type="button" className="dictionary-primary" onClick={onEdit}>
            <ToolbarIcon src={editIcon} />
            {t('edit')}
          </button>
          <button type="button" className="dictionary-danger" onClick={onDelete}>
            <ToolbarIcon src={deleteIcon} />
            {t('delete')}
          </button>
          <button type="button" onClick={onClose}>
            <ToolbarIcon src={closeIcon} /> {t('close')}
          </button>
        </div>
      </header>
      <div className="vocabulary-detail-body">
        <p className="dictionary-muted">
          {t(entry.kind)}
          {entry.grammar ? ` · ${t(entry.grammar as 'godan')}` : ''}
        </p>
        <h3>{t('meanings')}</h3>
        <div className="vocabulary-detail-tags">
          {entry.meanings.map((meaning) => (
            <span key={meaning}>{meaning}</span>
          ))}
        </div>
        {entry.kind === 'word' ? (
          <>
            <h3>{t('readings')}</h3>
            <div className="vocabulary-detail-tags">
              {entry.readings.map((reading) => (
                <span key={reading}>
                  <ReadingText written={entry.written} reading={reading} showRecognition />
                </span>
              ))}
            </div>
          </>
        ) : (
          <section>
            <h3>{t('readingsAndConjugations')}</h3>
            <ConjugationTable
              written={entry.written}
              readings={entry.readings}
              forms={entry.conjugations}
              kind={entry.kind}
              grammar={entry.grammar}
            />
          </section>
        )}
        <ReadingLegend />
        <VocabularyKanji written={entry.written} onSelect={onSelectKanji} />
        {entry.category && (
          <section>
            <h3>{t('category')}</h3>
            <div className="vocabulary-detail-tags">
              <span>{entry.category}</span>
            </div>
          </section>
        )}
        {!!entry.sources.length && (
          <section>
            <h3>{t('sources')}</h3>
            <div className="vocabulary-detail-tags">
              {entry.sources.map((source) => (
                <span key={source}>{source}</span>
              ))}
            </div>
          </section>
        )}
        {entry.notes && (
          <section>
            <h3>{t('notes')}</h3>
            <p className="dictionary-notes">{entry.notes}</p>
          </section>
        )}
        <ReadingReferenceNote />
      </div>
    </section>
  );
}
