const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..');
const english = require('../shared/locales/en.json');
const spanish = require('../shared/locales/es.json');
const portuguese = require('../shared/locales/pt.json');

test('all locales cover the same messages and preserve interpolation placeholders', () => {
  const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const catalog of [spanish, portuguese]) {
    assert.deepEqual(Object.keys(catalog).sort(), Object.keys(english).sort());
    for (const key of Object.keys(english)) {
      assert.ok(catalog[key].trim(), `Empty translation: ${key}`);
      assert.deepEqual(placeholders(catalog[key]), placeholders(english[key]), key);
    }
    assert.match(catalog['Furigana above (上)'], /上/);
    assert.match(catalog['Furigana below (下)'], /下/);
    assert.equal(catalog['あ Kana'], 'あ Kana');
  }
});

test('Electron menu, context menu, dialogs, and persisted preference follow language changes', async () => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'kanso-locale-test-'));
  const mainPath = path.join(root, 'electron/main.cjs');
  const nativeRequire = createRequire(mainPath);
  const handlers = new Map();
  let applicationMenu;
  let popupMenu;
  let nativeDialog;
  let translationUrl;
  const electron = {
    app: {
      isPackaged: false,
      getPath: () => temporaryDirectory,
      on() {},
      whenReady: () => ({ then() {} }),
    },
    BrowserWindow: {},
    Menu: {
      setApplicationMenu: (menu) => {
        applicationMenu = menu;
      },
      buildFromTemplate: (items) => ({
        items,
        popup: () => {
          popupMenu = items;
        },
      }),
    },
    dialog: {
      showOpenDialog: async (options) => {
        nativeDialog = options;
        return { canceled: true };
      },
      showSaveDialog: async (options) => {
        nativeDialog = options;
        return { canceled: true };
      },
    },
    ipcMain: { handle: (channel, callback) => handlers.set(channel, callback), on() {} },
    protocol: { registerSchemesAsPrivileged() {} },
    shell: {
      openExternal: async (url) => {
        translationUrl = url;
      },
    },
  };
  const context = vm.createContext({
    require: (name) => (name === 'electron' ? electron : nativeRequire(name)),
    process,
    console,
    __dirname: path.dirname(mainPath),
  });
  vm.runInContext(
    fs.readFileSync(mainPath, 'utf8') + '\nglobalThis.contextMenuInstaller = installContextMenu;',
    context,
  );
  let showContextMenu;
  context.contextMenuInstaller({
    webContents: {
      on: (_event, callback) => {
        showContextMenu = callback;
      },
    },
  });
  try {
    const { t, loadLanguage } = nativeRequire('./localization.cjs');
    for (const [systemLocale, expected] of [
      ['es-AR', spanish],
      ['es-MX', spanish],
      ['pt-BR', portuguese],
      ['pt-PT', portuguese],
      ['en-GB', english],
      ['ja-JP', english],
      [undefined, english],
    ]) {
      await loadLanguage(temporaryDirectory, systemLocale);
      assert.equal(t('File'), expected.File);
    }
    assert.equal(fs.existsSync(path.join(temporaryDirectory, 'ui-language.json')), false);
    for (const [language, catalog] of Object.entries({
      en: english,
      es: spanish,
      pt: portuguese,
    })) {
      await handlers.get('app:set-language')(null, language);
      assert.equal(applicationMenu.items[0].label, catalog.File);
      assert.equal(applicationMenu.items[0].submenu[3].label, catalog['Save As…']);
      assert.equal(applicationMenu.items[1].submenu[0].label, catalog.Undo);
      const selectedText = 'ひらがな & 日本語？';
      showContextMenu(null, {
        isEditable: true,
        formControlType: 'text-area',
        editFlags: {},
        selectionText: selectedText,
      });
      assert.equal(popupMenu[0].label, catalog.Cut);
      assert.equal(popupMenu.at(-1).label, catalog['Google Translate']);
      popupMenu.at(-1).click();
      const translated = new URL(translationUrl);
      assert.equal(translated.searchParams.get('tl'), language);
      assert.equal(translated.searchParams.get('sl'), 'ja');
      assert.equal(translated.searchParams.get('text'), selectedText);
      await handlers.get('file:open')();
      assert.equal(nativeDialog.title, catalog['Open file']);
      assert.equal(nativeDialog.filters[0].name, catalog['Kanso and text files']);
      await handlers.get('file:saveAs')(null, '日本語.kw txt');
      assert.equal(nativeDialog.title, catalog['Save file']);
      assert.equal(nativeDialog.defaultPath, '日本語.kw txt');
      assert.equal(
        JSON.parse(fs.readFileSync(path.join(temporaryDirectory, 'ui-language.json'), 'utf8')),
        language,
      );
    }
    await assert.rejects(handlers.get('app:set-language')(null, 'fr'));
    await loadLanguage(temporaryDirectory, 'es-AR');
    assert.equal(t('File'), portuguese.File);
    assert.equal(handlers.get('app:get-language')(), 'pt');
  } finally {
    // This directory is created exclusively by this test; never use application user data.
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});
