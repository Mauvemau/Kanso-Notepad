import type { InputBindings } from '../inputBindings';
import type { TypingLayout } from '../typingLayout';
import { useEffect, useRef } from 'react';
import { useLocalization } from '../i18n/Localization';
import { RomajiReference } from './RomajiReference';
import { AboutNotepad } from './AboutNotepad';

type Props = {
  onClose: () => void;
  bindings: InputBindings;
  mobile: boolean;
  layout: TypingLayout;
  onOpenLayout: () => void;
};

export function KeyboardReferenceDialog({
  onClose,
  bindings,
  mobile,
  layout,
  onOpenLayout,
}: Props) {
  const { t } = useLocalization();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="save-modal keyboard-reference"
      aria-labelledby="keyboard-reference-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
    >
      <h2 id="keyboard-reference-title">{t('Input reference')}</h2>
      <p>{t('Typing layout: {0}', { 0: t(layout === 'jis' ? 'JIS Kana' : 'Romaji → Kana') })}</p>
      <div className="keyboard-reference-body" tabIndex={0}>
        <AboutNotepad />
        <h3>{t('Typing controls')}</h3>
        <ul className="keyboard-controls">
          <li>
            {mobile
              ? t('Tap a conversion candidate to accept suggestion.')
              : t(
                  '{0} accepts the highlighted conversion suggestion. Without a candidate, the key keeps its normal behavior.',
                  { 0: t(bindings.acceptSuggestion) },
                )}
          </li>
          <li>
            {t(
              'With segmentation enabled, {0} marks the highlighted phrase as complete. With no new phrase, the key keeps its normal behavior.',
              { 0: t(mobile ? 'Space' : bindings.segmentation) },
            )}
          </li>
          {layout === 'romaji' ? (
            <>
              <li>{t('Caps Lock or Shift: type katakana.')}</li>
              <li>{t("nn → ん. You can also type n' to finish ん before a vowel.")}</li>
              <li>{t('Double a consonant for small っ, for example kitte → きって.')}</li>
            </>
          ) : (
            <>
              <li>
                {t(
                  'Type kana by physical key position. Shift produces small kana and punctuation; Caps Lock produces katakana.',
                )}
              </li>
              <li>{t('Add ゛ or ゜ after a kana to voice it: は → ば / ぱ, う → ゔ.')}</li>
            </>
          )}
          <li>{t('Ctrl+Shift+Space switches between kana and system input.')}</li>
        </ul>
        {mobile && <RomajiReference />}
      </div>
      <div className="modal-actions">
        {!mobile && (
          <button type="button" className="secondary" onClick={onOpenLayout}>
            {t('Typing layout')}
          </button>
        )}
        <button type="button" className="secondary" autoFocus onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </dialog>
  );
}
