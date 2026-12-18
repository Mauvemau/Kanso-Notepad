import type { Conjugation, WordKind } from './models';
import type { ReadingTarget } from './conjugationDraft';
import { buildConjugationTable, type TableReading } from './conjugationTableModel';
import { isFormCategory } from './conjugationForms';
import { ReadingText } from './ReadingColors';
import { useDictionaryText } from './text';
import { ToolbarIcon } from '../components/ToolbarIcon';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';
import './ConjugationTable.css';

type Props = {
  written: string;
  readings: string[];
  forms: Conjugation[];
  kind: WordKind;
  grammar: string;
  onEdit?: (target: ReadingTarget) => void;
  onRemove?: (target: ReadingTarget) => void;
};
export function ConjugationTable({
  written,
  readings,
  forms,
  kind,
  grammar,
  onEdit,
  onRemove,
}: Props) {
  const t = useDictionaryText();
  const table = buildConjugationTable(written, readings, forms, kind, grammar);
  const values = (items: TableReading[]) =>
    items.length ? (
      items.map((item) => (
        <div className="conjugation-cell-item" key={item.key}>
          <div className="conjugation-cell-value">
            {item.written !== item.reading && <span lang="ja">{item.written}</span>}
            {item.reading && (
              <ReadingText
                written={item.written}
                reading={item.reading}
                showRecognition={item.target.type === 'base'}
              />
            )}
          </div>
          {(onEdit || onRemove) && (
            <span className="conjugation-cell-actions">
              {onEdit && (
                <button
                  type="button"
                  aria-label={`${t('edit')} · ${item.written} · ${item.reading}`}
                  onClick={() => onEdit(item.target)}
                >
                  {t('edit')}
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  aria-label={`${t('remove')} · ${item.written} · ${item.reading}`}
                  title={t('remove')}
                  onClick={() => onRemove(item.target)}
                >
                  <ToolbarIcon src={closeIcon} />
                </button>
              )}
            </span>
          )}
        </div>
      ))
    ) : (
      <span className="dictionary-muted" title={t('notRecorded')}>
        —
      </span>
    );
  return (
    <div
      className="conjugation-table-scroll"
      role="region"
      aria-label={t('conjugationTable')}
      tabIndex={0}
    >
      <table className="conjugation-table">
        <thead>
          <tr>
            <th scope="col">{t('tableForm')}</th>
            <th scope="col">{t('plainStyle')}</th>
            <th scope="col">{t('politeStyle')}</th>
          </tr>
        </thead>
        <tbody>
          {!!table.base.length && (
            <tr>
              <th scope="row">{t('baseForm')}</th>
              <td colSpan={2}>{values(table.base)}</td>
            </tr>
          )}
          {table.rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{t(row.label)}</th>
              <td>{values(row.plainValues)}</td>
              <td>{values(row.politeValues)}</td>
            </tr>
          ))}
          {table.additional.map((form) => (
            <tr key={form.id}>
              <th scope="row">
                {isFormCategory(form.category) && form.category !== 'customForm'
                  ? t(form.category)
                  : form.label}
              </th>
              <td colSpan={2}>
                {values([
                  {
                    key: form.id,
                    written: form.written,
                    reading: form.reading,
                    target: { type: 'form', id: form.id },
                  },
                ])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
