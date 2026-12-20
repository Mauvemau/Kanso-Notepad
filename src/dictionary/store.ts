import { emptyDictionary, type DictionaryData } from './models';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('kanso-mydictionary', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('dictionary');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other MyDictionary tabs and try again.'));
  });
}

export async function loadDictionary(): Promise<DictionaryData> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('dictionary', 'readonly');
      const request = transaction.objectStore('dictionary').get('library');
      transaction.oncomplete = () => resolve(request.result ?? emptyDictionary());
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function saveDictionary(
  update: (data: DictionaryData) => DictionaryData,
): Promise<DictionaryData> {
  const database = await openDatabase();
  try {
    return await new Promise<DictionaryData>((resolve, reject) => {
      const transaction = database.transaction('dictionary', 'readwrite');
      const store = transaction.objectStore('dictionary');
      const request = store.get('library');
      let next: DictionaryData;
      request.onsuccess = () => {
        try {
          next = update(request.result ?? emptyDictionary());
          store.put(next, 'library');
        } catch (error) {
          // Reject validation failures without reporting an uncaught IndexedDB handler error.
          transaction.abort();
          reject(error);
        }
      };
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}
