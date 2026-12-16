import { useEffect, useRef, useState } from 'react';
import { ToolbarIcon } from '../components/ToolbarIcon';
import chevron from '../../assets/icons/material-symbols-rounded/chevron_right.svg';
import { grammarOptions, type GrammarKind } from './wordGrammar';
import {
  selectWordKind,
  selectWordSubtype,
  type VocabularyFiltersValue,
} from './vocabularyMatching';
import { useDictionaryText } from './text';

type Props = { value: VocabularyFiltersValue; onChange: (value: VocabularyFiltersValue) => void };

function TypeGroup({ kind, value, onChange }: Props & { kind: GrammarKind }) {
  const t = useDictionaryText();
  const [expanded, setExpanded] = useState(false);
  const checkbox = useRef<HTMLInputElement>(null);
  const all = value.kinds.includes(kind);
  const partial = !all && value.subtypes[kind].length > 0;
  useEffect(() => {
    if (checkbox.current) checkbox.current.indeterminate = partial;
  }, [partial]);
  const panelId = `vocabulary-filter-${kind}-types`;
  return (
    <div className="vocabulary-type-group">
      <div className="vocabulary-type-parent">
        <button
          type="button"
          aria-label={`${t(expanded ? 'collapseSubtypes' : 'expandSubtypes')} · ${t(kind)}`}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded(!expanded)}
        >
          <span className={expanded ? 'type-disclosure expanded' : 'type-disclosure'}>
            <ToolbarIcon src={chevron} />
          </span>
        </button>
        <label>
          <input
            ref={checkbox}
            type="checkbox"
            checked={all}
            aria-checked={partial ? 'mixed' : all}
            onChange={(event) => onChange(selectWordKind(value, kind, event.target.checked))}
          />
          <span>{t(kind)}</span>
        </label>
      </div>
      {expanded && (
        <div id={panelId} className="vocabulary-type-children">
          {grammarOptions[kind].map((subtype) => (
            <label key={subtype}>
              <input
                type="checkbox"
                checked={all || value.subtypes[kind].includes(subtype)}
                onChange={(event) =>
                  onChange(selectWordSubtype(value, kind, subtype, event.target.checked))
                }
              />
              <span>{t(subtype || 'unsure')}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function WordTypeFilters({ value, onChange }: Props) {
  const t = useDictionaryText();
  return (
    <fieldset>
      <legend>{t('kind')}</legend>
      <label className="vocabulary-word-type">
        <input
          type="checkbox"
          checked={value.kinds.includes('word')}
          onChange={(event) => onChange(selectWordKind(value, 'word', event.target.checked))}
        />
        <span>{t('word')}</span>
      </label>
      <TypeGroup kind="verb" value={value} onChange={onChange} />
      <TypeGroup kind="adjective" value={value} onChange={onChange} />
    </fieldset>
  );
}
