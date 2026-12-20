import { useEffect, useRef, type ReactNode } from 'react';

/** Long press starts selection; movement or scrolling cancels the pending hold. */
export function SelectableVocabularyCard({
  id,
  expanded,
  selectionMode,
  checked,
  onOpen,
  onToggle,
  children,
  title,
}: {
  id: string;
  expanded: boolean;
  selectionMode: boolean;
  checked: boolean;
  onOpen: () => void;
  onToggle: () => void;
  children: ReactNode;
  title: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const cancel = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  useEffect(() => () => cancel(), []);
  return (
    <button
      type="button"
      id={`vocabulary-card-${id}`}
      className={`vocabulary-card${expanded ? ' selected' : ''}${checked ? ' batch-selected' : ''}`}
      aria-expanded={selectionMode ? undefined : expanded}
      aria-pressed={selectionMode ? checked : undefined}
      title={title}
      onPointerDown={(e) => {
        held.current = false;
        cancel();
        if (e.button !== 0 || selectionMode) return;
        origin.current = { x: e.clientX, y: e.clientY };
        timer.current = setTimeout(() => {
          timer.current = null;
          held.current = true;
          onToggle();
        }, 500);
      }}
      onPointerMove={(e) => {
        if (Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > 8) cancel();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onContextMenu={(e) => {
        if (held.current || selectionMode) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.key === ' ' && e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }
      }}
      onClick={() => {
        cancel();
        if (held.current) {
          held.current = false;
          return;
        }
        if (selectionMode) onToggle();
        else onOpen();
      }}
    >
      {selectionMode && (
        <span className="vocabulary-selection-mark" aria-hidden="true">
          {checked && (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          )}
        </span>
      )}
      {children}
    </button>
  );
}
