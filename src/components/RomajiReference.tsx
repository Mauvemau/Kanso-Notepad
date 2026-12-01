import { useState } from 'react';
import { KANA_SYMBOLS, ROMAJI_TO_HIRAGANA } from '../inputEngine';
import { useLocalization } from '../i18n/Localization';

const basicRows = [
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
];
const voicedRows = [
  ['ga', 'gi', 'gu', 'ge', 'go'],
  ['za', 'ji', 'zu', 'ze', 'zo'],
  ['da', 'di', 'du', 'de', 'do'],
  ['ba', 'bi', 'bu', 'be', 'bo'],
  ['pa', 'pi', 'pu', 'pe', 'po'],
  ['vu', '', '', '', ''],
];
const aliases = new Map<string, string[]>();
for (const [key, kana] of Object.entries(ROMAJI_TO_HIRAGANA)) {
  if (!/^[a-z]+$/.test(key)) continue;
  aliases.set(kana, [...(aliases.get(kana) ?? []), key]);
}
const combinations = [...aliases].filter(([kana]) => kana.length > 1);
const pages = {
  basic: 'Basic kana',
  voiced: 'Voiced kana',
  combinations: 'Combinations',
  symbols: 'Symbols',
} as const;

export function RomajiReference() {
  const { t } = useLocalization();
  const [page, setPage] = useState<keyof typeof pages>('basic');
  const rows = page === 'voiced' ? voicedRows : basicRows;
  const half = Math.ceil(rows.length / 2);
  return (
    <div className="romaji-reference">
      <div
        className="keyboard-reference-pages"
        role="group"
        aria-label={t('Keyboard reference sections')}
      >
        {Object.entries(pages).map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={page === key ? 'active' : ''}
            aria-pressed={page === key}
            onClick={() => setPage(key as keyof typeof pages)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div className="romaji-reference-content">
        {page === 'basic' || page === 'voiced' ? (
          <div className="romaji-kana-groups">
            {[rows.slice(0, half), rows.slice(half)].map((group, index) => (
              <div className="kana-keyboard-grid" key={index}>
                {group.flatMap((row, rowIndex) =>
                  row.map((key, column) => {
                    const kana = ROMAJI_TO_HIRAGANA[key];
                    return (
                      <div
                        className={`kana-key ${key ? '' : 'empty'}`}
                        key={`${rowIndex}-${column}`}
                      >
                        {key && (
                          <>
                            <strong>{kana}</strong>
                            <kbd>{aliases.get(kana)?.join(' / ')}</kbd>
                          </>
                        )}
                      </div>
                    );
                  }),
                )}
              </div>
            ))}
          </div>
        ) : page === 'combinations' ? (
          <div className="keyboard-combinations">
            {combinations.map(([kana, keys]) => (
              <div className="keyboard-key" key={kana}>
                <strong>{kana}</strong>
                <kbd>{keys.join(' / ')}</kbd>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="keyboard-symbols">
              {Object.entries(KANA_SYMBOLS).map(([key, kana]) => (
                <div className="keyboard-key" key={key}>
                  <kbd>{key}</kbd>
                  <span>→</span>
                  <strong>{kana}</strong>
                </div>
              ))}
            </div>
            <p>{t('Other Japanese symbols (select and copy):')}</p>
            <div className="keyboard-extra-symbols">ヽ ヾ ゝ ゞ</div>
          </>
        )}
      </div>
    </div>
  );
}
