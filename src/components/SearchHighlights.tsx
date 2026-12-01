import { Fragment, useLayoutEffect, useRef, type RefObject } from 'react';
import type { SearchMatch } from '../noteSearch';

/** A text mirror preserves tabs, glyph widths and line breaks without editing the note. */
export function SearchHighlights({
  text,
  matches,
  index,
  scrollTop,
  scrollLeft,
  editor,
  fontSize,
  furigana,
}: {
  text: string;
  matches: SearchMatch[];
  index: number;
  scrollTop: number;
  scrollLeft: number;
  editor: RefObject<HTMLTextAreaElement | null>;
  fontSize: number;
  furigana: boolean;
}) {
  const mirror = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // KanaField attaches its element ref later in this commit. Reveal the match
    // after all sibling refs have been attached, without moving input focus.
    const frame = requestAnimationFrame(() => {
      const mark = mirror.current?.querySelector<HTMLElement>('[data-current="true"]');
      const field = editor.current;
      if (!mark || !field) return;
      const top = mark.offsetTop,
        left = mark.offsetLeft;
      const height = mark.offsetHeight,
        width = mark.offsetWidth;
      if (top < field.scrollTop || top + height > field.scrollTop + field.clientHeight)
        field.scrollTop = Math.max(0, top - field.clientHeight / 2);
      if (left < field.scrollLeft || left + width > field.scrollLeft + field.clientWidth)
        field.scrollLeft = Math.max(0, left - field.clientWidth / 3);
    });
    return () => cancelAnimationFrame(frame);
  }, [matches, index, editor, fontSize, furigana]);
  return (
    <div
      ref={mirror}
      className="search-highlights"
      aria-hidden="true"
      style={{ transform: `translate(${-scrollLeft}px, ${-scrollTop}px)` }}
    >
      {matches.map((match, i) => (
        <Fragment key={match.start}>
          {text.slice(i ? matches[i - 1].end : 0, match.start)}
          <mark data-current={i === index}>{text.slice(match.start, match.end)}</mark>
        </Fragment>
      ))}
      {text.slice(matches.at(-1)?.end ?? 0)}
    </div>
  );
}
