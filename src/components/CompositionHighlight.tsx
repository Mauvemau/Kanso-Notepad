import type { CompositionRange } from '../composition';

export function CompositionHighlight({
  text,
  range,
  fontSize,
  furigana,
  scrollTop,
  scrollLeft,
}: {
  text: string;
  range: CompositionRange;
  fontSize: number;
  furigana: boolean;
  scrollTop: number;
  scrollLeft: number;
}) {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return null;
  context.font = `${fontSize}px "Noto Sans JP Variable", "Yu Gothic UI", Meiryo, sans-serif`;
  const measure = (value: string) =>
    context.measureText(value).width + Array.from(value).length * fontSize * 0.015;
  const prefix = text.slice(0, range.start);
  const line = prefix.split('\n').length - 1;
  const lineHeight = fontSize * (furigana ? 2.6667 : 1.85);
  return (
    <div
      aria-hidden="true"
      className="composition-highlight"
      style={{
        left: 22 + measure(prefix.slice(prefix.lastIndexOf('\n') + 1)) - scrollLeft,
        top: 17 + line * lineHeight + (lineHeight - fontSize * 1.4) / 2 - scrollTop,
        width: measure(text.slice(range.start, range.end)),
        height: fontSize * 1.4,
      }}
    />
  );
}
