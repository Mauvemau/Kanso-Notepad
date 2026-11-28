import { openBrowserDatabase, savedDocumentStoreName } from './browserDatabase';

export type BrowserSavedDocument = { id: string; name: string; content: string; updatedAt: number };

export async function listBrowserDocuments(): Promise<BrowserSavedDocument[]> {
  const database = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(savedDocumentStoreName, 'readonly');
    const request = transaction.objectStore(savedDocumentStoreName).getAll();
    request.onsuccess = () => {
      database.close();
      resolve((request.result as BrowserSavedDocument[]).sort((a, b) => b.updatedAt - a.updatedAt));
    };
    request.onerror = () => {
      database.close();
      reject(request.error ?? new Error('Could not list browser notes.'));
    };
  });
}

export async function saveBrowserDocument(document: BrowserSavedDocument): Promise<void> {
  const database = await openBrowserDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(savedDocumentStoreName, 'readwrite');
    transaction.objectStore(savedDocumentStoreName).put(document);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not save browser note.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Browser note save was cancelled.'));
    };
  });
}

export async function deleteBrowserDocument(id: string): Promise<void> {
  const database = await openBrowserDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(savedDocumentStoreName, 'readwrite');
    transaction.objectStore(savedDocumentStoreName).delete(id);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not delete browser note.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Browser note deletion was cancelled.'));
    };
  });
}
