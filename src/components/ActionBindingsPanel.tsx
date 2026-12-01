import type { Dispatch, SetStateAction } from 'react';
import { BINDING_KEYS, bindingsConflict, type InputBindings } from '../inputBindings';
import { useLocalization } from '../i18n/Localization';
export function ActionBindingsPanel({
  draft,
  setDraft,
}: {
  draft: InputBindings;
  setDraft: Dispatch<SetStateAction<InputBindings>>;
}) {
  const { t } = useLocalization();
  const conflict = bindingsConflict(draft);
  return (
    <>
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
    </>
  );
}
