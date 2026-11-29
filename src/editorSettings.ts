export const MIN_FONT_SIZE = 10;
export const MAX_FONT_SIZE = 48;
export const MAX_OPEN_TABS = 22;
export const clampFontSize = (size: number) =>
  Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size));
