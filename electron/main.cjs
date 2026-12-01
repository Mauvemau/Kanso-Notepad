const { t, loadLanguage, setLanguage, getLanguage } = require('./localization.cjs');
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
const { fileArguments, createFileLaunchQueue } = require('./fileLaunch.cjs');
const isDev = !app.isPackaged;
const launchQueue = createFileLaunchQueue();
const ownsInstance = isDev || app.requestSingleInstanceLock();
if (!ownsInstance) app.quit();
else {
  launchQueue.add(fileArguments(process.argv, process.cwd()));
  app.on('second-instance', (_event, argv, workingDirectory) => {
    launchQueue.add(fileArguments(argv, workingDirectory));
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      win.webContents.send('file:launch-pending');
    }
  });
}
ipcMain.handle('file:take-launches', () => launchQueue.take());
const closeAllowed = new WeakSet();
let sessionWriteQueue = Promise.resolve();

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'kanso',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function sendMenuAction(action) {
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  if (win && !win.isDestroyed()) win.webContents.send('app:menu-action', action);
}

function installContextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    if (!params.isEditable) return;
    const flags = params.editFlags || {};
    const isNoteEditor = params.formControlType === 'text-area';
    const actionItem = (label, action, enabled = true) => ({
      label,
      enabled,
      click: () => sendMenuAction(action),
    });
    const items = isNoteEditor
      ? [
          actionItem(t('Cut'), 'cut', flags.canCut),
          actionItem(t('Copy'), 'copy', flags.canCopy),
          actionItem(t('Paste'), 'paste', flags.canPaste),
          actionItem(t('Delete'), 'delete', flags.canDelete),
          actionItem(t('Select All'), 'select-all', flags.canSelectAll),
        ]
      : [
          { role: 'undo', label: t('Undo'), enabled: flags.canUndo },
          { role: 'redo', label: t('Redo'), enabled: flags.canRedo },
          { type: 'separator' },
          { role: 'cut', label: t('Cut'), enabled: flags.canCut },
          { role: 'copy', label: t('Copy'), enabled: flags.canCopy },
          { role: 'paste', label: t('Paste'), enabled: flags.canPaste },
          { type: 'separator' },
          { role: 'selectAll', label: t('Select All'), enabled: flags.canSelectAll },
        ];
    if (isNoteEditor) {
      const hasHiragana = /[\u3041-\u3096\u309d\u309e]/.test(params.selectionText || '');
      const hasKatakana = /[\u30a1-\u30f6\u30fd\u30fe]/.test(params.selectionText || '');
      if (hasHiragana || hasKatakana) {
        items.push({ type: 'separator' });
        if (hasHiragana) items.push(actionItem(t('Convert to Katakana'), 'to-katakana'));
        if (hasKatakana) items.push(actionItem(t('Convert to Hiragana'), 'to-hiragana'));
      }
      if (params.selectionText?.trim()) {
        if (hasHiragana || hasKatakana) items.push({ type: 'separator' });
        const translateUrl = `https://translate.google.com/?sl=ja&tl=${getLanguage()}&text=${encodeURIComponent(params.selectionText)}&op=translate`;
        items.push({
          label: t('Google Translate'),
          click: () => {
            void shell.openExternal(translateUrl);
          },
        });
      }
    }
    Menu.buildFromTemplate(items).popup({ window: win });
  });
}

function buildMenu() {
  return Menu.buildFromTemplate([
    {
      label: t('File'),
      submenu: [
        { label: t('New'), accelerator: 'CommandOrControl+N', click: () => sendMenuAction('new') },
        {
          label: t('Open…'),
          accelerator: 'CommandOrControl+O',
          click: () => sendMenuAction('open'),
        },
        {
          label: t('Save'),
          accelerator: 'CommandOrControl+S',
          click: () => sendMenuAction('save'),
        },
        {
          label: t('Save As…'),
          accelerator: 'CommandOrControl+Shift+S',
          click: () => sendMenuAction('save-as'),
        },
        {
          label: t('Save All'),
          accelerator: 'CommandOrControl+Alt+S',
          click: () => sendMenuAction('save-all'),
        },
        { type: 'separator' },
        {
          label: t('Exit'),
          click: () =>
            (BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0])?.close(),
        },
      ],
    },
    {
      label: t('Edit'),
      submenu: [
        { label: t('Undo'), click: () => sendMenuAction('undo') },
        { label: t('Redo'), click: () => sendMenuAction('redo') },
        { type: 'separator' },
        { label: t('Cut'), click: () => sendMenuAction('cut') },
        { label: t('Copy'), click: () => sendMenuAction('copy') },
        { label: t('Paste'), click: () => sendMenuAction('paste') },
        { type: 'separator' },
        {
          label: t('Find'),
          accelerator: 'CommandOrControl+F',
          click: () => sendMenuAction('find'),
        },
      ],
    },
    {
      label: t('Window'),
      submenu: [
        {
          label: t('Close'),
          accelerator: 'CommandOrControl+W',
          click: () =>
            (BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0])?.close(),
        },
      ],
    },
  ]);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 720,
    minHeight: 520,
    backgroundColor: '#f5f3ef',
    title: 'Kanso Notepad',
    icon: path.join(__dirname, '../assets/native/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  installContextMenu(win);
  win.on('close', (event) => {
    if (closeAllowed.has(win)) return;
    event.preventDefault();
    const notify = () => {
      if (!win.isDestroyed()) win.webContents.send('app:close-requested');
    };
    if (win.webContents.isLoadingMainFrame()) win.webContents.once('did-finish-load', notify);
    else notify();
  });
  if (isDev) win.loadURL('http://127.0.0.1:5173');
  else win.loadURL('kanso://app/index.html');
  return win;
}

ipcMain.handle('file:open', async () => {
  const result = await dialog.showOpenDialog({
    title: t('Open file'),
    buttonLabel: t('Open'),
    properties: ['openFile'],
    filters: [
      { name: t('Kanso and text files'), extensions: ['kwtxt', 'txt'] },
      { name: t('All files'), extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const filePath = result.filePaths[0];
  return {
    path: filePath,
    name: path.basename(filePath),
    content: await fs.readFile(filePath, 'utf8'),
  };
});
ipcMain.handle('file:save', async (_event, { filePath, content }) => {
  await fs.writeFile(filePath, content, 'utf8');
  return { path: filePath, name: path.basename(filePath) };
});
ipcMain.handle('file:saveAs', async (_event, suggestedName) => {
  const result = await dialog.showSaveDialog({
    title: t('Save file'),
    buttonLabel: t('Save'),
    defaultPath: suggestedName,
    filters: [
      { name: t('Kanso note'), extensions: ['kwtxt'] },
      { name: t('Text file'), extensions: ['txt'] },
    ],
  });
  if (result.canceled || !result.filePath) return null;
  return { path: result.filePath, name: path.basename(result.filePath) };
});
ipcMain.on('app:close-confirmed', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return;
  closeAllowed.add(win);
  win.close();
});

ipcMain.handle('session:load', async () => {
  const filePath = path.join(app.getPath('userData'), 'session.json');
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    throw error;
  }
});
ipcMain.handle('session:save', (_event, snapshot) => {
  const task = sessionWriteQueue.then(async () => {
    const filePath = path.join(app.getPath('userData'), 'session.json');
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = filePath + '.' + randomUUID() + '.tmp';
    await fs.writeFile(temporaryPath, JSON.stringify(snapshot), 'utf8');
    await fs.rename(temporaryPath, filePath);
  });
  sessionWriteQueue = task.catch(() => {});
  return task;
});
ipcMain.handle('app:set-language', async (_event, value) => {
  const pending = setLanguage(value, app.getPath('userData'));
  Menu.setApplicationMenu(buildMenu());
  await pending;
});
ipcMain.handle('app:get-language', () => getLanguage());

app.whenReady().then(async () => {
  if (!ownsInstance) return;
  if (process.platform === 'win32') app.setAppUserModelId('org.kanso.notepad');
  await loadLanguage(
    app.getPath('userData'),
    app.getPreferredSystemLanguages()[0] ?? app.getLocale(),
  );
  if (!isDev)
    protocol.handle('kanso', async (request) => {
      const root = path.resolve(__dirname, '../dist');
      let relative;
      try {
        relative =
          decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '') || 'index.html';
      } catch {
        return new Response('Bad request', { status: 400 });
      }
      const target = path.resolve(root, relative);
      const fromRoot = path.relative(root, target);
      if (fromRoot.startsWith('..') || path.isAbsolute(fromRoot))
        return new Response('Not found', { status: 404 });
      try {
        const body = await fs.readFile(target);
        const extension = path.extname(target).toLowerCase();
        return new Response(body, {
          headers: {
            'content-type': mimeTypes[extension] || 'application/octet-stream',
            'access-control-allow-origin': '*',
          },
        });
      } catch {
        return new Response('Not found', { status: 404 });
      }
    });
  Menu.setApplicationMenu(buildMenu());
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
