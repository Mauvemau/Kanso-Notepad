import { combineCandidates, type CandidatePath } from '../kanjiSuggestions';

type Connection = ReturnType<NonNullable<Window['Hechima']>['connectWorker']>;
let connection: Connection | null = null;
let starting: Promise<Connection> | null = null;
let scriptLoading: Promise<void> | null = null;

async function getConverter(): Promise<Connection> {
  if (starting) return starting;
  starting = (async () => {
    if (!window.Hechima) {
      scriptLoading ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = new URL('vendor/hechima/hechima.js', document.baseURI).href;
        script.onload = () => resolve();
        script.onerror = () => {
          scriptLoading = null;
          reject(new Error('Conversion engine unavailable'));
        };
        document.head.append(script);
      });
      await scriptLoading;
    }
    if (!window.Hechima) throw new Error('Conversion engine unavailable');
    const worker = new Worker(new URL('vendor/hechima/hechima-worker.js', document.baseURI));
    worker.addEventListener('error', () => {
      worker.terminate();
      connection = null;
      starting = null;
    });
    connection = window.Hechima.connectWorker(worker, { maxCands: 30 });
    try {
      await connection.init({
        wasmJs: new URL('vendor/hechima-wasm/hechima-wasm.js', document.baseURI).href,
        dataUrl: new URL('vendor/hechima-wasm/mozc.data', document.baseURI).href,
        learning: true,
        scope: 'kanso-notepad',
      });
      return connection;
    } catch (error) {
      worker.terminate();
      connection = null;
      throw error;
    }
  })().catch((error) => {
    starting = null;
    throw error;
  });
  return starting;
}

export async function convertKana(reading: string): Promise<CandidatePath[]> {
  const engine = await getConverter();
  return combineCandidates((await engine.convert(reading)) ?? []).filter(
    (item) => item.text !== reading,
  );
}
