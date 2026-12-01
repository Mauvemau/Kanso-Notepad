export type KeyboardPosition = { x: number; y: number };
export type FloatingKeyboardPreferences = { open: boolean; position: KeyboardPosition | null };
export type KeyboardArea = { left: number; top: number; right: number; bottom: number };
export type KeyboardGeometry = { size: { width: number; height: number }; area: KeyboardArea };
const edgeInset = 8;

/** Attract nearby panel edges to the inside edges of the writing field. */
export function snapKeyboardToArea(
  position: KeyboardPosition,
  { size, area }: KeyboardGeometry,
  threshold = 18,
): KeyboardPosition {
  const nearest = (value: number, targets: number[]) => {
    let closest = value,
      distance = threshold;
    for (const target of targets) {
      const difference = Math.abs(target - value);
      if (difference <= distance) {
        closest = target;
        distance = difference;
      }
    }
    return closest;
  };
  let { x, y } = position;
  if (
    size.width <= area.right - area.left - edgeInset * 2 &&
    y < area.bottom &&
    y + size.height > area.top
  ) {
    x = nearest(x, [area.left + edgeInset, area.right - size.width - edgeInset]);
  }
  if (
    size.height <= area.bottom - area.top - edgeInset * 2 &&
    x < area.right &&
    x + size.width > area.left
  ) {
    y = nearest(y, [area.top + edgeInset, area.bottom - size.height - edgeInset]);
  }
  return { x, y };
}

/** Keep an already-snapped edge attached when the field or panel changes size. */
export function followKeyboardEdges(
  position: KeyboardPosition,
  previous: KeyboardGeometry,
  next: KeyboardGeometry,
): KeyboardPosition {
  let { x, y } = position;
  if (next.size.width <= next.area.right - next.area.left - edgeInset * 2) {
    if (Math.abs(x - previous.area.left - edgeInset) <= 1) x = next.area.left + edgeInset;
    else if (Math.abs(x + previous.size.width - previous.area.right + edgeInset) <= 1)
      x = next.area.right - next.size.width - edgeInset;
  }
  if (next.size.height <= next.area.bottom - next.area.top - edgeInset * 2) {
    if (Math.abs(y - previous.area.top - edgeInset) <= 1) y = next.area.top + edgeInset;
    else if (Math.abs(y + previous.size.height - previous.area.bottom + edgeInset) <= 1)
      y = next.area.bottom - next.size.height - edgeInset;
  }
  return { x, y };
}

export function readFloatingKeyboard(
  storage: Pick<Storage, 'getItem'>,
): FloatingKeyboardPreferences {
  try {
    const value = JSON.parse(storage.getItem('kanso-floating-keyboard') ?? 'null');
    if (value && typeof value.open === 'boolean') {
      const point = value.position;
      return {
        open: value.open,
        position:
          point && Number.isFinite(point.x) && Number.isFinite(point.y)
            ? { x: point.x, y: point.y }
            : null,
      };
    }
  } catch {
    /* A private or restricted browser can still use the keyboard. */
  }
  return { open: false, position: null };
}

export function clampKeyboardPosition(
  position: KeyboardPosition | null,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): KeyboardPosition {
  const desired = position ?? {
    x: viewport.width - size.width - 64,
    y: viewport.height - size.height - 44,
  };
  return {
    x: Math.max(8, Math.min(desired.x, viewport.width - size.width - 8)),
    y: Math.max(8, Math.min(desired.y, viewport.height - size.height - 8)),
  };
}
