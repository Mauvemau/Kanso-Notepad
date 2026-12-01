import { useEffect, useRef, useState } from 'react';
import { useLocalization } from '../i18n/Localization';
import { MIN_FONT_SIZE, MAX_FONT_SIZE, MAX_OPEN_TABS } from '../editorSettings';
import { RepeatSizeButton } from './RepeatSizeButton';
import { ToolbarIcon } from './ToolbarIcon';
import noteAddIcon from '../../assets/icons/material-symbols-rounded/note_add.svg';
import folderOpenIcon from '../../assets/icons/material-symbols-rounded/folder_open.svg';
import saveIcon from '../../assets/icons/material-symbols-rounded/save.svg';
import fileUploadIcon from '../../assets/icons/material-symbols-rounded/file_upload.svg';
import fileDownloadIcon from '../../assets/icons/material-symbols-rounded/file_download.svg';
import contentCutIcon from '../../assets/icons/material-symbols-rounded/content_cut.svg';
import contentCopyIcon from '../../assets/icons/material-symbols-rounded/content_copy.svg';
import contentPasteIcon from '../../assets/icons/material-symbols-rounded/content_paste.svg';
import undoIcon from '../../assets/icons/material-symbols-rounded/undo.svg';
import redoIcon from '../../assets/icons/material-symbols-rounded/redo.svg';
import settingsIcon from '../../assets/icons/material-symbols-rounded/settings.svg';
import searchIcon from '../../assets/icons/material-symbols-rounded/search.svg';

type Action =
  | 'new'
  | 'open'
  | 'save'
  | 'saveAll'
  | 'import'
  | 'export'
  | 'cut'
  | 'copy'
  | 'copyAll'
  | 'paste'
  | 'undo'
  | 'redo'
  | 'find'
  | 'toHiragana'
  | 'toKatakana'
  | 'translate';
type Props = {
  canCreate: boolean;
  isDesktop: boolean;
  mobile: boolean;
  settingsOpen: boolean;
  onSettings: () => void;
  fontSize: number;
  hasSelection: boolean;
  onSizeStep: (direction: number) => void;
  actions: Record<Action, () => void>;
};

/** One set of commands, presented inline on desktop and in an overflow panel on mobile. */
export function NotepadToolbar({
  canCreate,
  isDesktop,
  mobile,
  settingsOpen,
  onSettings,
  fontSize,
  hasSelection,
  onSizeStep,
  actions,
}: Props) {
  const { t } = useLocalization();
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setExpanded(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  useEffect(() => setExpanded(false), [mobile]);
  const entries = [
    { id: 'new', label: t('New'), title: t('New file (Ctrl+N)'), icon: noteAddIcon },
    {
      id: 'open',
      label: t('Open'),
      title: isDesktop ? t('Open (Ctrl+O)') : t('Open from this browser (Ctrl+O)'),
      icon: folderOpenIcon,
    },
    { id: 'save', label: t('Save'), title: t('Save (Ctrl+S)'), icon: saveIcon },
    { id: 'saveAll', label: t('Save all'), title: t('Save all (Ctrl+Alt+S)'), icon: saveIcon },
    ...(!isDesktop
      ? [
          { id: 'divider-file' },
          {
            id: 'import',
            label: t('Import'),
            title: t('Import a TXT or Kanso note'),
            icon: fileUploadIcon,
          },
          {
            id: 'export',
            label: t('Export'),
            title: t('Export this note (Ctrl+Shift+S)'),
            icon: fileDownloadIcon,
          },
        ]
      : []),
    { id: 'divider-edit' },
    { id: 'cut', label: t('Cut'), title: t('Cut (Ctrl+X)'), icon: contentCutIcon },
    { id: 'copy', label: t('Copy'), title: t('Copy (Ctrl+C)'), icon: contentCopyIcon },
    { id: 'paste', label: t('Paste'), title: t('Paste (Ctrl+V)'), icon: contentPasteIcon },
    { id: 'undo', label: t('Undo'), title: t('Undo (Ctrl+Z)'), icon: undoIcon },
    { id: 'redo', label: t('Redo'), title: t('Redo (Ctrl+Y)'), icon: redoIcon },
    ...(!mobile
      ? [{ id: 'find', label: t('Find'), title: t('Find in this note (Ctrl+F)'), icon: searchIcon }]
      : []),
    ...(mobile
      ? [{ id: 'copyAll', label: t('Copy'), title: t('Copy all text'), icon: contentCopyIcon }]
      : []),
    ...(mobile && hasSelection
      ? [
          {
            id: 'toHiragana',
            label: t('Convert to Hiragana'),
            title: t('Convert to Hiragana'),
            icon: undefined,
          },
          {
            id: 'toKatakana',
            label: t('Convert to Katakana'),
            title: t('Convert to Katakana'),
            icon: undefined,
          },
          {
            id: 'translate',
            label: t('Google Translate'),
            title: t('Google Translate'),
            icon: undefined,
          },
        ]
      : []),
    { id: 'divider-size' },
  ];
  const renderAction = (entry: (typeof entries)[number]) =>
    'label' in entry ? (
      <button
        key={entry.id}
        type="button"
        className={`toolbar-action action-${entry.id}`}
        aria-label={entry.id === 'copyAll' ? t('Copy all text') : entry.label}
        title={
          !canCreate && ['new', 'import'].includes(entry.id)
            ? t('Tab limit reached ({0})', { 0: MAX_OPEN_TABS })
            : entry.title
        }
        disabled={!canCreate && ['new', 'import'].includes(entry.id)}
        onPointerDown={(event) => {
          if (mobile && ['undo', 'redo', 'copyAll'].includes(entry.id)) event.preventDefault();
        }}
        onClick={() => {
          actions[entry.id as Action]();
          setExpanded(false);
        }}
      >
        {entry.icon && <ToolbarIcon src={entry.icon} />}
        {entry.label}
      </button>
    ) : (
      <i key={entry.id} />
    );
  const sizeControl = (
    <div className="text-size-control" role="group" aria-label={t('Editor text size')}>
      <RepeatSizeButton
        direction={-1}
        disabled={fontSize <= MIN_FONT_SIZE}
        onStep={() => onSizeStep(-1)}
      />
      <output
        aria-label={t('Current text size')}
        title={t('Editor text size; also adjustable with Ctrl + mouse wheel')}
      >
        {fontSize} px
      </output>
      <RepeatSizeButton
        direction={1}
        disabled={fontSize >= MAX_FONT_SIZE}
        onStep={() => onSizeStep(1)}
      />
    </div>
  );
  return (
    <div
      className="toolbar"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setExpanded(false);
          event.stopPropagation();
        }
      }}
    >
      {!mobile && (
        <>
          {entries.map(renderAction)}
          {sizeControl}
        </>
      )}
      {mobile && (
        <>
          <button
            type="button"
            className="mobile-file-trigger"
            aria-label={t('File menu')}
            title={t('File menu')}
            aria-expanded={expanded}
            aria-controls="mobile-file-actions"
            onClick={() => setExpanded((value) => !value)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M4 6h16M4 12h16M4 18h16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <div className="mobile-quick-actions" role="group" aria-label={t('Editing shortcuts')}>
            {entries
              .filter((entry) => ['undo', 'redo', 'copyAll'].includes(entry.id))
              .map(renderAction)}
          </div>
          {sizeControl}
          <button
            type="button"
            className="mobile-settings-trigger"
            aria-label={t('Editor settings')}
            aria-expanded={settingsOpen}
            aria-controls="editor-settings"
            onClick={() => {
              setExpanded(false);
              onSettings();
            }}
          >
            <ToolbarIcon src={settingsIcon} />
          </button>
          {expanded && (
            <div
              className="mobile-file-panel"
              id="mobile-file-actions"
              role="group"
              aria-label={t('File menu')}
            >
              {entries
                .filter(
                  (entry) =>
                    'label' in entry &&
                    !['cut', 'copy', 'paste', 'undo', 'redo', 'copyAll'].includes(entry.id),
                )
                .map(renderAction)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
