import { useState } from 'react';
import type { Mode } from '../models';
import type { Conjugation, WordKind } from './models';
import { DictionaryField } from './DictionaryField';
import { ReadingText } from './ReadingColors';
import {
  conjugationGroups,
  conjugationGroup,
  formLabels,
  isFormCategory,
  type FormCategory,
  type FormGroup,
} from './conjugationForms';
import { useDictionaryText } from './text';

type Props = {
  kind: WordKind;
  forms: Conjugation[];
  onChange: (forms: Conjugation[]) => void;
  mode: Mode;
};

function ConjugationGroup({
  group,
  forms,
  allForms,
  onChange,
  mode,
}: {
  group: { key: FormGroup; categories: FormCategory[] };
  forms: Conjugation[];
  allForms: Conjugation[];
  onChange: Props['onChange'];
  mode: Mode;
}) {
  const t = useDictionaryText();
  const [category, setCategory] = useState<FormCategory>(group.categories[0]);
  const [expanded, setExpanded] = useState(forms.length > 0);
  const update = (id: string, field: 'label' | 'written' | 'reading', value: string) =>
    onChange(allForms.map((form) => (form.id === id ? { ...form, [field]: value } : form)));
  return (
    <details
      className="conjugation-group"
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>
        {t(group.key)} <span>{forms.length}</span>
      </summary>
      <div className="conjugation-group-content">
        {forms.map((form) => {
          const label =
            isFormCategory(form.category) && form.category !== 'customForm'
              ? t(form.category)
              : form.label;
          return (
            <section className="conjugation-entry" key={form.id}>
              <div className="dictionary-row">
                {isFormCategory(form.category) && form.category !== 'customForm' ? (
                  <strong>{label}</strong>
                ) : (
                  <input
                    aria-label={t('formName')}
                    placeholder={t('formName')}
                    value={form.label}
                    onChange={(event) => update(form.id, 'label', event.target.value)}
                  />
                )}
                <button
                  type="button"
                  aria-label={`${t('remove')} ${label || t('customForm')}`}
                  onClick={() => onChange(allForms.filter((item) => item.id !== form.id))}
                >
                  ×
                </button>
              </div>
              <div className="dictionary-form-columns">
                <div>
                  <label htmlFor={`conjugation-written-${form.id}`}>{t('form')}</label>
                  <DictionaryField
                    id={`conjugation-written-${form.id}`}
                    label={`${label} · ${t('form')}`}
                    value={form.written}
                    onChange={(value) => update(form.id, 'written', value)}
                    mode={mode}
                  />
                </div>
                <div>
                  <label htmlFor={`conjugation-reading-${form.id}`}>{t('reading')}</label>
                  <DictionaryField
                    id={`conjugation-reading-${form.id}`}
                    label={`${label} · ${t('reading')}`}
                    value={form.reading}
                    onChange={(value) => update(form.id, 'reading', value)}
                    mode={mode}
                    conversions={false}
                  />
                  {!!form.reading && <ReadingText written={form.written} reading={form.reading} />}
                </div>
              </div>
            </section>
          );
        })}
        <div className="conjugation-add-row">
          <select
            aria-label={`${t(group.key)} · ${t('form')}`}
            value={category}
            onChange={(event) => setCategory(event.target.value as FormCategory)}
          >
            {group.categories.map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={`${t('addForm')} · ${t(group.key)}`}
            onClick={() =>
              onChange([
                ...allForms,
                {
                  id: crypto.randomUUID(),
                  category,
                  label: formLabels[category],
                  written: '',
                  reading: '',
                },
              ])
            }
          >
            + {t('addForm')}
          </button>
        </div>
      </div>
    </details>
  );
}

export function ConjugationEditor({ kind, forms, onChange, mode }: Props) {
  const t = useDictionaryText();
  return (
    <section className="conjugation-editor">
      <h3>{t('conjugations')}</h3>
      <p className="dictionary-hint">{t('conjugationHint')}</p>
      {conjugationGroups(kind).map((group) => (
        <ConjugationGroup
          key={`${kind}-${group.key}`}
          group={group}
          forms={forms.filter((form) => conjugationGroup(form) === group.key)}
          allForms={forms}
          onChange={onChange}
          mode={mode}
        />
      ))}
    </section>
  );
}
