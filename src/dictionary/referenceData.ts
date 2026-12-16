import type { KanjiEntry } from './models';

export type KanjiReferenceData = { entries: KanjiEntry[]; date: string };
export type WholeWordReadings = Record<string, string[]>;
let kanjiRequest: Promise<KanjiReferenceData> | null = null;
let wholeWordRequest: Promise<{ entries: WholeWordReadings }> | null = null;
const vocabularyRequests = new Map<string, Promise<{ entries: WholeWordReadings }>>();

async function fetchData<T>(file: string): Promise<T> {
  const response = await fetch(new URL(`dictionary/${file}`, document.baseURI));
  if (!response.ok) throw new Error('Reading reference unavailable');
  return response.json() as Promise<T>;
}

export function loadKanjiReference() {
  kanjiRequest ??= fetchData<KanjiReferenceData>('kanjidic.json').catch((error) => {
    kanjiRequest = null;
    throw error;
  });
  return kanjiRequest;
}

export function loadWholeWordReadings() {
  wholeWordRequest ??= fetchData<{ entries: WholeWordReadings }>('whole-word-readings.json').catch(
    (error) => {
      wholeWordRequest = null;
      throw error;
    },
  );
  return wholeWordRequest;
}

export function loadVocabularyReadings(written: string) {
  const shard = ((written.codePointAt(0) ?? 0) % 64).toString(16).padStart(2, '0');
  let request = vocabularyRequests.get(shard);
  if (!request) {
    request = fetchData<{ entries: WholeWordReadings }>(`vocabulary-readings/${shard}.json`).catch(
      (error) => {
        vocabularyRequests.delete(shard);
        throw error;
      },
    );
    vocabularyRequests.set(shard, request);
  }
  return request;
}
