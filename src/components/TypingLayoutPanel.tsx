import { useState } from 'react';
import type { TypingLayout } from '../typingLayout';
import { useLocalization } from '../i18n/Localization';
import { JIS_EXTRA_KEYS } from '../jisInput';
import { JisKeyboard } from './JisKeyboard';
import { RomajiReference } from './RomajiReference';
import { KanaField } from './KanaField';

type Props = {
  layout: TypingLayout;
  onChange: (layout: TypingLayout) => void;
  onOpenKeyboard?: () => void;
  openDisabled?: boolean;
};

export function TypingLayoutPanel({ layout, onChange, onOpenKeyboard, openDisabled }: Props) {
  const { t } = useLocalization();
  const [shifted, setShifted] = useState(false);
  const [preview, setPreview] = useState('');
  return (
    <>
      <div className="typing-layout-selector">
        <label htmlFor="typing-layout">{t('Typing layout')}</label>
        <select
          className="filename"
          id="typing-layout"
          value={layout}
          title={t(
            'This layout is used in kana mode, including file names. Mobile always uses Romaji → Kana.',
          )}
          onChange={(event) => {
            onChange(event.target.value as TypingLayout);
            setPreview('');
          }}
        >
          <option value="romaji">{t('Romaji → Kana')}</option>
          <option value="jis">{t('JIS Kana')}</option>
        </select>
      </div>
      {layout === 'romaji' ? (
        <>
          <p className="layout-note">{t('Caps Lock or Shift: type katakana.')}</p>
          <RomajiReference />
        </>
      ) : (
        <>
          <p
            className="layout-note"
            title={t(
              'Key labels follow a Japanese keyboard; punctuation labels on other keyboards may differ.',
            )}
          >
            {t(
              'Type kana by physical key position. Shift produces small kana and punctuation; Caps Lock produces katakana.',
            )}
          </p>
          <div className="jis-layout-toolbar">
            <div
              className="keyboard-reference-pages"
              role="group"
              aria-label={t('Keyboard layers')}
            >
              <button
                type="button"
                className={!shifted ? 'active' : ''}
                aria-pressed={!shifted}
                onClick={() => setShifted(false)}
              >
                {t('Normal')}
              </button>
              <button
                type="button"
                className={shifted ? 'active' : ''}
                aria-pressed={shifted}
                onClick={() => setShifted(true)}
              >
                Shift
              </button>
            </div>
            {onOpenKeyboard && (
              <button
                type="button"
                className="secondary open-floating-keyboard"
                disabled={openDisabled}
                onClick={onOpenKeyboard}
              >
                {t('Apply and open keyboard')}
              </button>
            )}
          </div>
          <JisKeyboard shifted={shifted} />
          <div className="jis-layout-notes">
            <p>{t('Add ゛ or ゜ after a kana to voice it: は → ば / ぱ, う → ゔ.')}</p>
            <div
              className="jis-extra-keys"
              title={t(
                'Missing the JIS extra keys? Use these additional Kanso shortcuts on the backquote key:',
              )}
            >
              {JIS_EXTRA_KEYS.map((key) => (
                <span key={key.code}>
                  <kbd>{key.label}</kbd> → {key.kana} · <kbd>Shift + {key.label}</kbd> → {key.shift}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="layout-preview">
        <label htmlFor="layout-preview-input">{t('Try this layout')}</label>
        <KanaField
          id="layout-preview-input"
          value={preview}
          onChange={setPreview}
          mode="kana"
          katakana={false}
          typingLayout={layout}
          multiline={false}
          className="filename layout-preview-input"
          placeholder={t('Try typing here before applying')}
        />
      </div>
    </>
  );
}
