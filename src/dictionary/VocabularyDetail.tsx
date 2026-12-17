import type { Vocabulary } from './models';
import { useState } from 'react';
import { ToolbarIcon } from '../components/ToolbarIcon';
import copyIcon from '../../assets/icons/material-symbols-rounded/content_copy.svg';
import { ReadingLegend, ReadingText, ReadingReferenceNote } from './ReadingColors';
import { conjugationGroups, conjugationGroup, isFormCategory } from './conjugationForms';
import { useDictionaryText } from './text';

type Props = { entry: Vocabulary; onEdit: () => void; onDelete: () => void; onClose: () => void };

export function VocabularyDetail({ entry, onEdit, onDelete, onClose }: Props) {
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
        <div className="dictionary-row">
          <button type="button" onClick={onEdit}>
            {t('edit')}
          </button>
          <button type="button" className="dictionary-delete" onClick={onDelete}>
            {t('delete')}
          </button>
          <button type="button" onClick={onClose}>
            <span aria-hidden="true">×</span> {t('close')}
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
        <h3>{t(entry.kind === 'word' ? 'readings' : 'dictionaryReadings')}</h3>
        <div className="vocabulary-detail-tags">
          {entry.readings.map((reading) => (
            <span key={reading}>
              <ReadingText written={entry.written} reading={reading} showRecognition />
            </span>
          ))}
        </div>
        <ReadingLegend />
        {!!entry.conjugations.length && (
          <section>
            <h3>{t('conjugations')}</h3>
            {conjugationGroups(entry.kind).map((group) => {
              const forms = entry.conjugations.filter(
                (form) => conjugationGroup(form) === group.key,
              );
              return forms.length ? (
                <details className="conjugation-group" key={group.key}>
                  <summary>
                    {t(group.key)} <span>{forms.length}</span>
                  </summary>
                  <dl>
                    {forms.map((form) => (
                      <div key={form.id}>
                        <dt>
                          {isFormCategory(form.category) && form.category !== 'customForm'
                            ? t(form.category)
                            : form.label}
                        </dt>
                        <dd>
                          <span lang="ja">{form.written}</span>
                          {form.reading && (
                            <>
                              <br />
                              <ReadingText written={form.written} reading={form.reading} />
                            </>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ) : null;
            })}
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
