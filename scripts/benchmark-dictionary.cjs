/** Manual development-server benchmark. Uses an isolated browser profile; see docs/dictionary-performance.md. */
const { chromium } = require(process.env.KANSO_PLAYWRIGHT_MODULE || 'playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch(
    process.env.KANSO_BROWSER_EXECUTABLE
      ? { executablePath: process.env.KANSO_BROWSER_EXECUTABLE }
      : { channel: 'msedge' },
  );
  const base = (process.env.KANSO_BENCHMARK_URL || 'http://127.0.0.1:4185').replace(/\/$/, '');
  const result = { entries: 23000 };
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    p.setDefaultTimeout(25000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/dictionary/**.json', (r) =>
      r.fulfill({
        json: { entries: r.request().url().endsWith('/kanjidic.json') ? [] : {}, date: 'test' },
      }),
    );
    await p.goto(base + '/favicon.svg');
    result.bytes = await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const entries = Array.from({ length: 23000 }, (_, i) => ({
            id: String(i),
            written: ['日本', '学校', '食べる'][i % 3] + i,
            readings: ['にほん', 'にっぽん'],
            meanings: ['Meaning ' + i, 'Additional meaning'],
            kind: 'word',
            grammar: '',
            conjugations: [],
            sources: ['Book ' + (i % 4)],
            category: 'Category ' + (i % 12),
            notes: 'Practice note '.repeat(12),
            createdAt: i,
            updatedAt: i,
          }));
          const data = {
            entries,
            sources: Array.from({ length: 4 }, (_, i) => 'Book ' + i),
            categories: Array.from({ length: 12 }, (_, i) => 'Category ' + i),
          };
          const bytes = new Blob([JSON.stringify(data)]).size;
          const r = indexedDB.open('kanso-mydictionary', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('dictionary');
          r.onsuccess = () => {
            const db = r.result;
            const tx = db.transaction('dictionary', 'readwrite');
            tx.objectStore('dictionary').put(data, 'library');
            tx.oncomplete = () => {
              db.close();
              resolve(bytes);
            };
            tx.onerror = reject;
          };
        }),
    );
    let start = Date.now();
    await p.goto(base + '/mydictionary/');
    await p.locator('.vocabulary-card').first().waitFor();
    result.migrationAndFirstCardsMs = Date.now() - start;
    await p.waitForTimeout(150);
    result.renderedCards = await p.locator('.vocabulary-card').count();
    result.domElements = await p.locator('*').count();
    assert.ok(result.renderedCards < 100);
    const list = p.locator('.dictionary-results-scroll');
    await list.evaluate((e) => (e.scrollTop = e.scrollHeight));
    await p.waitForTimeout(120);
    assert.ok((await p.locator('.vocabulary-card').count()) < 100);
    await p.locator('#vocabulary-card-0').waitFor();
    result.lastEntryReachable = true;
    start = Date.now();
    await p.reload();
    await p.locator('.vocabulary-card').first().waitFor();
    result.reloadFirstCardsMs = Date.now() - start;
    start = Date.now();
    await p.locator('#vocabulary-search').fill('Meaning 22999');
    await p.waitForFunction(() => document.querySelectorAll('.vocabulary-card').length === 1);
    result.searchMs = Date.now() - start;
    result.storage = await p.evaluate(async () => {
      const store = await import('/src/dictionary/store.ts');
      const before = await store.loadDictionary();
      let puts = 0,
        reads = 0;
      const put = IDBObjectStore.prototype.put,
        get = IDBObjectStore.prototype.getAll;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'entries') puts++;
        return put.apply(this, args);
      };
      IDBObjectStore.prototype.getAll = function (...args) {
        if (this.name === 'entries') reads++;
        return get.apply(this, args);
      };
      const start = performance.now();
      try {
        await store.saveDictionary((previous) => ({
          ...previous,
          entries: previous.entries.map((entry) =>
            entry.id === '100' ? { ...entry, notes: 'edited', updatedAt: Date.now() } : entry,
          ),
        }));
        const next = await store.loadDictionary();
        return {
          saveMs: Math.round(performance.now() - start),
          recordWrites: puts,
          fullLibraryReads: reads,
          unchangedIdentity: before.entries[101] === next.entries[101],
          preservedOrder: next.entries[0].id === '0' && next.entries[22999].id === '22999',
          count: next.entries.length,
        };
      } finally {
        IDBObjectStore.prototype.put = put;
        IDBObjectStore.prototype.getAll = get;
      }
    });
    assert.equal(result.storage.recordWrites, 1);
    assert.equal(result.storage.fullLibraryReads, 0);
    assert.equal(result.storage.unchangedIdentity, true);
    assert.equal(result.storage.preservedOrder, true);
    assert.equal(result.storage.count, 23000);
    await p.locator('#vocabulary-search').fill('');
    await p.waitForTimeout(150);
    await p.getByRole('button', { name: 'Sort', exact: true }).click();
    await p.getByRole('menuitemradio', { name: 'Category', exact: true }).click();
    await p.locator('.vocabulary-category-heading').first().waitFor();
    assert.equal(
      await p.locator('.vocabulary-category-heading').first().innerText(),
      'Category 0\n1,917',
    );
    await p.getByRole('button', { name: 'Select', exact: true }).click();
    start = Date.now();
    await p.getByRole('button', { name: 'Select all results', exact: true }).click();
    await p.waitForFunction(() =>
      document.querySelector('.dictionary-selection-bar strong')?.textContent.includes('23000'),
    );
    result.selectAllMs = Date.now() - start;
    assert.ok((await p.locator('.vocabulary-card').count()) < 100);
    if (process.env.KANSO_BENCHMARK_SCREENSHOT)
      await p.screenshot({ path: process.env.KANSO_BENCHMARK_SCREENSHOT });
    assert.deepEqual(errors, []);
    result.passed = true;
  } catch (e) {
    result.error = String(e.stack);
  } finally {
    await b.close();
    if (process.env.KANSO_BENCHMARK_REPORT)
      fs.writeFileSync(process.env.KANSO_BENCHMARK_REPORT, JSON.stringify(result, null, 2));
    if (!result.passed) process.exitCode = 1;
    console.log(JSON.stringify(result));
  }
})();
