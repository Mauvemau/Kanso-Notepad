import { useEffect, useRef, useState } from 'react';
import { DEFAULT_INPUT_BINDINGS, bindingsConflict, type InputBindings } from '../inputBindings';
import type { TypingLayout } from '../typingLayout';
import { useLocalization } from '../i18n/Localization';
import { ActionBindingsPanel } from './ActionBindingsPanel';
import { TypingLayoutPanel } from './TypingLayoutPanel';

export type KeyboardSettingsTab = 'actions' | 'layout';
type Props = {
  bindings: InputBindings;
  layout: TypingLayout;
  initialTab: KeyboardSettingsTab;
  onApply: (bindings: InputBindings, layout: TypingLayout) => void;
  onClose: () => void;
  onOpenKeyboard: () => void;
};

export function KeyboardSettingsDialog({
  bindings,
  layout,
  initialTab,
  onApply,
  onClose,
  onOpenKeyboard,
}: Props) {
  const { t } = useLocalization();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(bindings);
  const [draftLayout, setDraftLayout] = useState(layout);
  const [tab, setTab] = useState(initialTab);
  const conflict = bindingsConflict(draft);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`save-modal bindings-dialog keyboard-settings ${tab === 'layout' ? 'layout-tab-open' : ''}`}
      aria-labelledby="keyboard-settings-title"
      onCancel={onClose}
      onClose={onClose}
    >
      <h2 id="keyboard-settings-title">{t('Keyboard settings')}</h2>
      <div
        className="keyboard-reference-pages settings-tabs"
        role="tablist"
        aria-label={t('Keyboard settings sections')}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next =
            event.key === 'Home'
              ? 'actions'
              : event.key === 'End'
                ? 'layout'
                : tab === 'actions'
                  ? 'layout'
                  : 'actions';
          setTab(next);
          dialog.current?.querySelector<HTMLButtonElement>(`#settings-tab-${next}`)?.focus();
        }}
      >
        {(['actions', 'layout'] as const).map((page) => (
          <button
            type="button"
            key={page}
            role="tab"
            id={`settings-tab-${page}`}
            aria-controls={`settings-panel-${page}`}
            aria-selected={tab === page}
            tabIndex={tab === page ? 0 : -1}
            className={tab === page ? 'active' : ''}
            onClick={() => setTab(page)}
          >
            {t(page === 'actions' ? 'Action bindings' : 'Typing layout')}
            {page === 'actions' && conflict ? ' ⚠' : ''}
          </button>
        ))}
      </div>
      <section
        role="tabpanel"
        id="settings-panel-actions"
        aria-labelledby="settings-tab-actions"
        hidden={tab !== 'actions'}
      >
        {tab === 'actions' && <ActionBindingsPanel draft={draft} setDraft={setDraft} />}
      </section>
      <section
        role="tabpanel"
        id="settings-panel-layout"
        aria-labelledby="settings-tab-layout"
        hidden={tab !== 'layout'}
      >
        {tab === 'layout' && (
          <TypingLayoutPanel
            layout={draftLayout}
            onChange={setDraftLayout}
            openDisabled={conflict}
            onOpenKeyboard={() => {
              if (conflict) return;
              onApply(draft, draftLayout);
              onOpenKeyboard();
              onClose();
            }}
          />
        )}
      </section>
      {tab === 'layout' && conflict && (
        <p className="binding-conflict" role="alert">
          {t('Resolve the conflict in Action bindings before applying settings.')}
        </p>
      )}
      <div className="modal-actions binding-actions">
        <button
          type="button"
          className="secondary"
          onClick={() => {
            if (tab === 'actions') setDraft({ ...DEFAULT_INPUT_BINDINGS });
            else setDraftLayout('romaji');
          }}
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
            onApply(draft, draftLayout);
            onClose();
          }}
        >
          {t('Apply')}
        </button>
      </div>
    </dialog>
  );
}
