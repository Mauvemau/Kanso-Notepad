/// <reference types="vite/client" />
interface Window {
  Hechima?: {
    connectWorker: (
      worker: Worker,
      options?: { maxCands?: number; onProgress?: (loaded: number, total: number) => void },
    ) => {
      init: (paths?: {
        wasmJs?: string;
        dataUrl?: string;
        learning?: boolean;
        scope?: string;
      }) => Promise<unknown>;
      convert: (
        reading: string,
      ) => Promise<{ key: string; candidates?: string[]; costs?: number[] }[] | null>;
      reconvert: (
        surface: string,
      ) => Promise<{ key: string; candidates?: string[]; costs?: number[] }[] | null>;
      learn: (segments: { key: string; value: string }[]) => Promise<boolean>;
    };
  };
  kanso?: {
    setLanguage: (language: 'en' | 'es' | 'pt') => Promise<void>;
    getLanguage: () => Promise<'en' | 'es' | 'pt'>;
    takeFileLaunches: () => Promise<
      (
        | { path: string; name: string; content: string; error?: never }
        | { path: string; error: string }
      )[]
    >;
    onFileLaunch: (callback: () => void) => () => void;
    openFile: () => Promise<{ path: string; name: string; content: string } | null>;
    saveFile: (path: string, content: string) => Promise<{ path: string; name: string }>;
    saveAs: (name: string) => Promise<{ path: string; name: string } | null>;
    loadSession: () => Promise<import('./sessionStore').SessionSnapshot | null>;
    saveSession: (snapshot: import('./sessionStore').SessionSnapshot) => Promise<void>;
    onMenuAction: (callback: (action: string) => void) => () => void;
    onCloseRequested: (callback: () => void) => () => void;
    confirmClose: () => void;
  };
}
