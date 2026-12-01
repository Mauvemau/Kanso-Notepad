import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  clampKeyboardPosition,
  snapKeyboardToArea,
  followKeyboardEdges,
  type KeyboardGeometry,
  type KeyboardPosition,
} from '../floatingKeyboardState';
import { useKeyboardFeedback } from '../hooks/useKeyboardFeedback';
import { useLocalization } from '../i18n/Localization';
import { useKanaInputController } from './KanaInputProvider';
import { JisKeyboard } from './JisKeyboard';
import { ToolbarIcon } from './ToolbarIcon';
import closeIcon from '../../assets/icons/material-symbols-rounded/close.svg';

type Props = {
  position: KeyboardPosition | null;
  onPosition: (position: KeyboardPosition) => void;
  onClose: () => void;
  enabled: boolean;
  avoidFilenameDialog: boolean;
};

export function FloatingJisKeyboard({
  position,
  onPosition,
  onClose,
  enabled,
  avoidFilenameDialog,
}: Props) {
  const { t } = useLocalization();
  const controller = useKanaInputController();
  const physical = useKeyboardFeedback();
  const [shiftLock, setShiftLock] = useState(false);
  const [kanaLock, setKanaLock] = useState(false);
  const [point, setPoint] = useState<KeyboardPosition | null>(position);
  const pointRef = useRef(point);
  pointRef.current = point;
  const [flash, setFlash] = useState<ReadonlySet<string>>(new Set());
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const returnPosition = useRef<KeyboardPosition | null>(null);
  const filenameDialogRef = useRef(avoidFilenameDialog);
  filenameDialogRef.current = avoidFilenameDialog;
  const shifted = physical.shift || shiftLock;
  const katakana = physical.katakana || kanaLock;
  const pressed = new Set([...physical.pressed, ...flash]);
  const commitRef = useRef(onPosition);
  commitRef.current = onPosition;
  const clamp = (value: KeyboardPosition | null) => {
    const rect = panel.current!.getBoundingClientRect();
    return clampKeyboardPosition(value, rect, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
  };
  const dragPosition = (value: KeyboardPosition) => {
    const point = clamp(value);
    const editor = document.querySelector<HTMLTextAreaElement>('textarea.editor');
    if (!editor || avoidFilenameDialog) return point;
    return clamp(
      snapKeyboardToArea(point, {
        size: panel.current!.getBoundingClientRect(),
        area: editor.getBoundingClientRect(),
      }),
    );
  };
  useLayoutEffect(() => {
    if (!panel.current) return;
    let previousGeometry: KeyboardGeometry | null = null;
    let observedEditor: Element | null = null;
    const update = () => {
      const editor = document.querySelector<HTMLTextAreaElement>('textarea.editor');
      if (editor !== observedEditor) {
        if (observedEditor) observer.unobserve(observedEditor);
        if (editor) observer.observe(editor);
        observedEditor = editor;
      }
      const geometry = editor
        ? { size: panel.current!.getBoundingClientRect(), area: editor.getBoundingClientRect() }
        : null;
      const desired =
        geometry && previousGeometry && pointRef.current && !filenameDialogRef.current
          ? followKeyboardEdges(pointRef.current, previousGeometry, geometry)
          : pointRef.current;
      const next = clamp(desired);
      previousGeometry = geometry;
      const previous = pointRef.current;
      if (previous?.x === next.x && previous.y === next.y) return;
      pointRef.current = next;
      setPoint(next);
      commitRef.current(next);
    };
    const observer = new ResizeObserver(update);
    update();
    observer.observe(panel.current);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  useEffect(() => () => clearTimeout(flashTimer.current), []);
  useLayoutEffect(() => {
    if (!panel.current) return;
    if (!avoidFilenameDialog) {
      if (returnPosition.current) {
        const next = clamp(returnPosition.current);
        returnPosition.current = null;
        pointRef.current = next;
        setPoint(next);
      }
      return;
    }
    const current = pointRef.current ?? clamp(null);
    returnPosition.current = current;
    const rect = panel.current.getBoundingClientRect();
    const controls = [
      ...document.querySelectorAll('.overlay input.filename, .overlay .modal-actions button'),
    ].map((element) => element.getBoundingClientRect());
    const overlap = (point: KeyboardPosition) =>
      controls.reduce(
        (area, box) =>
          area +
          Math.max(0, Math.min(point.x + rect.width, box.right) - Math.max(point.x, box.left)) *
            Math.max(0, Math.min(point.y + rect.height, box.bottom) - Math.max(point.y, box.top)),
        0,
      );
    const candidates = [
      current,
      clamp({ x: current.x, y: 8 }),
      clamp({ x: 8, y: 8 }),
      clamp({ x: window.innerWidth, y: 8 }),
      clamp({ x: 8, y: window.innerHeight }),
    ];
    const next = candidates.reduce((best, point) =>
      overlap(point) < overlap(best) ? point : best,
    );
    pointRef.current = next;
    setPoint(next);
  }, [avoidFilenameDialog]);
  const press = (code: string, key: string) => {
    if (!enabled) return;
    if (!controller?.press({ code, key, shift: shifted, katakana })) return;
    clearTimeout(flashTimer.current);
    setFlash(new Set([code]));
    flashTimer.current = setTimeout(() => setFlash(new Set()), 120);
  };
  const finishDrag = (event: PointerEvent<HTMLElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (pointRef.current) {
      if (avoidFilenameDialog) returnPosition.current = pointRef.current;
      commitRef.current(pointRef.current);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return createPortal(
    <aside
      ref={panel}
      className="floating-keyboard"
      aria-label={t('Floating JIS keyboard')}
      style={point ? { left: point.x, top: point.y } : { visibility: 'hidden' }}
    >
      <header
        className="floating-keyboard-handle"
        tabIndex={0}
        aria-label={t('Move keyboard; use arrow keys')}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as Element).closest('button')) return;
          event.preventDefault();
          const rect = panel.current!.getBoundingClientRect();
          drag.current = {
            pointerId: event.pointerId,
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current?.pointerId !== event.pointerId) return;
          const next = dragPosition({
            x: event.clientX - drag.current.x,
            y: event.clientY - drag.current.y,
          });
          pointRef.current = next;
          setPoint(next);
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(event) => {
          if (
            event.target !== event.currentTarget ||
            !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
          )
            return;
          event.preventDefault();
          const start = pointRef.current ?? clamp(null),
            step = event.shiftKey ? 40 : 10;
          const next = clamp({
            x:
              start.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
            y: start.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
          });
          pointRef.current = next;
          setPoint(next);
          commitRef.current(next);
        }}
      >
        <strong>{t('JIS Kana')}</strong>
        <span>{t('Drag to move')}</span>
        <button
          type="button"
          className="floating-keyboard-close"
          title={t('Close keyboard')}
          aria-label={t('Close keyboard')}
          onPointerDown={(event) => event.preventDefault()}
          onClick={onClose}
        >
          <ToolbarIcon src={closeIcon} />
        </button>
      </header>
      <JisKeyboard
        shifted={shifted}
        katakana={katakana}
        pressed={pressed}
        disabled={!enabled}
        onPress={press}
        onShift={() => setShiftLock((value) => !value)}
        onKatakana={() => setKanaLock((value) => !value)}
      />
      <p className="floating-keyboard-hint">
        {enabled
          ? t('Hold Shift or click it for small kana. Caps Lock switches katakana.')
          : t('Enable kana input to use this keyboard.')}
      </p>
    </aside>,
    document.body,
  );
}
