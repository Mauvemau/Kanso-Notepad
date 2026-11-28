import type { ReadingSegment, FuriganaAnnotation } from './models';

/** Match actual ideographs (including rare kanji), not kana, radicals, or emoji. */
export function hasKanji(surface: string): boolean {
  return /[\p{Unified_Ideograph}〇]/u.test(surface);
}

export function splitKanjiReading(
  surface: string,
  reading: string,
): { surface: string; reading?: string }[] {
  // Converter candidates also include katakana, symbols, and emoji. They remain
  // valid insertion choices, but must never create a furigana override.
  if (!hasKanji(surface)) return [{ surface }];
  let suffixLength = 0;
  while (suffixLength < surface.length && suffixLength < reading.length) {
    const surfaceChar = surface[surface.length - suffixLength - 1];
    const readingChar = reading[reading.length - suffixLength - 1];
    if (!/[ぁ-ゖァ-ヺー]/.test(surfaceChar) || surfaceChar !== readingChar) break;
    suffixLength++;
  }
  const kanjiSurface = surface.slice(0, surface.length - suffixLength);
  const kanjiReading = reading.slice(0, reading.length - suffixLength);
  if (!kanjiSurface || !kanjiReading) return [{ surface }];
  return [
    { surface: kanjiSurface, reading: kanjiReading },
    ...(suffixLength ? [{ surface: surface.slice(-suffixLength) }] : []),
  ];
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
