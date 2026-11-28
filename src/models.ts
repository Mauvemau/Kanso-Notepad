export type Mode = 'kana' | 'system';
export type Doc = {
  id: number;
  name: string;
  path: string | null;
  browserId?: string | null;
  text: string;
  dirty: boolean;
  rubyOverrides: FuriganaAnnotation[];
};
export type ReadingSegment = { key: string; candidates?: string[] };
export type FuriganaAnnotation = { start: number; surface: string; reading: string };
export type DocHistory = { text: string; rubyOverrides: FuriganaAnnotation[] };
