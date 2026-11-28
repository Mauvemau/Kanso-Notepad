import type { ReadingSegment, FuriganaAnnotation } from './models';

/** Match actual ideographs (including rare kanji), not kana, radicals, or emoji. */
export function hasKanji(surface: string): boolean {
  return /[\p{Unified_Ideograph}〇]/u.test(surface);
}

type ReadingPart = { surface: string; reading?: string };
type Alignment = { count: number; parts: ReadingPart[] };
const kanaRun = /[ぁ-ゖァ-ヺー]+|[^ぁ-ゖァ-ヺー]+/gu;
const kanaPrefix = /^[ぁ-ゖァ-ヺー]+/u;
const kanaSuffix = /[ぁ-ゖァ-ヺー]+$/u;

// Compare kana scripts without changing the supplied reading or its offsets.
function comparableKana(text: string) {
  return text.replace(/[ァ-ヶ]/g, (character) =>
    String.fromCharCode(character.charCodeAt(0) - 0x60),
  );
}

/** Keep a grouped reading when internal kana cannot determine a unique split. */
function groupedReading(surface: string, reading: string): ReadingPart[] {
  const prefix = surface.match(kanaPrefix)?.[0] ?? '';
  const suffix = surface.match(kanaSuffix)?.[0] ?? '';
  const normalized = comparableKana(reading);
  const start = normalized.startsWith(comparableKana(prefix)) ? prefix.length : 0;
  const end = normalized.endsWith(comparableKana(suffix))
    ? reading.length - suffix.length
    : reading.length;
  if (end <= start) return [{ surface, reading }];
  const surfaceEnd = surface.length - (reading.length - end);
  return [
    ...(start ? [{ surface: surface.slice(0, start) }] : []),
    { surface: surface.slice(start, surfaceEnd), reading: reading.slice(start, end) },
    ...(surfaceEnd < surface.length ? [{ surface: surface.slice(surfaceEnd) }] : []),
  ];
}

export function splitKanjiReading(surface: string, reading: string): ReadingPart[] {
  // Converter candidates also include katakana, symbols, and emoji. They remain
  // valid insertion choices, but must never create a furigana override.
  if (!hasKanji(surface) || !reading) return [{ surface }];
  const tokens = [...surface.matchAll(kanaRun)].map(([value]) => ({
    surface: value,
    literal: !hasKanji(value),
    comparable: comparableKana(value),
  }));
  const normalized = comparableKana(reading);
  const memo = new Map<string, Alignment>();
  const minimumRemaining = new Array<number>(tokens.length + 1).fill(0);
  for (let index = tokens.length - 1; index >= 0; index--) {
    minimumRemaining[index] =
      minimumRemaining[index + 1] + (tokens[index].literal ? tokens[index].surface.length : 1);
  }

  const align = (index: number, offset: number): Alignment => {
    if (index === tokens.length) return { count: offset === reading.length ? 1 : 0, parts: [] };
    const key = `${index}:${offset}`;
    const cached = memo.get(key);
    if (cached) return cached;
    const token = tokens[index];
    let result: Alignment = { count: 0, parts: [] };
    if (token.literal) {
      if (normalized.startsWith(token.comparable, offset)) {
        const rest = align(index + 1, offset + token.surface.length);
        result = { count: rest.count, parts: [{ surface: token.surface }, ...rest.parts] };
      }
    } else {
      const last = index === tokens.length - 1;
      const limit = reading.length - minimumRemaining[index + 1];
      for (let end = last ? reading.length : offset + 1; end <= limit; end++) {
        if (end <= offset) continue;
        const next = tokens[index + 1];
        if (next?.literal && !normalized.startsWith(next.comparable, end)) continue;
        const rest = align(index + 1, end);
        if (!rest.count) continue;
        if (!result.count)
          result.parts = [
            { surface: token.surface, reading: reading.slice(offset, end) },
            ...rest.parts,
          ];
        // Two possible alignments are enough to establish ambiguity. Memoization
        // avoids repeatedly exploring the same suffix for repeated kana anchors.
        result.count = Math.min(2, result.count + rest.count);
        if (result.count === 2) break;
      }
    }
    memo.set(key, result);
    return result;
  };

  const result = align(0, 0);
  return result.count === 1 ? result.parts : groupedReading(surface, reading);
}
export function makeFuriganaAnnotations(
  text: string,
  segmentsByLine: ReadingSegment[][],
): FuriganaAnnotation[] {
  const annotations: FuriganaAnnotation[] = [];
  let lineStart = 0;
  text.split('\n').forEach((line, lineIndex) => {
    let cursor = 0;
    for (const segment of segmentsByLine[lineIndex] ?? []) {
      const options = [...new Set([...(segment.candidates ?? []), segment.key])].sort(
        (a, b) => b.length - a.length,
      );
      const match = options
        .flatMap((surface) => (surface ? [{ surface, index: line.indexOf(surface, cursor) }] : []))
        .filter((item) => item.index >= 0)
        .sort((a, b) => a.index - b.index || b.surface.length - a.surface.length)[0];
      if (!match) continue;
      const { surface } = match;
      // Only readings that contain kanji need a ruby annotation.
      if (hasKanji(surface)) {
        let offset = lineStart + match.index;
        for (const part of splitKanjiReading(surface, segment.key)) {
          if (part.reading)
            annotations.push({ start: offset, surface: part.surface, reading: part.reading });
          offset += part.surface.length;
        }
      }
      cursor = match.index + surface.length;
    }
    lineStart += line.length + 1;
  });
  return annotations;
}
