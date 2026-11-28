export type CompositionRange = { start: number; end: number; reading: string };

/** Per-field submission boundary. Moving the caret explicitly reopens prior kana. */
export class KanaComposition {
  private boundary: { end: number; prefix: string } | null = null;

  navigate() {
    this.boundary = null;
  }

  commit(text: string, caret: number) {
    this.boundary = { end: caret, prefix: text.slice(0, caret) };
  }

  range(text: string, caret: number, selectionEnd = caret): CompositionRange | null {
    if (caret !== selectionEnd) return null;
    if (this.boundary && text.slice(0, this.boundary.end) !== this.boundary.prefix)
      this.boundary = null;
    const lineStart = text.lastIndexOf('\n', caret - 1) + 1;
    const floor = Math.max(
      lineStart,
      this.boundary && caret >= this.boundary.end ? this.boundary.end : 0,
    );
    const match = text.slice(floor, caret).match(/[ぁ-ゖァ-ヺーa-zA-Z]+$/u);
    if (!match) return null;
    return { start: caret - match[0].length, end: caret, reading: match[0] };
  }
}
