import type { KeyboardEvent, RefObject } from 'react';
import type { Mode } from '../models';
import type { TypingLayout } from '../typingLayout';
import { useLocalization } from '../i18n/Localization';
import { KanaField } from './KanaField';
import { ToolbarIcon } from './ToolbarIcon';
import upIcon from '../../assets/icons/material-symbols-rounded/arrow_upward.svg';
import downIcon from '../../assets/icons/material-symbols-rounded/arrow_downward.svg';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';

type Props = {
  query: string;
  onChange: (value: string) => void;
  mode: Mode;
  onToggleMode: () => void;
  typingLayout: TypingLayout;
  inputRef: RefObject<HTMLInputElement | null>;
  onFocus: () => void;
  onBlur: () => void;
  onSelectionChange: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => void;
  count: number;
  index: number;
  caseSensitive: boolean;
  onToggleCase: () => void;
  onNavigate: (direction: number) => void;
  onClose: () => void;
};

export function NoteSearchBar(props: Props) {
  const { t } = useLocalization();
  return (
    <section
      className="note-search"
      role="search"
      aria-label={t('Find in this note')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented && !event.nativeEvent.isComposing) {
          event.preventDefault();
          props.onClose();
        }
      }}
    >
      <label htmlFor="note-search-input">{t('Find')}</label>
      <KanaField
        id="note-search-input"
        value={props.query}
        onChange={props.onChange}
        mode={props.mode}
        katakana={false}
        typingLayout={props.typingLayout}
        multiline={false}
        className="filename"
        placeholder={t('Find in this note')}
        autoFocus
        onElement={(el) => {
          props.inputRef.current = el as HTMLInputElement | null;
        }}
        onFocus={props.onFocus}
        onBlur={props.onBlur}
        onSelectionChange={props.onSelectionChange}
        onKeyDown={props.onKeyDown}
      />
      <button
        type="button"
        className={`filename-mode-toggle ${props.mode === 'kana' ? 'active' : ''}`}
        aria-pressed={props.mode === 'kana'}
        title={t('Toggle kana/system input (Ctrl+Shift+Space)')}
        aria-label={t('Search input mode: {0}', {
          0: props.mode === 'kana' ? 'Kana' : t('System'),
        })}
        onClick={props.onToggleMode}
      >
        <span className={`rail-dot ${props.mode === 'kana' ? 'on' : ''}`} />
        {props.mode === 'kana' ? 'あ' : 'A'}
      </button>
      <button
        type="button"
        className="search-control"
        aria-pressed={props.caseSensitive}
        title={t('Match case')}
        aria-label={t('Match case')}
        onClick={props.onToggleCase}
      >
        Aa
      </button>
      <output aria-live="polite">
        {!props.query
          ? t('Find in this note')
          : props.count
            ? t('{0} of {1}', { 0: props.index + 1, 1: props.count })
            : t('No matches')}
      </output>
      <button
        type="button"
        className="search-control"
        disabled={!props.count}
        onClick={() => props.onNavigate(-1)}
        title={t('Previous match (Shift+Enter)')}
        aria-label={t('Previous match')}
      >
        <ToolbarIcon src={upIcon} />
      </button>
      <button
        type="button"
        className="search-control"
        disabled={!props.count}
        onClick={() => props.onNavigate(1)}
        title={t('Next match (Enter)')}
        aria-label={t('Next match')}
      >
        <ToolbarIcon src={downIcon} />
      </button>
      <button
        type="button"
        className="search-control"
        onClick={props.onClose}
        title={t('Close search (Escape)')}
        aria-label={t('Close search')}
      >
        <ToolbarIcon src={closeIcon} />
      </button>
    </section>
  );
}
