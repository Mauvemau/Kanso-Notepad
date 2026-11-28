import { makeFuriganaAnnotations } from '../furigana';
import { sanitizeRubyOverrides } from '../noteFormat';
import type { ReadingSegment, FuriganaAnnotation } from '../models';
export function FuriganaView({
  text,
  segmentsByLine,
  overrides,
  position,
  fontSize,
}: {
  text: string;
  segmentsByLine: ReadingSegment[][];
  overrides: FuriganaAnnotation[];
  position: 'top' | 'bottom';
  fontSize: number;
}) {
  const inferred = makeFuriganaAnnotations(text, segmentsByLine);
  const validOverrides = sanitizeRubyOverrides(text, overrides);
  const annotations = [
    ...inferred.filter(
      (item) =>
        !validOverrides.some(
          (saved) =>
            item.start < saved.start + saved.surface.length &&
            item.start + item.surface.length > saved.start,
        ),
    ),
    ...validOverrides,
  ].sort((a, b) => a.start - b.start);
  const metrics = document.createElement('canvas').getContext('2d');
  const fontFamily = '"Noto Sans JP Variable", "Yu Gothic UI", Meiryo, sans-serif';
  if (metrics) metrics.font = `${fontSize}px ${fontFamily}`;
  const letterSpacing = fontSize * 0.015;
  const measure = (value: string) =>
    metrics
      ? metrics.measureText(value).width + Math.max(0, Array.from(value).length - 1) * letterSpacing
      : Array.from(value).length * 15;
  const measureReading = (value: string) => {
    if (!metrics) return Array.from(value).length * fontSize * 0.6;
    metrics.font = `${fontSize * 0.6}px ${fontFamily}`;
    const width = metrics.measureText(value).width;
    metrics.font = `${fontSize}px ${fontFamily}`;
    return width;
  };
  const placedByLine = new Map<number, { side: 'top' | 'bottom'; left: number; right: number }[]>();
  return (
    <div className={`furigana-view ${position}`} aria-hidden="true">
      {annotations.map((annotation, index) => {
        const before = text.slice(0, annotation.start);
        const line = before.split('\n').length - 1;
        const prefix = before.slice(before.lastIndexOf('\n') + 1);
        const left = 22 + measure(prefix) + measure(annotation.surface) / 2;
        const rubyWidth = measureReading(annotation.reading);
        const bounds = { left: left - rubyWidth / 2 - 2, right: left + rubyWidth / 2 + 2 };
        const placed = placedByLine.get(line) ?? [];
        const overlapCount = (side: 'top' | 'bottom') =>
          placed.filter(
            (item) => item.side === side && bounds.left < item.right && bounds.right > item.left,
          ).length;
        const opposite = position === 'top' ? 'bottom' : 'top';
        const preferredOverlaps = overlapCount(position);
        const oppositeOverlaps = overlapCount(opposite);
        const side =
          preferredOverlaps === 0
            ? position
            : oppositeOverlaps === 0
              ? opposite
              : oppositeOverlaps < preferredOverlaps
                ? opposite
                : position;
        placed.push({ side, ...bounds });
        placedByLine.set(line, placed);
        const lineHeight = fontSize * 2.6667;
        const rubyHeight = fontSize * 0.67;
        const top = 17 + line * lineHeight + (side === 'bottom' ? lineHeight - rubyHeight : 0);
        return (
          <span
            key={`${annotation.start}-${index}`}
            className={`furigana-reading ${side}`}
            style={{ left, top }}
          >
            {annotation.reading}
          </span>
        );
      })}
    </div>
  );
}
