import type { Doc, FuriganaAnnotation } from './models';
import { hasKanji, splitKanjiReading } from './furigana.ts';
export const sanitizeRubyOverrides = (text: string, items: unknown): FuriganaAnnotation[] =>
  Array.isArray(items)
    ? items
        .filter(
          (item): item is FuriganaAnnotation =>
            !!item &&
            Number.isInteger((item as FuriganaAnnotation).start) &&
            (item as FuriganaAnnotation).start >= 0 &&
            typeof (item as FuriganaAnnotation).surface === 'string' &&
            (item as FuriganaAnnotation).surface.length > 0 &&
            hasKanji((item as FuriganaAnnotation).surface) &&
            typeof (item as FuriganaAnnotation).reading === 'string' &&
            (item as FuriganaAnnotation).reading.length > 0 &&
            text.slice(
              (item as FuriganaAnnotation).start,
              (item as FuriganaAnnotation).start + (item as FuriganaAnnotation).surface.length,
            ) === (item as FuriganaAnnotation).surface,
        )
        .flatMap((item) => {
          let offset = item.start;
          const annotations: FuriganaAnnotation[] = [];
          for (const part of splitKanjiReading(item.surface, item.reading)) {
            if (part.reading)
              annotations.push({ start: offset, surface: part.surface, reading: part.reading });
            offset += part.surface.length;
          }
          return annotations;
        })
        .sort((a, b) => a.start - b.start)
    : [];
export const decodeKwtxt = (
  content: string,
): { text: string; rubyOverrides: FuriganaAnnotation[] } => {
  try {
    const value = JSON.parse(content);
    if (value?.format === 'kanso-note' && value.version === 1 && typeof value.text === 'string')
      return { text: value.text, rubyOverrides: sanitizeRubyOverrides(value.text, value.furigana) };
  } catch {}
  return { text: content, rubyOverrides: [] };
};
export const encodeDocument = (doc: Doc, name: string) =>
  /\.kwtxt$/i.test(name)
    ? JSON.stringify(
        {
          format: 'kanso-note',
          version: 1,
          text: doc.text,
          furigana: sanitizeRubyOverrides(doc.text, doc.rubyOverrides),
        },
        null,
        2,
      )
    : doc.text;
