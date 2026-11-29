import { openBrowserDatabase, sessionStoreName } from './browserDatabase';

export type SessionDocument = {
  id: number;
  name: string;
  path: string | null;
  text: string;
  dirty: boolean;
  browserId?: string | null;
  rubyOverrides?: { start: number; surface: string; reading: string }[];
};
export type SessionSnapshot = {
  version: 1;
  settingsRevision?: number;
  docs: SessionDocument[];
  /** Notes from an older session beyond the open-tab limit, recovered as tabs close. */
  pendingDocs?: SessionDocument[];
  active: number;
  mode: 'kana' | 'system';
  lineNumbers: boolean;
  furiganaEnabled?: boolean;
  furiganaPosition?: 'top' | 'bottom';
  kanjiSuggestionsEnabled?: boolean;
  compositionEnabled?: boolean;
  fontSize?: number;
  conversionBoundaries?: Record<number, { end: number; prefix: string }>;
};

const sessionKey = 'current';

export async function loadSession(): Promise<SessionSnapshot | null> {
  if (window.kanso?.loadSession) return window.kanso.loadSession();
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(sessionStoreName, 'readonly');
    const request = transaction.objectStore(sessionStoreName).get(sessionKey);
    request.onsuccess = () => {
      db.close();
      resolve((request.result as SessionSnapshot | undefined) ?? null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Could not read browser session storage.'));
    };
  });
}

export async function saveSession(snapshot: SessionSnapshot): Promise<void> {
  if (window.kanso?.saveSession) {
    await window.kanso.saveSession(snapshot);
    return;
  }
  const db = await openBrowserDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(sessionStoreName, 'readwrite');
    transaction.objectStore(sessionStoreName).put(snapshot, sessionKey);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error ?? new Error('Could not save browser session.'));
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error ?? new Error('Browser session save was cancelled.'));
    };
  });
}
