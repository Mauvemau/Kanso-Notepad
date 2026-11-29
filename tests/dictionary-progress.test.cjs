const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const { gzipSync } = require('node:zlib');

const workerSource = fs.readFileSync(
  path.join(__dirname, '../public/vendor/hechima/hechima-worker.js'),
  'utf8',
);

function worker(fetchResponse) {
  const progress = [];
  const self = {
    location: { href: 'http://localhost/worker.js' },
    postMessage: (m) => progress.push(m),
  };
  const context = vm.createContext({
    self,
    fetch: fetchResponse,
    URL,
    Uint8Array,
    Response,
    ReadableStream,
    DecompressionStream,
  });
  vm.runInContext(
    workerSource.replace(/\}\)\(\);\s*$/, 'self.fetchDictionaryBody = fetchDictionaryBody; })();'),
    context,
  );
  return { fetch: self.fetchDictionaryBody, progress };
}

function streamedResponse(chunks, headers) {
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(Uint8Array.from(chunk));
        controller.close();
      },
    }),
    { headers },
  );
}

test('uncompressed dictionary downloads keep byte-based percentages and report completion', async () => {
  const client = worker(async () =>
    streamedResponse(
      [
        [1, 2],
        [3, 4],
      ],
      { 'content-length': '4' },
    ),
  );
  assert.deepEqual([...(await client.fetch('dictionary', false))], [1, 2, 3, 4]);
  assert.deepEqual(
    client.progress.map(({ loaded, total }) => [loaded, total]),
    [
      [2, 4],
      [4, 4],
      [4, 4],
    ],
  );
});

test('HTTP gzip downloads do not compare decoded bytes to the compressed Content-Length', async () => {
  const dictionary = Buffer.alloc(4096, 65);
  const compressed = gzipSync(dictionary);
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-encoding': 'gzip', 'content-length': compressed.length });
    res.end(compressed);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const client = worker(fetch);
    const result = await client.fetch(
      `http://127.0.0.1:${server.address().port}/dictionary`,
      false,
    );
    assert.deepEqual(Buffer.from(result), dictionary);
    const updates = client.progress.slice(0, -1);
    assert.ok(updates.length > 0);
    assert.ok(updates.every(({ total }) => total === 0));
    assert.equal(client.progress.at(-1).loaded, dictionary.length);
    assert.equal(client.progress.at(-1).total, dictionary.length);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('missing or inaccurate totals become indeterminate without exceeding 100%', async () => {
  for (const headers of [{}, { 'content-length': '1' }, { 'content-length': 'invalid' }]) {
    const client = worker(async () =>
      streamedResponse(
        [
          [1, 2],
          [3, 4],
        ],
        headers,
      ),
    );
    await client.fetch('dictionary', false);
    assert.ok(client.progress.slice(0, -1).every(({ total }) => total === 0));
    assert.equal(client.progress.at(-1).total, 4);
  }
});

test('precompressed .gz dictionary files still decompress and finish normally', async () => {
  const dictionary = Buffer.from('dictionary test data');
  const compressed = gzipSync(dictionary);
  const client = worker(async () =>
    streamedResponse([compressed], { 'content-length': String(compressed.length) }),
  );
  const result = await client.fetch('dictionary.gz', true);
  assert.deepEqual(Buffer.from(result), dictionary);
  assert.equal(client.progress[0].total, compressed.length);
  assert.equal(client.progress.at(-1).total, dictionary.length);
});
