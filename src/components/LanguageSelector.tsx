import { useEffect, useRef, useState } from 'react';
import { useLocalization } from '../i18n/Localization';
import { browserLanguageUrl } from '../i18n/browserPages';

const languages = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
] as const;

export function LanguageSelector() {
  const Option = window.kanso ? 'button' : 'a';
  const { language, setLanguage, t } = useLocalization();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div
      ref={root}
      className="language-selector"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="language-trigger"
        aria-label={t('Language')}
        title={t('Language')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{language.toUpperCase()}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div
          className="language-menu"
          role="menu"
          aria-label={t('Language')}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              close();
            }
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
              event.preventDefault();
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
              );
              const index = buttons.indexOf(document.activeElement as HTMLElement);
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? buttons.length - 1
                    : (index + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) %
                      buttons.length;
              buttons[next]?.focus();
            }
          }}
        >
          {languages.map((option) => (
            <Option
              key={option.code}
              type={window.kanso ? 'button' : undefined}
              href={window.kanso ? undefined : browserLanguageUrl(option.code).href}
              hrefLang={option.code}
              role="menuitemradio"
              aria-checked={language === option.code}
              onKeyDown={(event) => {
                if (!window.kanso && event.key === ' ') {
                  event.preventDefault();
                  event.currentTarget.click();
                }
              }}
              onClick={(event) => {
                if (
                  !window.kanso &&
                  (event.ctrlKey ||
                    event.metaKey ||
                    event.shiftKey ||
                    event.altKey ||
                    event.button !== 0)
                )
                  return;
                event.preventDefault();
                setLanguage(option.code);
                close();
              }}
            >
              <span>
                {option.code.toUpperCase()} · {option.label}
              </span>
            </Option>
          ))}
        </div>
      )}
    </div>
  );
}
