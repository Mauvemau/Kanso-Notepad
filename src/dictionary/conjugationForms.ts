import type { Conjugation, WordKind } from './models';

export const formLabels = {
  plainNegative: 'Plain negative',
  plainPast: 'Plain past',
  plainPastNegative: 'Plain past negative',
  politeNonPast: 'Polite non-past',
  politePast: 'Polite past',
  politeNegative: 'Polite negative',
  politePastNegative: 'Polite past negative',
  teForm: 'て / で form',
  potentialForm: 'Potential',
  passiveForm: 'Passive',
  causativeForm: 'Causative',
  conditionalForm: 'Conditional',
  volitionalForm: 'Volitional',
  imperativeForm: 'Imperative',
  adverbForm: 'Adverbial form',
  attributiveForm: 'Before a noun',
  customForm: '',
} as const;
export type FormCategory = keyof typeof formLabels;
export type FormGroup = 'plainForms' | 'politeForms' | 'additionalForms';
const plain: FormCategory[] = ['plainNegative', 'plainPast', 'plainPastNegative'];
const polite: FormCategory[] = [
  'politeNonPast',
  'politePast',
  'politeNegative',
  'politePastNegative',
];

export function conjugationGroups(
  kind: WordKind,
): { key: FormGroup; categories: FormCategory[] }[] {
  const additional: FormCategory[] =
    kind === 'verb'
      ? [
          'teForm',
          'potentialForm',
          'passiveForm',
          'causativeForm',
          'conditionalForm',
          'volitionalForm',
          'imperativeForm',
          'customForm',
        ]
      : ['teForm', 'adverbForm', 'attributiveForm', 'conditionalForm', 'customForm'];
  return [
    { key: 'plainForms', categories: plain },
    { key: 'politeForms', categories: polite },
    { key: 'additionalForms', categories: additional },
  ];
}

export function conjugationGroup(form: Conjugation): FormGroup {
  if (plain.includes(form.category as FormCategory)) return 'plainForms';
  if (polite.includes(form.category as FormCategory)) return 'politeForms';
  return 'additionalForms';
}

export function isFormCategory(value: string | undefined): value is FormCategory {
  return !!value && Object.hasOwn(formLabels, value);
}
