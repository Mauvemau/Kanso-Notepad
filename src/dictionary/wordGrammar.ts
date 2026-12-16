import type { WordKind } from './models';

export type GrammarKind = Exclude<WordKind, 'word'>;
export const grammarOptions = {
  verb: ['godan', 'ichidan', 'irregular', ''],
  adjective: ['iAdj', 'naAdj', 'irregular', ''],
} as const;
export function grammarCategory(kind: GrammarKind, grammar: string): string {
  return (grammarOptions[kind] as readonly string[]).includes(grammar) ? grammar : '';
}
