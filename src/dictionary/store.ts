import { emptyDictionary, type DictionaryData, type Vocabulary } from './models';
import { dictionaryChanges } from './dictionaryChanges';

const DATABASE = 'kanso-mydictionary';
const VERSION = 2;
type Metadata = { sources: string[]; categories?: string[]; revision: number };
let connection: Promise<IDBDatabase> | null = null;
let snapshot: { revision: number; data: DictionaryData } | null = null;
const metadata = (data: DictionaryData, revision: number): Metadata => ({
  sources: data.sources,
  ...(data.categories === undefined ? {} : { categories: data.categories }),
  revision,
});
const fromRecords = (entries: Vocabulary[], meta?: Metadata, order?: string[]): DictionaryData => {
  if (order) {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    entries = [];
    for (const id of order) {
      const entry = byId.get(id);
      if (entry) {
        entries.push(entry);
        byId.delete(id);
      }
    }
    entries.push(...byId.values());
  }
  return {
    entries,
    sources: meta?.sources ?? [],
    ...(meta?.categories === undefined ? {} : { categories: meta.categories }),
  };
};

function openDatabase(): Promise<IDBDatabase> {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      const entries = db.createObjectStore('entries', { keyPath: 'id' });
      const meta = db.createObjectStore('metadata');
      const tx = request.transaction!;
      if (!db.objectStoreNames.contains('dictionary')) {
        db.createObjectStore('dictionary');
        meta.put(metadata(emptyDictionary(), 0), 'library');
        return;
      }
      const legacy = tx.objectStore('dictionary');
      const read = legacy.get('library');
      read.onsuccess = () => {
        try {
          const data: DictionaryData = read.result ?? emptyDictionary();
          for (const entry of data.entries) entries.put(entry);
          meta.put(metadata(data, 0), 'library');
          meta.put(
            data.entries.map((entry) => entry.id),
            'order',
          );
          // The upgrade is atomic: any failure rolls back to the original library.
          legacy.delete('library');
        } catch {
          tx.abort();
        }
      };
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = null;
        snapshot = null;
      };
      db.onclose = () => {
        connection = null;
        snapshot = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      connection = null;
      reject(request.error);
    };
    request.onblocked = () => {
      connection = null;
      reject(new Error('Close other MyDictionary tabs and try again.'));
    };
  });
  return connection;
}

/** Check metadata before cloning records, including when the window regains focus. */
export async function loadDictionary(): Promise<DictionaryData> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['entries', 'metadata'], 'readonly');
    const read = tx.objectStore('metadata').get('library');
    let result: DictionaryData;
    let revision = 0;
    read.onsuccess = () => {
      const meta: Metadata | undefined = read.result;
      revision = meta?.revision ?? 0;
      if (snapshot?.revision === revision) {
        result = snapshot.data;
        return;
      }
      const records = tx.objectStore('entries').getAll();
      const order = tx.objectStore('metadata').get('order');
      order.onsuccess = () => {
        const loaded = fromRecords(records.result, meta, order.result);
        result = snapshot ? dictionaryChanges(snapshot.data, loaded).data : loaded;
      };
    };
    tx.oncomplete = () => {
      snapshot = { revision, data: result };
      resolve(result);
    };
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

/** Write only changed records, using a single transaction and the latest revision across tabs. */
export async function saveDictionary(
  update: (data: DictionaryData) => DictionaryData,
): Promise<DictionaryData> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['entries', 'metadata'], 'readwrite');
    const metaStore = tx.objectStore('metadata');
    const entriesStore = tx.objectStore('entries');
    const read = metaStore.get('library');
    let result: DictionaryData;
    let revision = 0;
    const apply = (previous: DictionaryData) => {
      try {
        const changes = dictionaryChanges(previous, update(previous));
        result = changes.data;
        for (const entry of changes.put) entriesStore.put(entry);
        for (const id of changes.remove) entriesStore.delete(id);
        if (changes.orderChanged)
          metaStore.put(
            result.entries.map((entry) => entry.id),
            'order',
          );
        if (
          changes.put.length ||
          changes.remove.length ||
          changes.metadataChanged ||
          changes.orderChanged
        ) {
          revision++;
          metaStore.put(metadata(result, revision), 'library');
        }
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
    read.onsuccess = () => {
      const meta: Metadata | undefined = read.result;
      revision = meta?.revision ?? 0;
      if (snapshot?.revision === revision) {
        apply(snapshot.data);
        return;
      }
      const records = entriesStore.getAll();
      const order = metaStore.get('order');
      order.onsuccess = () => {
        const loaded = fromRecords(records.result, meta, order.result);
        apply(snapshot ? dictionaryChanges(snapshot.data, loaded).data : loaded);
      };
    };
    tx.oncomplete = () => {
      snapshot = { revision, data: result };
      resolve(result);
    };
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
