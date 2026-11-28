const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { fileArguments, createFileLaunchQueue } = require('../electron/fileLaunch.cjs');

test('file launches preserve Japanese names and spaces and resolve relative paths', () => {
  assert.deepEqual(
    fileArguments(
      [
        'C:\\Apps\\Kanso Notepad.exe',
        '--updated',
        '日本語 notes.kwtxt',
        'C:\\Notes\\other.TXT',
        '日本語 notes.kwtxt',
        '--bad.kwtxt',
        'unrelated.exe',
      ],
      'C:\\Notes',
      path.win32,
    ),
    ['C:\\Notes\\日本語 notes.kwtxt', 'C:\\Notes\\other.TXT'],
  );
});

test('queued launches survive until consumed, deduplicate, and isolate failed reads', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'kanso-launch-'));
  try {
    const file = path.join(directory, '日本語.kwtxt');
    await fs.writeFile(file, '日本語');
    const queue = createFileLaunchQueue();
    queue.add([file, file]);
    queue.add([path.join(directory, 'missing.kwtxt')]);
    const first = queue.take();
    queue.add([file]);
    const result = await first;
    assert.equal(result.length, 2);
    assert.equal(result[0].content, '日本語');
    assert.match(result[1].error, /ENOENT/);
    assert.equal((await queue.take())[0].content, '日本語');
    assert.deepEqual(await queue.take(), []);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('packaged app queues startup and second-instance files and focuses its existing window', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'kanso-launch-main-'));
  try {
    const startup = path.join(directory, 'startup.kwtxt');
    const second = path.join(directory, '日本語 note.kwtxt');
    await fs.writeFile(startup, 'first');
    await fs.writeFile(second, 'second');
    const main = path.resolve(__dirname, '../electron/main.cjs');
    const nativeRequire = createRequire(main);
    const code = await fs.readFile(main, 'utf8');
    const events = new Map();
    const handlers = new Map();
    const actions = [];
    let ready;
    let ownsInstance = true;
    const electron = {
      app: {
        isPackaged: true,
        requestSingleInstanceLock: () => ownsInstance,
        quit: () => actions.push('quit'),
        on: (name, callback) => events.set(name, callback),
        whenReady: () => ({
          then: (callback) => {
            ready = callback;
          },
        }),
      },
      BrowserWindow: {
        getAllWindows: () => [
          {
            isMinimized: () => true,
            restore: () => actions.push('restore'),
            show: () => actions.push('show'),
            focus: () => actions.push('focus'),
            webContents: { send: (name) => actions.push(name) },
          },
        ],
      },
      ipcMain: { handle: (name, callback) => handlers.set(name, callback), on() {} },
      protocol: { registerSchemesAsPrivileged() {} },
    };
    const run = () =>
      vm.runInNewContext(code, {
        require: (name) => (name === 'electron' ? electron : nativeRequire(name)),
        process: { ...process, argv: ['Kanso Notepad.exe', startup], cwd: () => directory },
        __dirname: path.dirname(main),
      });
    run();
    events.get('second-instance')({}, ['Kanso Notepad.exe', path.basename(second)], directory);
    assert.deepEqual(actions, ['restore', 'show', 'focus', 'file:launch-pending']);
    const files = await handlers.get('file:take-launches')();
    assert.deepEqual(
      files.map((file) => file.content),
      ['first', 'second'],
    );
    assert.deepEqual(await handlers.get('file:take-launches')(), []);
    ownsInstance = false;
    actions.length = 0;
    run();
    await ready();
    assert.deepEqual(actions, ['quit']);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
