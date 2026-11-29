import { useEffect, useRef, useState } from 'react';
import type { Doc } from '../models';
import { MAX_OPEN_TABS } from '../editorSettings';
import { useLocalization } from '../i18n/Localization';
import { ToolbarIcon } from './ToolbarIcon';
import addIcon from '../../assets/icons/material-symbols-rounded/add.svg';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';

type Props = {
  docs: Doc[];
  active: number;
  displayName: (doc: Doc) => string;
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  onNew: () => void;
};

export function MobileTabs({ docs, active, displayName, onSelect, onClose, onNew }: Props) {
  const { t } = useLocalization();
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = docs.find((doc) => doc.id === active) ?? docs[0];
  const full = docs.length >= MAX_OPEN_TABS;
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setExpanded(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  useEffect(() => {
    if (expanded)
      root.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [expanded, active]);
  return (
    <nav
      className="mobile-tabs"
      ref={root}
      aria-label={t('Open tabs')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setExpanded(false);
          trigger.current?.focus();
          event.stopPropagation();
        }
      }}
    >
      <button
        type="button"
        className="mobile-tabs-trigger"
        ref={trigger}
        aria-expanded={expanded}
        aria-controls="mobile-tab-list"
        aria-label={t('Open tabs ({0})', { 0: docs.length })}
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="mobile-current-tab">
          {displayName(selected)}
          {selected.dirty ? ' •' : ''}
        </span>
        <span className="mobile-tab-count">{docs.length}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {expanded && (
        <div className="mobile-tabs-panel" id="mobile-tab-list">
          <div className="mobile-tab-list" role="list" aria-label={t('Open tabs')}>
            {docs.map((doc) => (
              <div
                key={doc.id}
                role="listitem"
                className={`mobile-tab-row ${doc.id === active ? 'active' : ''}`}
              >
                <button
                  type="button"
                  className="mobile-tab-select"
                  aria-current={doc.id === active ? 'page' : undefined}
                  onClick={() => {
                    onSelect(doc.id);
                    setExpanded(false);
                  }}
                >
                  {displayName(doc)}
                  {doc.dirty ? ' •' : ''}
                </button>
                <button
                  type="button"
                  className="mobile-tab-close"
                  aria-label={t('Close {0}', { 0: displayName(doc) })}
                  onClick={() => onClose(doc.id)}
                >
                  <ToolbarIcon src={closeIcon} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="mobile-tab-new"
            disabled={full}
            onClick={() => {
              onNew();
              setExpanded(false);
            }}
          >
            <ToolbarIcon src={addIcon} />
            {full ? t('Tab limit reached ({0})', { 0: MAX_OPEN_TABS }) : t('New tab')}
          </button>
        </div>
      )}
    </nav>
  );
}
