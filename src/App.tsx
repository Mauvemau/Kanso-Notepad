import { useFloatingKeyboard } from './hooks/useFloatingKeyboard';
import { useNoteSearch } from './hooks/useNoteSearch';
import { NoteSearchBar } from './components/NoteSearchBar';
import { SearchHighlights } from './components/SearchHighlights';
import { FloatingJisKeyboard } from './components/FloatingJisKeyboard';
import { useTypingLayout } from './hooks/useTypingLayout';
import { effectiveTypingLayout } from './typingLayout';
import { useInputBindings } from './hooks/useInputBindings';
import { inputBindingAction } from './inputBindings';
import {
  KeyboardSettingsDialog,
  type KeyboardSettingsTab,
} from './components/KeyboardSettingsDialog';
import { KanjiCandidatePopup, type CandidateAnchor } from './components/KanjiCandidatePopup';
import { useBrowserLayout } from './hooks/useBrowserLayout';
import { useSuggestionFocusRefresh } from './hooks/useSuggestionFocusRefresh';
import { NotepadToolbar } from './components/NotepadToolbar';
import { MobileTabs } from './components/MobileTabs';
import smartphoneIcon from '../assets/icons/material-symbols-rounded/smartphone.svg';
import { useDesktopFileLaunch } from './hooks/useDesktopFileLaunch';
import { LanguageSelector } from './components/LanguageSelector';
import { KeyboardReferenceDialog } from './components/KeyboardReferenceDialog';
import { useConfirmation } from './components/ConfirmationProvider';
import { message, type LocalizedMessage } from './i18n/messages';
import { useLocalization } from './i18n/Localization';
import { SaveNoteDialog, type SaveDialogState } from './components/SaveNoteDialog';
import { BrowserHeaderActions } from './components/BrowserHeaderActions';
import { KanaComposition, type CompositionRange } from './composition';
import { CompositionHighlight } from './components/CompositionHighlight';
import type { Mode, Doc, ReadingSegment, FuriganaAnnotation, DocHistory } from './models';
import { clampFontSize, MAX_OPEN_TABS } from './editorSettings';
import { sanitizeRubyOverrides, decodeKwtxt, encodeDocument } from './noteFormat';
import { splitKanjiReading } from './furigana';
import { KanaField } from './components/KanaField';
import { FuriganaView } from './components/FuriganaView';
import { ToolbarIcon } from './components/ToolbarIcon';
import {
  useEffect,
  useCallback,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import '@fontsource-variable/noto-sans-jp';
import kansoMark from '../assets/kanso-mark.svg';
import { loadSession, saveSession, type SessionSnapshot } from './sessionStore';
import { combineCandidates, trailingKanaBeforeCaret, type CandidatePath } from './kanjiSuggestions';
import {
  deleteBrowserDocument,
  listBrowserDocuments,
  saveBrowserDocument,
  type BrowserSavedDocument,
} from './browserDocumentStore';
import addIcon from '../assets/icons/material-symbols-rounded/add.svg';
import closeIcon from '../assets/icons/material-symbols-rounded/close.svg';
import formatListNumberedIcon from '../assets/icons/material-symbols-rounded/format_list_numbered.svg';
import helpIcon from '../assets/icons/material-symbols-rounded/help.svg';
import keyboardIcon from '../assets/icons/material-symbols-rounded/keyboard.svg';

type TabDropTarget = { id: number; position: 'before' | 'after' } | { edge: 'start' | 'end' };
function App() {
  const { t, formatError, locale, language } = useLocalization();
  const confirm = useConfirmation();
  const displayName = (doc: Doc) =>
    doc.name === 'Untitled' && !doc.path && !doc.browserId ? t('Untitled') : doc.name;

  const isDesktop = Boolean(window.kanso);
  const layout = useBrowserLayout(isDesktop);
  const { bindings, setBindings } = useInputBindings();
  const { typingLayout, setTypingLayout } = useTypingLayout();
  const floatingKeyboard = useFloatingKeyboard();
  const activeTypingLayout = effectiveTypingLayout(typingLayout, layout.mobile);
  const [settingsInitialTab, setSettingsInitialTab] = useState<KeyboardSettingsTab>('actions');
  const [bindingsOpen, setBindingsOpen] = useState(false);
  useEffect(() => {
    if (layout.mobile) setBindingsOpen(false);
  }, [layout.mobile]);
  const acceptKeyLabel = t(bindings.acceptSuggestion);
  const segmentKeyLabel = t(layout.mobile ? 'Space' : bindings.segmentation);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [mobileKatakana, setMobileKatakana] = useState(false);
  const [docs, setDocs] = useState<Doc[]>([
    { id: 1, name: 'Untitled', path: null, text: '', dirty: false, rubyOverrides: [] },
  ]);
  const documentsRef = useRef(docs);
  documentsRef.current = docs;
  const [pendingRestoredDocs, setPendingRestoredDocs] = useState<Doc[]>([]);
  const pendingDocumentsRef = useRef(pendingRestoredDocs);
  pendingDocumentsRef.current = pendingRestoredDocs;
  const [active, setActive] = useState(1);
  const [mode, setMode] = useState<Mode>('kana');
  const [lineNumbers, setLineNumbers] = useState(true);
  const [furiganaEnabled, setFuriganaEnabled] = useState(true);
  const [furiganaPosition, setFuriganaPosition] = useState<'top' | 'bottom'>('top');
  const [kanjiSuggestionsEnabled, setKanjiSuggestionsEnabled] = useState(true);
  const [fontSize, setFontSize] = useState(15);
  const [compositionEnabled, setCompositionEnabled] = useState(true);
  const [compositionRange, setCompositionRange] = useState<CompositionRange | null>(null);
  const compositions = useRef(new Map<number, KanaComposition>());
  const [draggingTab, setDraggingTab] = useState<number | null>(null);
  const [tabDropTarget, setTabDropTarget] = useState<TabDropTarget | null>(null);
  const draggingTabRef = useRef<number | null>(null);
  const tabsElement = useRef<HTMLElement>(null);
  const [saveDialog, setSaveDialog] = useState<SaveDialogState | null>(null);
  const [browserNotes, setBrowserNotes] = useState<BrowserSavedDocument[] | null>(null);
  const filenameInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [editorContextMenu, setEditorContextMenu] = useState<{
    left: number;
    top: number;
    selection: string;
  } | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const contextMenuElement = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<LocalizedMessage>(message('Ready'));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('kanso-theme');
    return saved === 'dark' || saved === 'light'
      ? saved
      : window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  });
  const [editorScroll, setEditorScroll] = useState(0);
  const [editorScrollLeft, setEditorScrollLeft] = useState(0);
  const [furiganaSegments, setFuriganaSegments] = useState<ReadingSegment[][]>([]);
  const [sessionReady, setSessionReady] = useState(false);
  const [keyboardReferenceOpen, setKeyboardReferenceOpen] = useState(false);
  const [caretVersion, setCaretVersion] = useState(0);
  const refreshSuggestions = useCallback(() => setCaretVersion((version) => version + 1), []);
  useSuggestionFocusRefresh(refreshSuggestions);
  const [suggestions, setSuggestions] = useState<{
    docId: number;
    field: 'editor' | 'filename' | 'search';
    start: number;
    end: number;
    reading: string;
    items: CandidatePath[];
    selected: number;
  } | null>(null);
  const [suggestionAnchor, setSuggestionAnchor] = useState<CandidateAnchor | null>(null);
  const nextId = useRef(2);
  const editor = useRef<HTMLTextAreaElement>(null);
  const history = useRef<Record<number, { undo: DocHistory[]; redo: DocHistory[] }>>({});
  const sessionReadyRef = useRef(false);
  const saveTimer = useRef<number | undefined>(undefined);
  const converter = useRef<ReturnType<NonNullable<Window['Hechima']>['connectWorker']> | null>(
    null,
  );
  const converterWorker = useRef<Worker | null>(null);
  const converterInit = useRef<Promise<void> | null>(null);
  const converterGeneration = useRef(0);
  const hechimaScript = useRef<Promise<void> | null>(null);
  const suppressedReading = useRef('');
  const conversionBoundaries = useRef<Record<number, { end: number; prefix: string }>>({});
  const current = docs.find((d) => d.id === active) ?? docs[0];
  const search = useNoteSearch(current.text, current.id);
  const openSearch = () => {
    if (
      layout.mobile ||
      saveDialog ||
      browserNotes ||
      bindingsOpen ||
      keyboardReferenceOpen ||
      document.querySelector('dialog[open]')
    )
      return;
    if (!search.open && document.activeElement === editor.current) {
      const selected = current.text.slice(
        editor.current?.selectionStart,
        editor.current?.selectionEnd,
      );
      if (selected && !selected.includes('\n')) search.setQuery(selected);
    }
    search.setOpen(true);
    setSuggestions(null);
    requestAnimationFrame(() => {
      searchInput.current?.focus();
      searchInput.current?.select();
    });
  };
  const closeSearch = () => {
    search.setOpen(false);
    setSearchFocused(false);
    setSuggestions(null);
    const match = search.matches[search.index];
    requestAnimationFrame(() => {
      editor.current?.focus();
      if (match) editor.current?.setSelectionRange(match.start, match.end);
    });
  };
  useEffect(() => {
    if (layout.mobile) {
      search.setOpen(false);
      setSearchFocused(false);
    }
  }, [layout.mobile]);
  const compositionActive = compositionEnabled && kanjiSuggestionsEnabled && mode === 'kana';
  const getComposition = () => {
    let session = compositions.current.get(active);
    if (!session) {
      session = new KanaComposition();
      compositions.current.set(active, session);
    }
    return session;
  };
  const updateComposition = () => {
    const el = editor.current;
    setCompositionRange(
      compositionActive && el
        ? getComposition().range(el.value, el.selectionStart, el.selectionEnd)
        : null,
    );
  };
  const navigateComposition = () => {
    if (!compositionActive) return;
    getComposition().navigate();
    delete conversionBoundaries.current[active];
    suppressedReading.current = '';
    setSuggestions(null);
    requestAnimationFrame(() => {
      updateComposition();
      setCaretVersion((v) => v + 1);
    });
  };
  useEffect(() => {
    getComposition().navigate();
    setCompositionRange(null);
    const frame = requestAnimationFrame(updateComposition);
    return () => cancelAnimationFrame(frame);
  }, [active, compositionActive]);
  const ensureConverter = () => {
    if (converterInit.current) return converterInit.current;
    const generation = ++converterGeneration.current;
    setStatus(message('Loading the local Japanese conversion engine…'));
    converterInit.current = (async () => {
      try {
        if (!window.Hechima) {
          hechimaScript.current ??= new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = new URL('./vendor/hechima/hechima.js', document.baseURI).href;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Kanji conversion engine did not load.'));
            document.head.appendChild(script);
          });
          await hechimaScript.current;
        }
        if (!window.Hechima) throw new Error('Kanji conversion engine did not load.');
        const worker = new Worker(new URL('./vendor/hechima/hechima-worker.js', document.baseURI));
        converterWorker.current = worker;
        const workerFailed = (event: Event) => {
          if (converterGeneration.current !== generation) return;
          console.warn('Japanese conversion worker failed; the next request will retry.', event);
          converterGeneration.current++;
          worker.terminate();
          converterWorker.current = null;
          converter.current = null;
          converterInit.current = null;
          setSuggestions(null);
        };
        worker.addEventListener('error', workerFailed);
        worker.addEventListener('messageerror', workerFailed);
        const connection = window.Hechima.connectWorker(worker, {
          maxCands: 30,
          onProgress: (loaded, total) => {
            if (converterGeneration.current !== generation) return;
            const knownTotal =
              Number.isFinite(total) &&
              total > 0 &&
              Number.isFinite(loaded) &&
              loaded >= 0 &&
              loaded <= total;
            setStatus(
              knownTotal
                ? message('Loading Japanese dictionary… {0}%', {
                    '0': Math.round((loaded / total) * 100),
                  })
                : message('Loading Japanese dictionary…'),
            );
          },
        });
        converter.current = connection;
        await connection.init({
          wasmJs: new URL('./vendor/hechima-wasm/hechima-wasm.js', document.baseURI).href,
          dataUrl: new URL('./vendor/hechima-wasm/mozc.data', document.baseURI).href,
          learning: true,
          scope: 'kanso-notepad',
        });
        if (converterGeneration.current === generation)
          setStatus(message('Kanji conversions ready'));
      } catch (error) {
        // A delayed failure from an old worker must not tear down its replacement.
        if (converterGeneration.current === generation) {
          converterWorker.current?.terminate();
          converterWorker.current = null;
          converter.current = null;
          converterInit.current = null;
          setStatus(message('Kanji engine could not start: {0}', { '0': formatError(error) }));
        }
        throw error;
      }
    })();
    return converterInit.current;
  };
  useEffect(() => {
    if (!sessionReady) return;
    // Warm the shared engine without delaying the editor or creating another worker.
    // Initialization failures already update the status; later requests can retry.
    void ensureConverter().catch(() => undefined);
  }, [sessionReady]);
  const changeText = (id: number, text: string, added: FuriganaAnnotation[] = []) => {
    const doc = docs.find((d) => d.id === id);
    if (!doc || doc.text === text) return;
    const h = history.current[id] ?? { undo: [], redo: [] };
    h.undo.push({ text: doc.text, rubyOverrides: doc.rubyOverrides });
    if (h.undo.length > 500) h.undo.shift();
    h.redo = [];
    history.current[id] = h;
    let start = 0;
    while (start < doc.text.length && start < text.length && doc.text[start] === text[start])
      start++;
    let oldEnd = doc.text.length,
      newEnd = text.length;
    while (oldEnd > start && newEnd > start && doc.text[oldEnd - 1] === text[newEnd - 1]) {
      oldEnd--;
      newEnd--;
    }
    const delta = newEnd - start - (oldEnd - start);
    const adjusted = doc.rubyOverrides.flatMap((item) => {
      const end = item.start + item.surface.length;
      if (end <= start) return [item];
      if (item.start >= oldEnd) return [{ ...item, start: item.start + delta }];
      return [];
    });
    const rubyOverrides = sanitizeRubyOverrides(text, [...adjusted, ...added]);
    setDocs((ds) => ds.map((d) => (d.id === id ? { ...d, text, rubyOverrides, dirty: true } : d)));
  };
  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const el = editor.current;
      if (!el) return;
      const start = el.selectionStart,
        end = el.selectionEnd;
      changeText(active, current.text.slice(0, start) + text + current.text.slice(end));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + text.length, start + text.length);
      });
    } catch {
      setStatus(message('Paste was not available; use Ctrl+V.'));
    }
  };
  const copy = async (cut = false) => {
    const el = editor.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    if (start === end) return;
    try {
      await navigator.clipboard.writeText(current.text.slice(start, end));
      if (cut) {
        changeText(active, current.text.slice(0, start) + current.text.slice(end));
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start, start);
        });
      } else {
        el.focus();
        el.setSelectionRange(start, end);
      }
    } catch {
      setStatus(message('Clipboard access was not available.'));
    }
  };
  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(current.text);
      setStatus(message('Copied all text.'));
    } catch {
      setStatus(message('Clipboard access was not available.'));
    }
  };
  const deleteSelection = () => {
    const el = editor.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    if (start === end) return;
    changeText(active, current.text.slice(0, start) + current.text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start);
    });
  };
  const handleEditorContextMenu = (event: ReactMouseEvent<HTMLElement>) => {
    if (
      isDesktop ||
      layout.mobile ||
      !(event.target instanceof HTMLElement) ||
      !event.target.closest('.editor')
    )
      return;
    event.preventDefault();
    const selection =
      editor.current?.value.slice(editor.current.selectionStart, editor.current.selectionEnd) ?? '';
    setEditorContextMenu({
      left: Math.max(8, Math.min(event.clientX, window.innerWidth - 232)),
      top: Math.max(8, Math.min(event.clientY, window.innerHeight - 280)),
      selection,
    });
  };
  const translateText = (selected: string) => {
    if (!selected.trim()) return;
    window.open(
      `https://translate.google.com/?sl=ja&tl=${language}&text=${encodeURIComponent(selected)}&op=translate`,
      '_blank',
      'noopener,noreferrer',
    );
  };
  const runEditorContextAction = (
    action:
      'cut' | 'copy' | 'paste' | 'delete' | 'select-all' | 'katakana' | 'hiragana' | 'translate',
  ) => {
    const selected = editorContextMenu?.selection ?? '';
    setEditorContextMenu(null);
    if (action === 'cut') {
      void copy(true);
      return;
    }
    if (action === 'copy') {
      void copy(false);
      return;
    }
    if (action === 'paste') {
      void paste();
      return;
    }
    if (action === 'delete') {
      deleteSelection();
      return;
    }
    if (action === 'select-all') {
      editor.current?.focus();
      editor.current?.select();
      return;
    }
    if (action === 'katakana') {
      convertSelection(true);
      return;
    }
    if (action === 'hiragana') {
      convertSelection(false);
      return;
    }
    if (action === 'translate') translateText(selected);
  };
  const convertSelection = (toKatakana: boolean) => {
    const el = editor.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    if (start === end) return;
    const selected = current.text.slice(start, end);
    const converted = Array.from(selected, (char) => {
      const code = char.codePointAt(0)!;
      if (toKatakana && ((code >= 0x3041 && code <= 0x3096) || code === 0x309d || code === 0x309e))
        return String.fromCodePoint(code + 0x60);
      if (!toKatakana && ((code >= 0x30a1 && code <= 0x30f6) || code === 0x30fd || code === 0x30fe))
        return String.fromCodePoint(code - 0x60);
      return char;
    }).join('');
    if (converted === selected) return;
    changeText(active, current.text.slice(0, start) + converted + current.text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + converted.length);
    });
  };
  const undo = () => {
    const h = history.current[current.id];
    if (!h?.undo.length) return;
    const prior = h.undo.pop()!;
    h.redo.push({ text: current.text, rubyOverrides: current.rubyOverrides });
    setDocs((ds) => ds.map((d) => (d.id === current.id ? { ...d, ...prior, dirty: true } : d)));
    editor.current?.focus();
  };
  const redo = () => {
    const h = history.current[current.id];
    if (!h?.redo.length) return;
    const next = h.redo.pop()!;
    h.undo.push({ text: current.text, rubyOverrides: current.rubyOverrides });
    setDocs((ds) => ds.map((d) => (d.id === current.id ? { ...d, ...next, dirty: true } : d)));
    editor.current?.focus();
  };
  const reportTabLimit = () =>
    setStatus(
      message('You can open up to {0} tabs. Close a tab before opening another.', {
        0: MAX_OPEN_TABS,
      }),
    );
  const appendDocument = (doc: Doc) => {
    if (documentsRef.current.length >= MAX_OPEN_TABS) {
      reportTabLimit();
      return false;
    }
    const next = [...documentsRef.current, doc];
    documentsRef.current = next;
    setDocs(next);
    setActive(doc.id);
    return true;
  };
  const newFile = () => {
    const id = nextId.current++;
    if (
      !appendDocument({
        id,
        name: 'Untitled',
        path: null,
        text: '',
        dirty: false,
        rubyOverrides: [],
      })
    )
      return;
    setStatus(message('New file'));
  };
  const openDesktopFiles = (
    files: Awaited<ReturnType<NonNullable<Window['kanso']>['takeFileLaunches']>>,
  ) => {
    const opened = [...documentsRef.current];
    for (const file of files) {
      if (file.error !== undefined) {
        setStatus(message('Could not open file: {0}', { '0': file.error }));
        continue;
      }
      try {
        const normalize = (value: string) => (/^[a-z]:/i.test(value) ? value.toLowerCase() : value);
        const existing = opened.find(
          (doc) => doc.path && normalize(doc.path) === normalize(file.path),
        );
        if (existing) {
          setActive(existing.id);
          continue;
        }
        if (opened.length >= MAX_OPEN_TABS) {
          reportTabLimit();
          continue;
        }
        const decoded = /\.kwtxt$/i.test(file.name)
          ? decodeKwtxt(file.content)
          : { text: file.content, rubyOverrides: [] };
        const id = nextId.current++;
        opened.push({
          id,
          name: file.name,
          path: file.path,
          text: decoded.text,
          rubyOverrides: decoded.rubyOverrides,
          dirty: false,
        });
        setActive(id);
        setStatus(message('Opened {0}', { '0': file.name }));
      } catch (error) {
        setStatus(message('Could not open file: {0}', { '0': formatError(error) }));
      }
    }
    documentsRef.current = opened;
    setDocs(opened);
  };
  useDesktopFileLaunch(sessionReady, openDesktopFiles);
  const openFile = async () => {
    if (!isDesktop) {
      try {
        setBrowserNotes(await listBrowserDocuments());
      } catch (e) {
        setStatus(message('Could not list browser notes: {0}', { '0': formatError(e) }));
      }
      return;
    }
    try {
      const f = await window.kanso?.openFile();
      if (!f) return;
      openDesktopFiles([f]);
    } catch (e) {
      setStatus(message('Could not open file: {0}', { '0': formatError(e) }));
    }
  };
  const openBrowserDocument = (saved: BrowserSavedDocument) => {
    const existing = documentsRef.current.find((d) => d.browserId === saved.id);
    if (existing) {
      setActive(existing.id);
      setBrowserNotes(null);
      return;
    }
    const id = nextId.current++;
    const decoded = decodeKwtxt(saved.content);
    if (
      !appendDocument({
        id,
        name: saved.name,
        path: null,
        browserId: saved.id,
        text: decoded.text,
        rubyOverrides: decoded.rubyOverrides,
        dirty: false,
      })
    )
      return;
    setBrowserNotes(null);
    setStatus(message('Opened {0}', { '0': saved.name }));
  };
  const saveOne = async (doc: Doc) => {
    if (!isDesktop) {
      if (!doc.browserId) {
        setSaveDialog({
          id: doc.id,
          name: doc.name === 'Untitled' ? '' : doc.name.replace(/\.(txt|kwtxt)$/i, ''),
          kind: 'save',
          format: 'kwtxt',
        });
        return false;
      }
      try {
        const savedName = doc.name.replace(/\.(txt|kwtxt)$/i, '');
        await saveBrowserDocument({
          id: doc.browserId,
          name: savedName,
          content: encodeDocument(doc, `${savedName}.kwtxt`),
          updatedAt: Date.now(),
        });
        setDocs((ds) =>
          ds.map((d) => (d.id === doc.id ? { ...d, name: savedName, dirty: false } : d)),
        );
        setStatus(message('Saved {0} in this browser', { '0': savedName }));
        return true;
      } catch (e) {
        setStatus(message('Could not save: {0}', { '0': formatError(e) }));
        return false;
      }
    }
    if (!doc.path) {
      setSaveDialog({
        id: doc.id,
        name: doc.name === 'Untitled' ? '' : doc.name.replace(/\.(txt|kwtxt)$/i, ''),
        kind: 'save',
        format: 'kwtxt',
      });
      return false;
    }
    try {
      const result = await window.kanso?.saveFile(doc.path, encodeDocument(doc, doc.name));
      if (!result) return false;
      setDocs((ds) =>
        ds.map((d) =>
          d.id === doc.id ? { ...d, path: result.path, name: result.name, dirty: false } : d,
        ),
      );
      setStatus(message('Saved {0}', { '0': result.name }));
      return true;
    } catch (e) {
      setStatus(message('Could not save: {0}', { '0': formatError(e) }));
      return false;
    }
  };
  const save = () => {
    void saveOne(current);
  };
  const saveAsCurrent = () =>
    setSaveDialog({
      id: current.id,
      name: current.name === 'Untitled' ? '' : current.name,
      kind: isDesktop ? 'save' : 'export',
      format: 'kwtxt',
    });
  const finishSave = async () => {
    if (!saveDialog) return;
    let name = saveDialog.name.trim();
    if (!name) {
      setStatus(message('Enter a file name'));
      return;
    }
    const doc = docs.find((d) => d.id === saveDialog.id);
    if (!doc) return;
    try {
      if (saveDialog.kind === 'export') {
        const extension = saveDialog.format;
        name = name.replace(/\.(txt|kwtxt)$/i, '') + `.${extension}`;
        const content = extension === 'kwtxt' ? encodeDocument(doc, name) : doc.text;
        const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
        setStatus(message('Exported {0}', { '0': name }));
        setSaveDialog(null);
        return;
      }
      if (!isDesktop) {
        const savedName = name.replace(/\.(txt|kwtxt)$/i, '');
        const id = doc.browserId ?? crypto.randomUUID();
        await saveBrowserDocument({
          id,
          name: savedName,
          content: encodeDocument(doc, `${savedName}.kwtxt`),
          updatedAt: Date.now(),
        });
        setDocs((ds) =>
          ds.map((d) =>
            d.id === doc.id ? { ...d, name: savedName, browserId: id, dirty: false } : d,
          ),
        );
        setStatus(message('Saved {0} in this browser', { '0': savedName }));
        setSaveDialog(null);
        return;
      }
      if (!/\.(txt|kwtxt)$/i.test(name)) name += '.kwtxt';
      const result = await window.kanso?.saveAs(name);
      if (result) {
        await window.kanso?.saveFile(result.path, encodeDocument(doc, result.name));
        setDocs((ds) =>
          ds.map((d) =>
            d.id === doc.id ? { ...d, path: result.path, name: result.name, dirty: false } : d,
          ),
        );
        setStatus(message('Saved {0}', { '0': result.name }));
      }
      setSaveDialog(null);
    } catch (e) {
      setStatus(message('Could not save: {0}', { '0': formatError(e) }));
    }
  };
  const saveAll = async () => {
    const named = docs.filter((d) => (isDesktop ? d.path : d.browserId) && d.dirty);
    for (const doc of named) await saveOne(doc);
    const unnamed = docs.filter((d) => (isDesktop ? !d.path : !d.browserId)).length;
    if (!unnamed) setStatus(message('All files saved'));
    else if (named.length)
      setStatus(message('Saved named notes; {0} unnamed notes left open', { '0': unnamed }));
    else
      setStatus(message('No named notes to save; {0} unnamed notes left open', { '0': unnamed }));
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const content = await file.text();
      const decoded = /\.kwtxt$/i.test(file.name)
        ? decodeKwtxt(content)
        : { text: content, rubyOverrides: [] };
      const id = nextId.current++;
      if (
        !appendDocument({
          id,
          name: file.name,
          path: null,
          text: decoded.text,
          rubyOverrides: decoded.rubyOverrides,
          dirty: false,
        })
      )
        return;
      setStatus(message('Imported {0}', { '0': file.name }));
    } catch (e) {
      setStatus(message('Could not import file: {0}', { '0': formatError(e) }));
    } finally {
      if (importInput.current) importInput.current.value = '';
    }
  };
  const deleteSavedNote = async (note: BrowserSavedDocument) => {
    if (
      !(await confirm({
        action: 'Delete',
        message: message(
          'Delete “{0}” from this browser? This permanently removes its saved copy. Any open tab will remain open as an unsaved note.',
          { '0': note.name },
        ),
      }))
    )
      return;
    try {
      await deleteBrowserDocument(note.id);
      setDocs((ds) =>
        ds.map((doc) =>
          doc.browserId === note.id ? { ...doc, browserId: null, dirty: true } : doc,
        ),
      );
      setBrowserNotes((notes) => notes?.filter((item) => item.id !== note.id) ?? null);
      setStatus(message('Deleted {0} from this browser', { '0': note.name }));
    } catch (error) {
      setStatus(message('Could not delete note: {0}', { '0': formatError(error) }));
    }
  };
  const reorderTabs = (draggedId: number, targetId: number, position: 'before' | 'after') => {
    if (draggedId === targetId) return;
    setDocs((currentDocs) => {
      const sourceIndex = currentDocs.findIndex((d) => d.id === draggedId);
      if (sourceIndex < 0) return currentDocs;
      const remaining = currentDocs.filter((d) => d.id !== draggedId);
      const targetIndex = remaining.findIndex((d) => d.id === targetId);
      if (targetIndex < 0) return currentDocs;
      const insertAt = targetIndex + (position === 'after' ? 1 : 0);
      remaining.splice(insertAt, 0, currentDocs[sourceIndex]);
      return remaining;
    });
  };
  const tabDropWouldMove = (draggedId: number, targetId: number, position: 'before' | 'after') => {
    const sourceIndex = docs.findIndex((d) => d.id === draggedId);
    const targetIndex = docs.findIndex((d) => d.id === targetId);
    return (
      sourceIndex >= 0 &&
      targetIndex >= 0 &&
      draggedId !== targetId &&
      !(position === 'before' && sourceIndex === targetIndex - 1) &&
      !(position === 'after' && sourceIndex === targetIndex + 1)
    );
  };
  const tabEdgeWouldMove = (draggedId: number, edge: 'start' | 'end') => {
    const sourceIndex = docs.findIndex((d) => d.id === draggedId);
    return sourceIndex >= 0 && (edge === 'start' ? sourceIndex > 0 : sourceIndex < docs.length - 1);
  };
  const clearTabDrag = () => {
    draggingTabRef.current = null;
    setDraggingTab(null);
    setTabDropTarget(null);
    document
      .querySelectorAll('.tab.dragging')
      .forEach((element) => element.classList.remove('dragging'));
  };
  const handleTabDragOver = (event: DragEvent<HTMLDivElement>, id: number) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const dragged = draggingTabRef.current;
    if (dragged === null) {
      setTabDropTarget(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const position = event.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
    setTabDropTarget(tabDropWouldMove(dragged, id, position) ? { id, position } : null);
  };
  const handleTabDrop = (event: DragEvent<HTMLDivElement>, id: number) => {
    event.preventDefault();
    const dragged = draggingTabRef.current;
    if (dragged !== null) {
      const rect = event.currentTarget.getBoundingClientRect();
      const position = event.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
      if (tabDropWouldMove(dragged, id, position)) reorderTabs(dragged, id, position);
    }
    clearTabDrag();
  };
  const tabDropAtX = (clientX: number, draggedId: number): TabDropTarget | null => {
    const tabs = Array.from(tabsElement.current?.querySelectorAll<HTMLElement>('.tab') ?? []);
    if (!tabs.length) return null;
    const firstRect = tabs[0].getBoundingClientRect();
    if (clientX < firstRect.left + firstRect.width / 2)
      return tabEdgeWouldMove(draggedId, 'start') ? { edge: 'start' } : null;
    for (const tab of tabs.slice(1)) {
      const rect = tab.getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) {
        const id = Number(tab.dataset.tabId);
        return tabDropWouldMove(draggedId, id, 'before') ? { id, position: 'before' } : null;
      }
    }
    return tabEdgeWouldMove(draggedId, 'end') ? { edge: 'end' } : null;
  };
  const handleTabsDragOver = (event: DragEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('.tab')) return;
    const dragged = draggingTabRef.current;
    const strip = tabsElement.current?.getBoundingClientRect();
    if (dragged === null || !strip || event.clientY < strip.top || event.clientY > strip.bottom) {
      setTabDropTarget(null);
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setTabDropTarget(tabDropAtX(event.clientX, dragged));
  };
  const handleTabsDrop = (event: DragEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('.tab')) return;
    event.preventDefault();
    const dragged = draggingTabRef.current;
    const target = dragged === null ? null : tabDropAtX(event.clientX, dragged);
    if (dragged !== null && target) {
      if ('edge' in target)
        setDocs((currentDocs) => {
          const moved = currentDocs.find((doc) => doc.id === dragged);
          if (!moved) return currentDocs;
          const remaining = currentDocs.filter((doc) => doc.id !== dragged);
          remaining.splice(target.edge === 'start' ? 0 : remaining.length, 0, moved);
          return remaining;
        });
      else reorderTabs(dragged, target.id, target.position);
    }
    clearTabDrag();
  };
  const handleTabsDragLeave = (event: DragEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setTabDropTarget(null);
  };
  const handleTabDragEnd = (event: DragEvent<HTMLDivElement>) => {
    const dragged = draggingTabRef.current;
    const strip = tabsElement.current?.getBoundingClientRect();
    if (dragged !== null && strip) {
      const left = window.screenX + strip.left;
      const right = window.screenX + strip.right;
      const top = window.screenY + strip.top;
      const bottom = top + strip.height;
      if (event.screenY >= top && event.screenY <= bottom) {
        if (event.screenX < left && tabEdgeWouldMove(dragged, 'start'))
          setDocs((currentDocs) => {
            const moved = currentDocs.find((doc) => doc.id === dragged);
            return moved
              ? [moved, ...currentDocs.filter((doc) => doc.id !== dragged)]
              : currentDocs;
          });
        else if (event.screenX > right && tabEdgeWouldMove(dragged, 'end'))
          setDocs((currentDocs) => {
            const moved = currentDocs.find((doc) => doc.id === dragged);
            return moved
              ? [...currentDocs.filter((doc) => doc.id !== dragged), moved]
              : currentDocs;
          });
      }
    }
    clearTabDrag();
  };
  const closeTab = async (id: number) => {
    const doc = documentsRef.current.find((d) => d.id === id);
    if (!doc) return;
    if (
      doc?.dirty &&
      !(await confirm({
        action: 'Discard changes',
        message: message('Discard unsaved changes to {0}?', { '0': displayName(doc) }),
      }))
    )
      return;
    const rest = documentsRef.current.filter((d) => d.id !== id);
    const pending = pendingDocumentsRef.current;
    if (pending.length) {
      const recovered = pending[0];
      rest.push(recovered);
      pendingDocumentsRef.current = pending.slice(1);
      setPendingRestoredDocs(pending.slice(1));
      setStatus(message('Recovered {0} from the previous session.', { 0: displayName(recovered) }));
      if (active === id) setActive(recovered.id);
    }
    if (!rest.length) {
      const fresh = {
        id: nextId.current++,
        name: 'Untitled',
        path: null,
        text: '',
        dirty: false,
        rubyOverrides: [],
      };
      documentsRef.current = [fresh];
      setDocs([fresh]);
      setActive(fresh.id);
    } else {
      documentsRef.current = rest;
      setDocs(rest);
      if (active === id && !pending.length) setActive(rest[Math.max(0, rest.length - 1)].id);
    }
  };
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('kanso-theme', theme);
  }, [theme]);
  useEffect(() => {
    if (!editorContextMenu) return;
    const dismiss = (event: globalThis.MouseEvent) => {
      if (!contextMenuElement.current?.contains(event.target as Node)) setEditorContextMenu(null);
    };
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setEditorContextMenu(null);
    };
    document.addEventListener('mousedown', dismiss);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', dismiss);
      window.removeEventListener('keydown', key);
    };
  }, [editorContextMenu]);
  useEffect(() => {
    const onDragEnd = () => {
      draggingTabRef.current = null;
      setDraggingTab(null);
      setTabDropTarget(null);
      document
        .querySelectorAll('.tab.dragging')
        .forEach((element) => element.classList.remove('dragging'));
    };
    window.addEventListener('dragend', onDragEnd);
    return () => window.removeEventListener('dragend', onDragEnd);
  }, []);
  useEffect(
    () => () => {
      converterWorker.current?.terminate();
    },
    [],
  );
  useEffect(() => {
    let cancelled = false;
    if (!kanjiSuggestionsEnabled) {
      setSuggestions(null);
      return;
    }
    const field = saveDialog ? 'filename' : searchFocused && search.open ? 'search' : 'editor';
    const value = saveDialog?.name ?? (field === 'search' ? search.query : current.text);
    if (search.open && !searchFocused && document.activeElement !== editor.current && !saveDialog) {
      setSuggestions(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const el =
        field === 'filename'
          ? filenameInput.current
          : field === 'search'
            ? searchInput.current
            : editor.current;
      if (mode !== 'kana' || !el) {
        setSuggestions(null);
        return;
      }
      const caret = el.selectionStart ?? value.length;
      const selectionEnd = el.selectionEnd ?? caret;
      if (caret !== selectionEnd) {
        setSuggestions(null);
        return;
      }
      let startFloor = 0;
      if (field === 'editor') {
        const boundary = conversionBoundaries.current[active];
        if (boundary) {
          if (current.text.slice(0, boundary.end) !== boundary.prefix)
            delete conversionBoundaries.current[active];
          else if (caret >= boundary.end) startFloor = boundary.end;
        }
      }
      if (field === 'editor' && compositionActive) {
        const range = getComposition().range(value, caret, selectionEnd);
        startFloor = Math.max(startFloor, range?.start ?? caret);
      }
      const target = trailingKanaBeforeCaret(value, caret, startFloor);
      if (!target || target.reading === suppressedReading.current) {
        setSuggestions(null);
        return;
      }
      suppressedReading.current = '';
      void ensureConverter()
        .then(() => converter.current?.convert(target.reading))
        .then((segments) => {
          if (cancelled || !segments) return;
          const items = combineCandidates(segments).filter((item) => item.text !== target.reading);
          setSuggestions(
            items.length ? { docId: active, field, ...target, items, selected: 0 } : null,
          );
        })
        .catch(() => {
          if (!cancelled) setSuggestions(null);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    active,
    current.text,
    saveDialog?.name,
    search.query,
    search.open,
    searchFocused,
    mode,
    caretVersion,
    kanjiSuggestionsEnabled,
    compositionActive,
  ]);
  useEffect(() => {
    let cancelled = false;
    if (!furiganaEnabled || !current.text) {
      setFuriganaSegments([]);
      return;
    }
    const timer = window.setTimeout(() => {
      const lines = current.text.split('\n');
      void ensureConverter()
        .then(() =>
          Promise.all(
            lines.map((line) =>
              line
                ? (converter.current?.reconvert(line) ?? Promise.resolve(null))
                : Promise.resolve(null),
            ),
          ),
        )
        .then((segments) => {
          if (!cancelled) setFuriganaSegments(segments.map((line) => line ?? []));
        })
        .catch(() => {
          if (!cancelled) {
            setFuriganaSegments([]);
            setStatus(message('Furigana readings could not be generated'));
          }
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [furiganaEnabled, active, current.text]);
  useEffect(() => {
    if (!suggestions) {
      setSuggestionAnchor(null);
      return;
    }
    const el =
      suggestions.field === 'filename'
        ? filenameInput.current
        : suggestions.field === 'search'
          ? searchInput.current
          : editor.current;
    if (!el) return;
    const update = () => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const text =
        suggestions.field === 'filename'
          ? (saveDialog?.name ?? '')
          : suggestions.field === 'search'
            ? search.query
            : current.text;
      const before = text.slice(0, suggestions.end);
      const line =
        suggestions.field !== 'editor' ? before : before.slice(before.lastIndexOf('\n') + 1);
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) return;
      context.font = style.font;
      const letterSpacing = parseFloat(style.letterSpacing) || 0;
      const width = context.measureText(line).width + Math.max(0, line.length - 1) * letterSpacing;
      const left = Math.max(
        8,
        Math.min(
          window.innerWidth - 360,
          rect.left + (parseFloat(style.paddingLeft) || 0) + width - el.scrollLeft,
        ),
      );
      const lineHeight = parseFloat(style.lineHeight) || 28;
      let top =
        suggestions.field !== 'editor'
          ? rect.bottom + 4
          : rect.top +
            (parseFloat(style.paddingTop) || 0) +
            before.split('\n').length * lineHeight -
            (el as HTMLTextAreaElement).scrollTop +
            4;
      if (!layout.mobile && top + 230 > window.innerHeight)
        top = Math.max(8, top - lineHeight - 240);
      setSuggestionAnchor({ left, top, lineHeight });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
    };
  }, [
    suggestions,
    saveDialog?.name,
    search.query,
    current.text,
    editorScroll,
    editorScrollLeft,
    fontSize,
    layout.mobile,
  ]);
  const acceptSuggestion = (index = suggestions?.selected ?? 0) => {
    if (!suggestions || suggestions.docId !== active) return;
    const candidate = suggestions.items[index];
    if (candidate === undefined) return;
    if (suggestions.field !== 'editor') {
      const name = suggestions.field === 'search' ? search.query : (saveDialog?.name ?? '');
      const value = name.slice(0, suggestions.start) + candidate.text + name.slice(suggestions.end);
      if (suggestions.field === 'search') search.setQuery(value);
      else setSaveDialog((s) => (s ? { ...s, name: value } : s));
      void converter.current?.learn(candidate.segments);
      setSuggestions(null);
      requestAnimationFrame(() => {
        const input = suggestions.field === 'search' ? searchInput.current : filenameInput.current;
        input?.focus();
        input?.setSelectionRange(
          suggestions.start + candidate.text.length,
          suggestions.start + candidate.text.length,
        );
        setCaretVersion((v) => v + 1);
      });
      return;
    }
    const doc = docs.find((d) => d.id === active);
    if (!doc) return;
    const value =
      doc.text.slice(0, suggestions.start) + candidate.text + doc.text.slice(suggestions.end);
    const readings: FuriganaAnnotation[] = [];
    let offset = suggestions.start;
    for (const segment of candidate.segments) {
      for (const part of splitKanjiReading(segment.value, segment.key)) {
        if (part.reading)
          readings.push({ start: offset, surface: part.surface, reading: part.reading });
        offset += part.surface.length;
      }
    }
    const boundaryEnd = suggestions.start + candidate.text.length;
    conversionBoundaries.current[active] = {
      end: boundaryEnd,
      prefix: value.slice(0, boundaryEnd),
    };
    if (compositionActive) {
      getComposition().commit(value, boundaryEnd);
      setCompositionRange(null);
    }
    changeText(active, value, readings);
    void converter.current?.learn(candidate.segments);
    setSuggestions(null);
    requestAnimationFrame(() => {
      const el = editor.current;
      if (el) {
        el.focus();
        const caret = boundaryEnd;
        el.setSelectionRange(caret, caret);
        setCaretVersion((v) => v + 1);
      }
    });
  };
  const handleEditorKeyDown = (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const el = editor.current;
    const range =
      compositionActive && el
        ? getComposition().range(el.value, el.selectionStart, el.selectionEnd)
        : null;
    const hasCandidate = Boolean(
      suggestions &&
      suggestions.field === 'editor' &&
      suggestions.docId === active &&
      mode === 'kana',
    );
    const action = inputBindingAction(
      { ...event, isComposing: event.nativeEvent.isComposing },
      bindings,
      { candidate: hasCandidate, segmentation: Boolean(range), mobile: layout.mobile },
    );
    if (action === 'segment' && range && el) {
      event.preventDefault();
      getComposition().commit(el.value, range.end);
      setCompositionRange(null);
      setSuggestions(null);
      setCaretVersion((v) => v + 1);
      return;
    }
    if (action === 'accept') {
      event.preventDefault();
      acceptSuggestion();
      return;
    }
    if (hasCandidate && suggestions && !event.nativeEvent.isComposing) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setSuggestions((s) =>
          s
            ? {
                ...s,
                selected:
                  (s.selected + (event.key === 'ArrowDown' ? 1 : s.items.length - 1)) %
                  s.items.length,
              }
            : s,
        );
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        suppressedReading.current = suggestions.reading;
        setSuggestions(null);
        return;
      }
    }
    if (event.key === 'Escape' && search.open && !event.nativeEvent.isComposing) {
      event.preventDefault();
      closeSearch();
    }
  };
  const handleAuxiliaryKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
    field: 'filename' | 'search',
  ) => {
    if (event.nativeEvent.isComposing || event.key === 'Process') return;
    if (
      suggestions &&
      suggestions.field === field &&
      suggestions.docId === active &&
      mode === 'kana'
    ) {
      if (
        inputBindingAction({ ...event, isComposing: event.nativeEvent.isComposing }, bindings, {
          candidate: true,
          segmentation: false,
          mobile: layout.mobile,
        }) === 'accept'
      ) {
        event.preventDefault();
        acceptSuggestion();
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setSuggestions((s) =>
          s
            ? {
                ...s,
                selected:
                  (s.selected + (event.key === 'ArrowDown' ? 1 : s.items.length - 1)) %
                  s.items.length,
              }
            : s,
        );
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        suppressedReading.current = suggestions.reading;
        setSuggestions(null);
        return;
      }
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (field === 'search') search.navigate(event.shiftKey ? -1 : 1);
      else void finishSave();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (field === 'search') closeSearch();
      else setSaveDialog(null);
    }
  };
  const makeSnapshot = (): SessionSnapshot => {
    const savedDocs = docs
      .filter((d) => d.text.length > 0 || d.path !== null || Boolean(d.browserId))
      .map(({ id, name, path, browserId, text, dirty, rubyOverrides }) => ({
        id,
        name,
        path,
        browserId,
        text,
        dirty,
        rubyOverrides: sanitizeRubyOverrides(text, rubyOverrides),
      }));
    return {
      version: 1,
      settingsRevision: 2,
      docs: savedDocs,
      pendingDocs: pendingRestoredDocs,
      active: savedDocs.some((d) => d.id === active) ? active : (savedDocs[0]?.id ?? active),
      mode,
      lineNumbers,
      furiganaEnabled,
      furiganaPosition,
      kanjiSuggestionsEnabled,
      compositionEnabled,
      fontSize,
      conversionBoundaries: conversionBoundaries.current,
    };
  };
  const persistSessionNow = async () => {
    if (!sessionReadyRef.current) {
      const existing = await loadSession();
      if (existing?.version === 1) await saveSession(existing);
      return;
    }
    if (saveTimer.current !== undefined) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = undefined;
    }
    await saveSession(makeSnapshot());
  };
  useEffect(() => {
    let cancelled = false;
    void loadSession()
      .then((snapshot) => {
        if (cancelled) return;
        if (snapshot?.version === 1) {
          const restored = [
            ...snapshot.docs,
            ...(Array.isArray(snapshot.pendingDocs) ? snapshot.pendingDocs : []),
          ]
            .filter((d) => d.text.length > 0 || d.path !== null || Boolean(d.browserId))
            .map((d) => ({ ...d, rubyOverrides: sanitizeRubyOverrides(d.text, d.rubyOverrides) }));
          if (restored.length) {
            const visible = restored.slice(0, MAX_OPEN_TABS);
            const pending = restored.slice(MAX_OPEN_TABS);
            documentsRef.current = visible;
            setDocs(visible);
            pendingDocumentsRef.current = pending;
            setPendingRestoredDocs(pending);
            setActive(
              visible.some((d) => d.id === snapshot.active) ? snapshot.active : visible[0].id,
            );
            setMode(snapshot.mode === 'system' ? 'system' : 'kana');
            setLineNumbers(snapshot.lineNumbers !== false);
            setFuriganaEnabled(
              snapshot.settingsRevision && snapshot.settingsRevision >= 2
                ? snapshot.furiganaEnabled !== false
                : true,
            );
            setFuriganaPosition(snapshot.furiganaPosition === 'bottom' ? 'bottom' : 'top');
            nextId.current = Math.max(1, ...restored.map((d) => d.id)) + 1;
            setStatus(
              pending.length
                ? message('{0} additional notes are preserved and will reopen as you close tabs.', {
                    0: pending.length,
                  })
                : message('Restored previous session'),
            );
          }
          setKanjiSuggestionsEnabled(snapshot.kanjiSuggestionsEnabled !== false);
          setCompositionEnabled(snapshot.compositionEnabled !== false);
          if (Number.isFinite(snapshot.fontSize)) setFontSize(clampFontSize(snapshot.fontSize!));
          if (snapshot.conversionBoundaries)
            conversionBoundaries.current = snapshot.conversionBoundaries;
        }
        sessionReadyRef.current = true;
        setSessionReady(true);
      })
      .catch((error) => {
        if (!cancelled) {
          sessionReadyRef.current = true;
          setSessionReady(true);
          setStatus(message('Session restore failed: {0}', { '0': formatError(error) }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!sessionReady) return;
    if (saveTimer.current !== undefined) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = undefined;
      void saveSession(makeSnapshot()).catch((error) =>
        setStatus(message('Session save failed: {0}', { '0': formatError(error) })),
      );
    }, 300);
    return () => {
      if (saveTimer.current !== undefined) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = undefined;
      }
    };
  }, [
    sessionReady,
    docs,
    pendingRestoredDocs,
    active,
    mode,
    lineNumbers,
    furiganaEnabled,
    furiganaPosition,
    kanjiSuggestionsEnabled,
    compositionEnabled,
    fontSize,
  ]);
  useEffect(() => {
    if (!window.kanso) return;
    const stopMenu = window.kanso.onMenuAction((action) => {
      if (action === 'find') openSearch();
      if (keyboardReferenceOpen || bindingsOpen) return;
      if (action === 'new') newFile();
      if (action === 'open') void openFile();
      if (action === 'save') save();
      if (action === 'save-as') saveAsCurrent();
      if (action === 'save-all') void saveAll();
      if (action === 'undo') undo();
      if (action === 'redo') redo();
      if (action === 'cut') void copy(true);
      if (action === 'copy') void copy(false);
      if (action === 'paste') void paste();
      if (action === 'delete') deleteSelection();
      if (action === 'to-katakana') convertSelection(true);
      if (action === 'to-hiragana') convertSelection(false);
      if (action === 'select-all') {
        editor.current?.focus();
        editor.current?.select();
      }
    });
    const stopClose = window.kanso.onCloseRequested(() => {
      void persistSessionNow()
        .then(() => window.kanso?.confirmClose())
        .catch((error) =>
          setStatus(message('Could not preserve session: {0}', { '0': formatError(error) })),
        );
    });
    return () => {
      stopMenu();
      stopClose();
    };
  });
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (keyboardReferenceOpen || bindingsOpen) return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'Space') {
        e.preventDefault();
        setMode((m) => (m === 'kana' ? 'system' : 'kana'));
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target;
      const inEditor = target instanceof HTMLTextAreaElement && target.classList.contains('editor');
      const key = e.key.toLowerCase();
      if (key === 'f' && !e.altKey && !layout.mobile) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (!isDesktop) {
        if (e.altKey && key === 's') {
          e.preventDefault();
          void saveAll();
          return;
        }
        if (!e.altKey && key === 'n') {
          e.preventDefault();
          newFile();
          return;
        }
        if (!e.altKey && key === 'o') {
          e.preventDefault();
          void openFile();
          return;
        }
        if (!e.altKey && key === 's') {
          e.preventDefault();
          if (e.shiftKey) saveAsCurrent();
          else save();
          return;
        }
      }
      if (!inEditor) return;
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if (key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const lineCount = Math.max(1, current.text.split('\n').length);
  const contextHasHiragana =
    !!editorContextMenu && /[\u3041-\u3096\u309d\u309e]/.test(editorContextMenu.selection);
  const contextHasKatakana =
    !!editorContextMenu && /[\u30a1-\u30f6\u30fd\u30fe]/.test(editorContextMenu.selection);
  if (!sessionReady) return <main className="window restoring">{t('Restoring your notes…')}</main>;
  return (
    <main className="window" data-mobile={layout.mobile} data-preview={layout.preview}>
      {!isDesktop && (
        <nav className="browser-brandbar" aria-label="Kanso Notepad">
          <img src={kansoMark} alt="" />
          <span className="browser-wordmark">
            <strong>Kanso</strong>
            <span>Notepad</span>
          </span>
          <BrowserHeaderActions mobile={layout.mobile} />
          {layout.mobile && <LanguageSelector />}
        </nav>
      )}
      <header className="topbar">
        <NotepadToolbar
          canCreate={docs.length < MAX_OPEN_TABS}
          isDesktop={isDesktop}
          mobile={layout.mobile}
          settingsOpen={mobileSettingsOpen}
          onSettings={() => {
            setSuggestions(null);
            setMobileSettingsOpen((value) => !value);
          }}
          fontSize={fontSize}
          hasSelection={Boolean(
            editor.current && editor.current.selectionStart !== editor.current.selectionEnd,
          )}
          onSizeStep={(direction) => setFontSize((size) => clampFontSize(size + direction))}
          actions={{
            new: newFile,
            open: () => void openFile(),
            save,
            saveAll: () => void saveAll(),
            import: () => importInput.current?.click(),
            export: saveAsCurrent,
            cut: () => void copy(true),
            copy: () => void copy(false),
            copyAll: () => void copyAll(),
            paste: () => void paste(),
            undo,
            redo,
            find: openSearch,
            toHiragana: () => convertSelection(false),
            toKatakana: () => convertSelection(true),
            translate: () =>
              translateText(
                editor.current?.value.slice(
                  editor.current.selectionStart,
                  editor.current.selectionEnd,
                ) ?? '',
              ),
          }}
        />
        {!layout.mobile && <LanguageSelector />}
      </header>
      {!isDesktop && (
        <input
          ref={importInput}
          type="file"
          accept=".txt,.kwtxt,text/plain,application/json"
          hidden
          onChange={(event) => void importFile(event.target.files?.[0])}
        />
      )}
      <div className="workspace">
        <div className="document-workspace">
          {layout.mobile ? (
            <MobileTabs
              docs={docs}
              active={active}
              displayName={displayName}
              onSelect={setActive}
              onClose={(id) => void closeTab(id)}
              onNew={newFile}
            />
          ) : (
            <nav
              ref={tabsElement}
              className="tabs desktop-tabs"
              aria-label={t('Open tabs')}
              onDragOver={handleTabsDragOver}
              onDragLeave={handleTabsDragLeave}
              onDrop={handleTabsDrop}
            >
              {docs.map((d, index) => {
                const dropSide =
                  tabDropTarget && 'id' in tabDropTarget && tabDropTarget.id === d.id
                    ? tabDropTarget.position
                    : tabDropTarget &&
                        'edge' in tabDropTarget &&
                        (tabDropTarget.edge === 'start' ? index === 0 : index === docs.length - 1)
                      ? tabDropTarget.edge === 'start'
                        ? 'before'
                        : 'after'
                      : null;
                return (
                  <div
                    key={d.id}
                    data-tab-id={d.id}
                    title={displayName(d)}
                    draggable
                    onDragStart={(event) => {
                      draggingTabRef.current = d.id;
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', String(d.id));
                      event.currentTarget.classList.add('dragging');
                      setDraggingTab(d.id);
                    }}
                    onDragOver={(event) => handleTabDragOver(event, d.id)}
                    onDrop={(event) => handleTabDrop(event, d.id)}
                    onDragEnd={handleTabDragEnd}
                    className={`tab ${d.id === active ? 'active' : ''} ${draggingTab === d.id ? 'dragging' : ''} ${dropSide ? `drop-${dropSide}` : ''}`}
                    onClick={() => setActive(d.id)}
                  >
                    <span className="tab-icon">
                      {d.name.toLowerCase().endsWith('.txt') ? t('T') : '文'}
                    </span>
                    <span className="tab-name">
                      {displayName(d)}
                      {d.dirty ? ' •' : ''}
                    </span>
                    <button
                      className="tab-close"
                      draggable={false}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(d.id);
                      }}
                      aria-label={t('Close {0}', { '0': displayName(d) })}
                      title={t('Close {0}', { '0': d.name })}
                    >
                      <ToolbarIcon src={closeIcon} />
                    </button>
                  </div>
                );
              })}
              <button
                className="tab-add"
                onClick={newFile}
                disabled={docs.length >= MAX_OPEN_TABS}
                title={
                  docs.length >= MAX_OPEN_TABS
                    ? t('Tab limit reached ({0})', { 0: MAX_OPEN_TABS })
                    : t('New tab')
                }
                aria-label={t('New tab')}
              >
                <ToolbarIcon src={addIcon} />
              </button>
            </nav>
          )}
          {search.open && !layout.mobile && (
            <NoteSearchBar
              query={search.query}
              onChange={(value) => {
                search.setQuery(value);
                setSuggestions(null);
              }}
              mode={mode}
              onToggleMode={() => {
                setMode((m) => (m === 'kana' ? 'system' : 'kana'));
                requestAnimationFrame(() => searchInput.current?.focus());
              }}
              typingLayout={activeTypingLayout}
              inputRef={searchInput}
              onFocus={() => {
                suppressedReading.current = '';
                setSearchFocused(true);
                refreshSuggestions();
              }}
              onBlur={() => {
                setSearchFocused(false);
                setSuggestions(null);
              }}
              onSelectionChange={refreshSuggestions}
              onKeyDown={(event) => handleAuxiliaryKeyDown(event, 'search')}
              count={search.matches.length}
              index={search.index}
              caseSensitive={search.caseSensitive}
              onToggleCase={() => search.setCaseSensitive((value) => !value)}
              onNavigate={search.navigate}
              onClose={closeSearch}
            />
          )}
          <section
            onContextMenu={handleEditorContextMenu}
            className={`editor-area ${furiganaEnabled ? 'furigana-on' : ''}`}
            style={{ '--editor-font-size': `${fontSize}px` } as CSSProperties}
          >
            {lineNumbers && !layout.mobile && (
              <aside className="gutter" aria-hidden="true">
                <div
                  className="gutter-lines"
                  style={{ transform: `translateY(${-editorScroll}px)` }}
                >
                  {Array.from({ length: lineCount }, (_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
              </aside>
            )}
            <div className="editor-layer">
              {search.open && !layout.mobile && (
                <SearchHighlights
                  key={`search-${current.id}`}
                  text={current.text}
                  matches={search.matches}
                  index={search.index}
                  scrollTop={editorScroll}
                  scrollLeft={editorScrollLeft}
                  editor={editor}
                  fontSize={fontSize}
                  furigana={furiganaEnabled}
                />
              )}
              {furiganaEnabled && (
                <div
                  className="furigana-scroll"
                  aria-hidden="true"
                  style={{ transform: `translate(${-editorScrollLeft}px,${-editorScroll}px)` }}
                >
                  {current.text && (
                    <FuriganaView
                      text={current.text}
                      segmentsByLine={furiganaSegments}
                      overrides={current.rubyOverrides}
                      position={furiganaPosition}
                      fontSize={fontSize}
                    />
                  )}
                </div>
              )}
              <KanaField
                typingLayout={activeTypingLayout}
                key={current.id}
                insertTabs
                value={current.text}
                onChange={(v) => {
                  changeText(current.id, v);
                  requestAnimationFrame(updateComposition);
                }}
                onKeyDown={handleEditorKeyDown}
                onCaretNavigation={navigateComposition}
                onSelectionChange={() => {
                  updateComposition();
                  setCaretVersion((v) => v + 1);
                }}
                onWheel={(event) => {
                  if (!event.ctrlKey) return;
                  event.preventDefault();
                  if (event.deltaY !== 0)
                    setFontSize((size) => clampFontSize(size + (event.deltaY < 0 ? 1 : -1)));
                }}
                onScroll={(top, left) => {
                  setEditorScroll(top);
                  setEditorScrollLeft(left);
                }}
                onElement={(el) => {
                  editor.current = el as HTMLTextAreaElement | null;
                }}
                mode={mode}
                katakana={layout.mobile && mobileKatakana}
                className="editor"
                placeholder={t('Start writing…')}
              />
              {compositionActive && compositionRange && !saveDialog && (
                <CompositionHighlight
                  text={current.text}
                  range={compositionRange}
                  fontSize={fontSize}
                  furigana={furiganaEnabled}
                  scrollTop={editorScroll}
                  scrollLeft={editorScrollLeft}
                />
              )}
            </div>
          </section>
          <footer className="statusbar">
            <div>
              <span className="status-led" />
              {t(status)}
            </div>
            <div className="status-right">
              {layout.mobile && mode === 'kana' && (
                <div className="mobile-script-switch" aria-label={t('Kana script')}>
                  <button
                    type="button"
                    aria-label={t('Hiragana')}
                    aria-pressed={!mobileKatakana}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => setMobileKatakana(false)}
                  >
                    あ
                  </button>
                  <button
                    type="button"
                    aria-label={t('Katakana')}
                    aria-pressed={mobileKatakana}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => setMobileKatakana(true)}
                  >
                    ア
                  </button>
                </div>
              )}
              {!layout.mobile && (
                <button
                  onClick={() => setLineNumbers((v) => !v)}
                  className={`line-toggle ${lineNumbers ? 'active' : ''}`}
                  title={t('Show or hide row numbers on the left side of the text editor')}
                  aria-label={t('Line numbers')}
                  aria-pressed={lineNumbers}
                >
                  <ToolbarIcon src={formatListNumberedIcon} />
                </button>
              )}
              {kanjiSuggestionsEnabled && (
                <button
                  className={`line-toggle ${compositionEnabled ? 'active' : ''}`}
                  aria-label={t('Segmentation')}
                  aria-pressed={compositionEnabled}
                  title={t(
                    'Kanji conversions analyze the highlighted phrase. Press {0} to mark its end without converting it or inserting whitespace. Press {0} again with no new phrase to use the key normally.',
                    { 0: segmentKeyLabel },
                  )}
                  onClick={() => setCompositionEnabled((value) => !value)}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M8 3h8v2h-3v14h3v2H8v-2h3V5H8z" />
                  </svg>
                </button>
              )}
              {furiganaEnabled && (
                <div className="ruby-position" aria-label={t('Furigana position')}>
                  <button
                    onClick={() => setFuriganaPosition('top')}
                    className={furiganaPosition === 'top' ? 'active' : ''}
                    title={t('Furigana above (上)')}
                    aria-pressed={furiganaPosition === 'top'}
                  >
                    上
                  </button>
                  <button
                    onClick={() => setFuriganaPosition('bottom')}
                    className={furiganaPosition === 'bottom' ? 'active' : ''}
                    title={t('Furigana below (下)')}
                    aria-pressed={furiganaPosition === 'bottom'}
                  >
                    下
                  </button>
                </div>
              )}
              <span>{t(lineCount === 1 ? '{0} line' : '{0} lines', { 0: lineCount })}</span>
              <span>
                {t(current.text.length === 1 ? '{0} char' : '{0} chars', {
                  0: current.text.length,
                })}
              </span>
              <span
                className="font-size-status"
                title={t('Text size; Ctrl + mouse wheel to change')}
              >
                {fontSize} px
              </span>
              <span className="language-label">
                {mode === 'kana' ? t('あ Kana') : t('A System')}
              </span>
            </div>
          </footer>
        </div>
        <aside
          id="editor-settings"
          className={mobileSettingsOpen ? 'settings-rail is-open' : 'settings-rail'}
          aria-label={t('Editor settings')}
        >
          <button
            className={`rail-button rail-toggle ${furiganaEnabled ? 'selected' : ''}`}
            onClick={() => setFuriganaEnabled((v) => !v)}
            title={t('Toggle furigana display')}
            aria-label={t('Furigana')}
            aria-pressed={furiganaEnabled}
          >
            <span className="rail-glyph">振</span>
            <span className={`rail-dot ${furiganaEnabled ? 'on' : ''}`} />
            <span className="mobile-control-label">{t('Furigana')}</span>
          </button>
          <button
            className={`rail-button rail-toggle ${kanjiSuggestionsEnabled ? 'selected' : ''}`}
            onClick={() => {
              const enabling = !kanjiSuggestionsEnabled;
              setKanjiSuggestionsEnabled(enabling);
              if (enabling)
                requestAnimationFrame(() => {
                  const el = editor.current;
                  if (el) {
                    el.focus();
                    setCaretVersion((v) => v + 1);
                  }
                });
              else setSuggestions(null);
            }}
            title={
              layout.mobile
                ? t('Toggle kanji conversions; tap a candidate to accept suggestion')
                : t('Toggle kanji conversions; press {0} to accept suggestion', {
                    0: acceptKeyLabel,
                  })
            }
            aria-label={t('Kanji conversions')}
            aria-pressed={kanjiSuggestionsEnabled}
          >
            <span className="rail-glyph">漢</span>
            <span className={`rail-dot ${kanjiSuggestionsEnabled ? 'on' : ''}`} />
            <span className="mobile-control-label">{t('Kanji conversions')}</span>
          </button>
          <button
            className={`rail-button rail-mode rail-toggle ${mode === 'kana' ? 'selected' : ''}`}
            onClick={() => setMode((m) => (m === 'kana' ? 'system' : 'kana'))}
            title={t('Toggle kana/system input (Ctrl+Shift+Space)')}
            aria-label={t('Input mode: {0}', { '0': mode === 'kana' ? 'Kana' : t('System') })}
            aria-pressed={mode === 'kana'}
          >
            <span className="rail-glyph">{mode === 'kana' ? 'あ' : 'A'}</span>
            <span className={`rail-dot ${mode === 'kana' ? 'on' : ''}`} />
            <span className="mobile-control-label">
              {mode === 'kana' ? t('あ Kana') : t('A System')}
            </span>
          </button>
          {!layout.mobile && activeTypingLayout === 'jis' && (
            <button
              type="button"
              className={`rail-button rail-toggle ${floatingKeyboard.open ? 'selected' : ''}`}
              title={t(floatingKeyboard.open ? 'Hide JIS keyboard' : 'Show JIS keyboard')}
              aria-label={t(floatingKeyboard.open ? 'Hide JIS keyboard' : 'Show JIS keyboard')}
              aria-pressed={floatingKeyboard.open}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => floatingKeyboard.setOpen(!floatingKeyboard.open)}
            >
              <ToolbarIcon src={keyboardIcon} />
              <span className={`rail-dot ${floatingKeyboard.open ? 'on' : ''}`} />
            </button>
          )}
          <button
            className="rail-button rail-theme"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme')}
            aria-label={theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme')}
          >
            {theme === 'dark' ? '☀' : '☾'}
            <span className="mobile-control-label">
              {theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme')}
            </span>
          </button>
          <div className="rail-bottom">
            {layout.development && (
              <>
                <h2
                  className="rail-section-label rail-development-label"
                  title={t('Development')}
                  aria-label={t('Development')}
                >
                  Dev
                </h2>
                <button
                  type="button"
                  className={
                    layout.preview ? 'rail-button rail-toggle selected' : 'rail-button rail-toggle'
                  }
                  aria-label={t('Force mobile layout')}
                  title={t('Force mobile layout')}
                  aria-pressed={layout.preview}
                  onClick={() => {
                    layout.togglePreview();
                    setMobileSettingsOpen(false);
                  }}
                >
                  <ToolbarIcon src={smartphoneIcon} />
                  <span className="mobile-control-label">{t('Force mobile layout')}</span>
                </button>
              </>
            )}
            {!layout.mobile && (
              <>
                <h2 className="rail-section-label">{t('Config')}</h2>
                <button
                  type="button"
                  className="rail-button"
                  title={t('Keyboard settings')}
                  aria-label={t('Keyboard settings')}
                  aria-haspopup="dialog"
                  onClick={() => {
                    setSuggestions(null);
                    setSettingsInitialTab('actions');
                    setBindingsOpen(true);
                  }}
                >
                  <ToolbarIcon src={keyboardIcon} />
                </button>
              </>
            )}
            <h2 className="rail-section-label rail-help-label">{t('Help')}</h2>
            <button
              className="rail-button rail-keyboard"
              title={t('Input reference')}
              aria-label={t('Input reference')}
              aria-haspopup="dialog"
              onClick={() => {
                setSuggestions(null);
                setKeyboardReferenceOpen(true);
              }}
            >
              <ToolbarIcon src={helpIcon} />
              <span className="mobile-control-label">{t('Input reference')}</span>
            </button>
          </div>
          {layout.mobile && (
            <button
              type="button"
              className="secondary mobile-settings-close"
              onClick={() => setMobileSettingsOpen(false)}
            >
              {t('Close')}
            </button>
          )}
        </aside>
        {layout.mobile && mobileSettingsOpen && (
          <button
            type="button"
            className="mobile-settings-backdrop"
            aria-label={t('Close')}
            onClick={() => setMobileSettingsOpen(false)}
          />
        )}
      </div>
      {suggestions &&
        suggestionAnchor &&
        suggestions.docId === active &&
        (!saveDialog || suggestions.field === 'filename') && (
          <KanjiCandidatePopup
            key={suggestions.docId + '-' + suggestions.field}
            mobile={layout.mobile}
            acceptKeyLabel={acceptKeyLabel}
            anchor={suggestionAnchor}
            reading={suggestions.reading}
            items={suggestions.items}
            selected={suggestions.selected}
            onSelect={(index) =>
              setSuggestions((value) => (value ? { ...value, selected: index } : value))
            }
            onAccept={acceptSuggestion}
          />
        )}
      {editorContextMenu && (
        <div
          ref={contextMenuElement}
          className="editor-context-menu"
          role="menu"
          aria-label={t('Editor context menu')}
          style={{ left: editorContextMenu.left, top: editorContextMenu.top }}
        >
          <button
            role="menuitem"
            disabled={!editorContextMenu.selection}
            onClick={() => runEditorContextAction('cut')}
          >
            {t('Cut')}
          </button>
          <button
            role="menuitem"
            disabled={!editorContextMenu.selection}
            onClick={() => runEditorContextAction('copy')}
          >
            {t('Copy')}
          </button>
          <button role="menuitem" onClick={() => runEditorContextAction('paste')}>
            {t('Paste')}
          </button>
          <button
            role="menuitem"
            disabled={!editorContextMenu.selection}
            onClick={() => runEditorContextAction('delete')}
          >
            {t('Delete')}
          </button>
          <button role="menuitem" onClick={() => runEditorContextAction('select-all')}>
            {t('Select All')}
          </button>
          {(contextHasHiragana || contextHasKatakana) && (
            <>
              <div className="context-divider" />
              {contextHasHiragana && (
                <button role="menuitem" onClick={() => runEditorContextAction('katakana')}>
                  {t('Convert to Katakana')}
                </button>
              )}
              {contextHasKatakana && (
                <button role="menuitem" onClick={() => runEditorContextAction('hiragana')}>
                  {t('Convert to Hiragana')}
                </button>
              )}
            </>
          )}
          {editorContextMenu.selection.trim() && (
            <>
              <div className="context-divider" />
              <button role="menuitem" onClick={() => runEditorContextAction('translate')}>
                {t('Google Translate')}
              </button>
            </>
          )}
        </div>
      )}
      {bindingsOpen && (
        <KeyboardSettingsDialog
          layout={typingLayout}
          initialTab={settingsInitialTab}
          onOpenKeyboard={() => floatingKeyboard.setOpen(true)}
          bindings={bindings}
          onApply={(nextBindings, nextLayout) => {
            setBindings(nextBindings);
            setTypingLayout(nextLayout);
          }}
          onClose={() => setBindingsOpen(false)}
        />
      )}
      {keyboardReferenceOpen && (
        <KeyboardReferenceDialog
          layout={activeTypingLayout}
          onOpenLayout={() => {
            setKeyboardReferenceOpen(false);
            setSettingsInitialTab('layout');
            setBindingsOpen(true);
          }}
          bindings={bindings}
          mobile={layout.mobile}
          onClose={() => setKeyboardReferenceOpen(false)}
        />
      )}
      {saveDialog && (
        <SaveNoteDialog
          typingLayout={activeTypingLayout}
          saveDialog={saveDialog}
          setSaveDialog={setSaveDialog}
          isDesktop={isDesktop}
          mode={mode}
          setMode={setMode}
          katakana={layout.mobile && mobileKatakana}
          filenameInput={filenameInput}
          setCaretVersion={setCaretVersion}
          handleFilenameKeyDown={(event) => handleAuxiliaryKeyDown(event, 'filename')}
          finishSave={finishSave}
        />
      )}
      {browserNotes && (
        <div
          className="overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setBrowserNotes(null);
          }}
        >
          <section className="save-modal library-modal">
            <div className="modal-icon">文</div>
            <h2>{t('Open a saved note')}</h2>
            {docs.length >= MAX_OPEN_TABS && (
              <p>
                {t('You can open up to {0} tabs. Close a tab before opening another.', {
                  0: MAX_OPEN_TABS,
                })}
              </p>
            )}
            <p>
              {t(
                'These notes are stored in this browser on this device. Clearing browser site data can remove them; export a backup to keep a copy.',
              )}
            </p>
            <div className="browser-note-list">
              {browserNotes.length ? (
                browserNotes.map((note) => {
                  const decoded = decodeKwtxt(note.content);
                  const preview = decoded.text.replace(/\s+/g, ' ').trim();
                  return (
                    <div key={note.id} className="browser-note-row">
                      <button
                        className="browser-note"
                        disabled={
                          docs.length >= MAX_OPEN_TABS &&
                          !docs.some((doc) => doc.browserId === note.id)
                        }
                        onClick={() => openBrowserDocument(note)}
                      >
                        <span className="browser-note-title">{note.name}</span>
                        <span className="browser-note-preview">{preview || t('Empty note')}</span>
                        <span className="browser-note-date">
                          {t('Updated')} {new Date(note.updatedAt).toLocaleString(locale)}
                        </span>
                      </button>
                      <button
                        className="browser-note-delete"
                        onClick={() => void deleteSavedNote(note)}
                        aria-label={t('Delete {0}', { '0': note.name })}
                        title={t('Delete saved note')}
                      >
                        {t('Delete')}
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="empty-library">{t('No notes saved in this browser yet.')}</div>
              )}
            </div>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setBrowserNotes(null)}>
                {t('Close')}
              </button>
            </div>
          </section>
        </div>
      )}
      {!layout.mobile &&
        activeTypingLayout === 'jis' &&
        floatingKeyboard.open &&
        !bindingsOpen &&
        !keyboardReferenceOpen &&
        !browserNotes && (
          <FloatingJisKeyboard
            avoidFilenameDialog={Boolean(saveDialog)}
            position={floatingKeyboard.position}
            onPosition={floatingKeyboard.setPosition}
            onClose={() => floatingKeyboard.setOpen(false)}
            enabled={mode === 'kana'}
          />
        )}
    </main>
  );
}
export default App;
