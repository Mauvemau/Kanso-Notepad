import type { WordKind } from './models.ts';

export const formLabels = {
  plainNonPast: 'Plain non-past',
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
const plain: FormCategory[] = ['plainNonPast', 'plainNegative', 'plainPast', 'plainPastNegative'];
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

export function isFormCategory(value: string | undefined): value is FormCategory {
  return !!value && Object.hasOwn(formLabels, value);
}
