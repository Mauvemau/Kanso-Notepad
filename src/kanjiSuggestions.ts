export type ConversionSegment = { key: string; candidates?: string[]; costs?: number[] };
export type CandidatePath = { text: string; segments: { key: string; value: string }[] };

/** Build a short list of sentence candidates from the converter's ranked segments. */
export function combineCandidates(segments: ConversionSegment[], limit = 20): CandidatePath[] {
  let paths: { text: string; score: number; segments: { key: string; value: string }[] }[] = [
    { text: '', score: 0, segments: [] },
  ];
  for (const segment of segments) {
    const options = segment.candidates?.length ? segment.candidates : [segment.key];
    const expanded = paths.flatMap((path) =>
      options.slice(0, 12).map((text, index) => ({
        text: path.text + text,
        score: path.score + index,
        segments: [...path.segments, { key: segment.key, value: text }],
      })),
    );
    expanded.sort((a, b) => a.score - b.score);
    paths = expanded.slice(0, limit);
  }
  const unique = new Map<string, CandidatePath>();
  for (const { text, segments: choices } of paths)
    if (text && !unique.has(text)) unique.set(text, { text, segments: choices });
  return [...unique.values()].slice(0, limit);
}

export function trailingKanaBeforeCaret(
  text: string,
  caret: number,
  startFloor = 0,
): { reading: string; start: number; end: number } | null {
  const before = text.slice(0, caret);
  const match = before.match(/[ぁ-ゖァ-ヺー]+$/u);
  if (!match) return null;
  const start = Math.max(caret - match[0].length, startFloor);
  const reading = text.slice(start, caret);
  if (reading.length < 2) return null;
  return { reading, start, end: caret };
}
