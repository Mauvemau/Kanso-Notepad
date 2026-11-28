const databaseName = 'kanso-notepad';
const databaseVersion = 2;

export const sessionStoreName = 'sessions';
export const savedDocumentStoreName = 'saved-documents';

export function openBrowserDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(sessionStoreName))
        database.createObjectStore(sessionStoreName);
      if (!database.objectStoreNames.contains(savedDocumentStoreName))
        database.createObjectStore(savedDocumentStoreName, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open browser storage.'));
    request.onblocked = () =>
      reject(new Error('Close other Kanso tabs to finish updating browser storage.'));
  });
}
