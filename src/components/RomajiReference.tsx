import { useState } from 'react';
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

export function RomajiReference() {
  const { t } = useLocalization();
  const [page, setPage] = useState<'kana' | 'symbols'>('kana');
  return (
    <>
      <div
        className="keyboard-reference-pages"
        role="group"
        aria-label={t('Keyboard reference sections')}
      >
        <button
          type="button"
          className={page === 'kana' ? 'active' : ''}
          aria-pressed={page === 'kana'}
          onClick={() => setPage('kana')}
        >
          {t('Kana layout')}
        </button>
        <button
          type="button"
          className={page === 'symbols' ? 'active' : ''}
          aria-pressed={page === 'symbols'}
          onClick={() => setPage('symbols')}
        >
          {t('Symbols')}
        </button>
      </div>
      {page === 'kana' ? (
        <>
          {' '}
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
      ) : (
        <>
          {' '}
          <div className="keyboard-symbols">
            {Object.entries(KANA_SYMBOLS).map(([key, value]) => (
              <div className="keyboard-key" key={key}>
                <kbd>{key}</kbd>
                <span>→</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p>{t('Other Japanese symbols (select and copy):')}</p>
          <div className="keyboard-extra-symbols">ヽ ヾ ゝ ゞ</div>
        </>
      )}
    </>
  );
}
