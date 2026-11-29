import { useEffect, useRef, useState } from 'react';
import {
  BINDING_KEYS,
  DEFAULT_INPUT_BINDINGS,
  bindingsConflict,
  type InputBindings,
} from '../inputBindings';
import { useLocalization } from '../i18n/Localization';

type Props = {
  bindings: InputBindings;
  onApply: (bindings: InputBindings) => void;
  onClose: () => void;
};

export function InputBindingsDialog({ bindings, onApply, onClose }: Props) {
  const { t } = useLocalization();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(bindings);
  const conflict = bindingsConflict(draft);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="save-modal bindings-dialog"
      aria-labelledby="bindings-title"
      onCancel={onClose}
      onClose={onClose}
    >
      <h2 id="bindings-title">{t('Keyboard bindings')}</h2>
      <p>
        {t(
          'Choose keys for kanji conversions and segmentation. Each key keeps its normal behavior when its action is unavailable.',
        )}
      </p>
      <div className={`binding-cards ${conflict ? 'has-conflict' : ''}`}>
        {(['acceptSuggestion', 'segmentation'] as const).map((action) => (
          <section className="binding-card" key={action}>
            <label htmlFor={`binding-${action}`}>
              {t(action === 'acceptSuggestion' ? 'Accept suggestion' : 'Segmentation')}
            </label>
            <p>
              {t(
                action === 'acceptSuggestion'
                  ? 'Apply the highlighted conversion candidate to the kana you are writing.'
                  : 'Mark the highlighted phrase as complete without converting it or inserting whitespace. Conversion continues after this boundary.',
              )}
            </p>
            <div className="binding-example" aria-disabled={conflict}>
              <mark>にほんご</mark>
              <kbd>{t(draft[action])}</kbd>
              <span aria-hidden="true">→</span>
              {action === 'acceptSuggestion' ? (
                <strong>日本語</strong>
              ) : (
                <span>
                  にほんご<span className="segmentation-boundary">│</span>
                  <mark>かお</mark>
                </span>
              )}
            </div>
            <select
              id={`binding-${action}`}
              className="filename"
              value={draft[action]}
              aria-invalid={conflict}
              aria-describedby={conflict ? 'binding-conflict' : undefined}
              onChange={(event) =>
                setDraft((value) => ({ ...value, [action]: event.target.value }))
              }
            >
              {BINDING_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(key)}
                </option>
              ))}
            </select>
          </section>
        ))}
      </div>
      {conflict && (
        <p className="binding-conflict" id="binding-conflict" role="alert">
          {t('These actions need different keys. Resolve the conflict to enable these bindings.')}
        </p>
      )}
      <div className="modal-actions binding-actions">
        <button
          type="button"
          className="secondary"
          onClick={() => setDraft({ ...DEFAULT_INPUT_BINDINGS })}
        >
          {t('Reset to defaults')}
        </button>
        <button type="button" className="secondary" onClick={onClose}>
          {t('Cancel')}
        </button>
        <button
          type="button"
          className="primary"
          disabled={conflict}
          onClick={() => {
            onApply(draft);
            onClose();
          }}
        >
          {t('Apply')}
        </button>
      </div>
    </dialog>
  );
}
