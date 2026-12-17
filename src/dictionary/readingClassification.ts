import { normalizeKana, normalizeReading, type KanjiEntry } from './models.ts';

export type ReadingKind = 'on' | 'kun' | 'whole' | 'unknown' | 'kana';
export type ReadingPart = { text: string; kind: ReadingKind };
type Option = { text: string; kind: 'on' | 'kun' };
const han = (character: string) => /\p{Script=Han}/u.test(character);

function merge(parts: ReadingPart[]): ReadingPart[] {
  const result: ReadingPart[] = [];
  for (const part of parts) {
    const previous = result.at(-1);
    if (previous?.kind === part.kind) previous.text += part.text;
    else result.push({ ...part });
  }
  return result;
}

/** Color only complete, unambiguous reference alignments. A failed match is not a spelling verdict. */
export function classifyReading(
  written: string,
  reading: string,
  reference: ReadonlyMap<string, KanjiEntry>,
  wholeWords: Record<string, string[]>,
): ReadingPart[] {
  const text = reading.normalize('NFKC');
  const key = normalizeReading(text);
  // Keep the original display text while matching without dictionary notation.
  const offsets = [...text.matchAll(/./gu)]
    .filter((match) => normalizeReading(match[0]))
    .flatMap((match) => Array.from({ length: match[0].length }, (_, index) => match.index + index));
  const readingSlice = (start: number, end: number) =>
    text.slice(start === 0 ? 0 : offsets[start], end === key.length ? text.length : offsets[end]);
  const spelling = written.normalize('NFKC').trim();
  const unknown: ReadingPart[] = [{ text, kind: 'unknown' }];
  if (
    Object.hasOwn(wholeWords, spelling) &&
    wholeWords[spelling].some((value) => normalizeReading(value) === key)
  )
    return [{ text, kind: 'whole' }];
  const characters = [...spelling];
  if (!characters.length || characters.length > 40 || key.length > 160) return unknown;
  const memo = new Map<string, ReadingPart[][]>();
  const search = (index: number, offset: number): ReadingPart[][] => {
    if (index === characters.length) return offset === key.length ? [[]] : [];
    const memoKey = `${index}:${offset}`;
    const cached = memo.get(memoKey);
    if (cached) return cached;
    const character = characters[index];
    const literal = normalizeKana(character);
    const options: { text: string; kind: ReadingKind }[] = [];
    if (!han(character)) options.push({ text: literal, kind: 'kana' });
    else {
      const kanji = reference.get(character === '々' ? characters[index - 1] : character);
      for (const kind of ['on', 'kun'] as const) {
        for (const value of kanji?.[kind] ?? []) {
          // KANJIDIC's dot separates a kanji's stem from written okurigana.
          for (const candidate of new Set([value.split('.')[0], value.replaceAll('.', '')])) {
            const base = normalizeReading(candidate);
            if (!base) continue;
            const variants: Option[] = [{ text: base, kind }];
            if (index > 0) {
              const plain = 'かきくけこさしすせそたちつてとはひふへほ';
              const voiced = 'がぎぐげござじずぜぞだぢづでどばびぶべぼ';
              const position = plain.indexOf(base[0]);
              if (position >= 0) variants.push({ text: voiced[position] + base.slice(1), kind });
              if (key[offset - 1] === 'っ' && 'はひふへほ'.includes(base[0])) {
                variants.push({
                  text: 'ぱぴぷぺぽ'['はひふへほ'.indexOf(base[0])] + base.slice(1),
                  kind,
                });
              }
            }
            if (/[くちつ]$/.test(base) && han(characters[index + 1] ?? '')) {
              const shortened = base.slice(0, -1) + 'っ';
              if (
                /[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(
                  key[offset + shortened.length] ?? '',
                )
              ) {
                variants.push({ text: shortened, kind });
              }
            }
            options.push(...variants);
          }
        }
      }
    }
    const results = new Map<string, ReadingPart[]>();
    for (const option of options) {
      if (!option.text || !key.startsWith(option.text, offset)) continue;
      for (const rest of search(index + 1, offset + option.text.length)) {
        const parts = merge([
          { text: readingSlice(offset, offset + option.text.length), kind: option.kind },
          ...rest,
        ]);
        results.set(JSON.stringify(parts), parts);
        if (results.size > 1) break;
      }
      if (results.size > 1) break;
    }
    const paths = [...results.values()];
    memo.set(memoKey, paths);
    return paths;
  };
  const paths = search(0, 0);
  return paths.length === 1 ? paths[0] : unknown;
}
