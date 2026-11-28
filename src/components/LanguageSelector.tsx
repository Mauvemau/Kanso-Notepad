import { useEffect, useRef, useState } from 'react';
import { useLocalization } from '../i18n/Localization';
import type { Language } from '../i18n/messages';

const languages = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
] as const;

/** Small local flag drawings avoid platform-dependent emoji flag rendering. */
function Flag({ language }: { language: Language }) {
  return (
    <svg className="language-flag" width="22" height="15" viewBox="0 0 30 20" aria-hidden="true">
      {language === 'en' && (
        <>
          <path fill="#fff" d="M0 0h30v20H0z" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} y={(i * 40) / 13} width="30" height={20 / 13} fill="#b22234" />
          ))}
          <path fill="#3c3b6e" d="M0 0h12v10.77H0z" />
          {Array.from({ length: 9 }, (_, row) =>
            Array.from({ length: row % 2 ? 5 : 6 }, (_, col) => (
              <path
                key={`${row}-${col}`}
                d="M0-.45.1-.14.43-.14.16.05.27.37 0 .17-.27.37-.16.05-.43-.14-.1-.14Z"
                fill="#fff"
                transform={`translate(${1 + col * 2 + (row % 2)},${0.8 + row * 1.14})`}
              />
            )),
          )}
        </>
      )}
      {language === 'es' && (
        <>
          <path fill="#75aadb" d="M0 0h30v20H0z" />
          <path fill="#fff" d="M0 6.67h30v6.66H0z" />
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              d="M15 7.4v5.2"
              stroke="#d6a327"
              strokeWidth=".35"
              transform={`rotate(${i * 11.25} 15 10)`}
            />
          ))}
          <circle cx="15" cy="10" r="1.25" fill="#efb832" />
        </>
      )}
      {language === 'pt' && (
        <>
          <path fill="#009739" d="M0 0h30v20H0z" />
          <path fill="#ffdf00" d="m15 2 12 8-12 8L3 10Z" />
          <circle cx="15" cy="10" r="4.5" fill="#002776" />
          <path d="M10.7 8.9q4.5-.6 8.4 3" fill="none" stroke="#fff" strokeWidth=".7" />
        </>
      )}
    </svg>
  );
}

export function LanguageSelector() {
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
    root.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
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
        <Flag language={language} />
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
                event.currentTarget.querySelectorAll<HTMLButtonElement>('button'),
              );
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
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
            <button
              key={option.code}
              type="button"
              role="menuitemradio"
              aria-checked={language === option.code}
              onClick={() => {
                setLanguage(option.code);
                close();
              }}
            >
              <Flag language={option.code} />
              <span>
                {option.code.toUpperCase()} · {option.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
