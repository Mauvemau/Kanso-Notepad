import type { InputBindings } from '../inputBindings';
import { useEffect, useRef, useState } from 'react';
import { KANA_SYMBOLS, ROMAJI_TO_HIRAGANA } from '../inputEngine';
import { useLocalization } from '../i18n/Localization';

const rows = [
  ['a', 'i', 'u', 'e', 'o'],
  ['ka', 'ki', 'ku', 'ke', 'ko'],
  ['sa', 'shi', 'su', 'se', 'so'],
  ['ta', 'chi', 'tsu', 'te', 'to'],
  ['na', 'ni', 'nu', 'ne', 'no'],
  ['ha', 'hi', 'fu', 'he', 'ho'],
  ['ma', 'mi', 'mu', 'me', 'mo'],
  ['ya', '', 'yu', '', 'yo'],
  ['ra', 'ri', 'ru', 're', 'ro'],
  ['wa', '', '', '', 'wo'],
  ['ga', 'gi', 'gu', 'ge', 'go'],
  ['za', 'ji', 'zu', 'ze', 'zo'],
  ['da', 'di', 'du', 'de', 'do'],
  ['ba', 'bi', 'bu', 'be', 'bo'],
  ['pa', 'pi', 'pu', 'pe', 'po'],
];
const combinations = Object.entries(ROMAJI_TO_HIRAGANA).filter(
  ([key, value]) => /^[a-z]+$/.test(key) && value.length > 1,
);
const controls = [
  'Caps Lock or Shift: type katakana.',
  "nn → ん. You can also type n' to finish ん before a vowel.",
  'Double a consonant for small っ, for example kitte → きって.',
  'Ctrl+Shift+Space switches between kana and system input.',
] as const;

export function KeyboardReferenceDialog({
  onClose,
  bindings,
  mobile,
}: {
  onClose: () => void;
  bindings: InputBindings;
  mobile: boolean;
}) {
  const { t } = useLocalization();
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<'kana' | 'symbols'>('symbols');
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
      <p>{t('Type romaji in kana mode. These mappings also work in file names.')}</p>
      <div className="keyboard-reference-pages" aria-label={t('Keyboard reference sections')}>
        <button
          type="button"
          className={page === 'symbols' ? 'active' : ''}
          aria-pressed={page === 'symbols'}
          onClick={() => setPage('symbols')}
        >
          {t('Symbols and controls')}
        </button>
        <button
          type="button"
          className={page === 'kana' ? 'active' : ''}
          aria-pressed={page === 'kana'}
          onClick={() => setPage('kana')}
        >
          {t('Kana layout')}
        </button>
      </div>
      <div className="keyboard-reference-body" tabIndex={0}>
        {page === 'symbols' ? (
          <>
            <h3>{t('Symbols')}</h3>
            <div className="keyboard-symbols">
              {Object.entries(KANA_SYMBOLS).map(([key, value]) => (
                <div className="keyboard-key" key={key}>
                  <kbd>{key}</kbd>
                  <span>→</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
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
              {controls.map((control) => (
                <li key={control}>{t(control)}</li>
              ))}
            </ul>
            <p>{t('Other Japanese symbols (select and copy):')}</p>
            <div className="keyboard-extra-symbols">ヽ ヾ ゝ ゞ</div>
          </>
        ) : (
          <>
            <div className="kana-keyboard-grid">
              {rows.flatMap((row, index) =>
                row.map((key, column) => {
                  const kana = ROMAJI_TO_HIRAGANA[key];
                  const aliases = Object.entries(ROMAJI_TO_HIRAGANA)
                    .filter(([, value]) => value === kana)
                    .map(([romaji]) => romaji)
                    .join(' / ');
                  return (
                    <div className={`kana-key ${key ? '' : 'empty'}`} key={`${index}-${column}`}>
                      {key && (
                        <>
                          <strong>{kana}</strong>
                          <kbd>{aliases}</kbd>
                        </>
                      )}
                    </div>
                  );
                }),
              )}
            </div>
            <div className="keyboard-combinations">
              {combinations.map(([key, kana]) => (
                <div className="keyboard-key" key={key}>
                  <kbd>{key}</kbd>
                  <strong>{kana}</strong>
                </div>
              ))}
              <div className="keyboard-key">
                <kbd>vu</kbd>
                <strong>ゔ</strong>
              </div>
            </div>
          </>
        )}
      </div>
      <div className="modal-actions">
        <button type="button" className="secondary" autoFocus onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </dialog>
  );
}
