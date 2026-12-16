import { useState } from 'react';
import type { Mode } from '../models';
import { useLocalization } from '../i18n/Localization';
import { DictionaryField } from './DictionaryField';
import { useDictionaryText } from './text';

export function VocabularySearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useDictionaryText();
  const { t: translate } = useLocalization();
  const [mode, setMode] = useState<Mode>('system');
  return (
    <div className="vocabulary-search-input">
      <DictionaryField
        id="vocabulary-search"
        label={t('search')}
        placeholder={t('vocabularySearchPlaceholder')}
        value={value}
        onChange={onChange}
        mode={mode}
        conversions={false}
      />
      <button
        type="button"
        className={mode === 'kana' ? 'kanji-search-mode active' : 'kanji-search-mode'}
        aria-label={t('vocabularySearchKana')}
        title={t('vocabularySearchKana')}
        aria-pressed={mode === 'kana'}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => setMode(mode === 'kana' ? 'system' : 'kana')}
      >
        <span className={mode === 'kana' ? 'rail-dot on' : 'rail-dot'} aria-hidden="true" />
        {mode === 'kana' ? translate('あ Kana') : translate('A System')}
      </button>
    </div>
  );
}
