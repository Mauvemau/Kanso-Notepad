export const BINDING_KEYS = ['Space', 'Tab', 'Enter'] as const;
export type BindingKey = (typeof BINDING_KEYS)[number];
export type InputBindings = { acceptSuggestion: BindingKey; segmentation: BindingKey };
export const DEFAULT_INPUT_BINDINGS: InputBindings = {
  acceptSuggestion: 'Tab',
  segmentation: 'Space',
};
export const bindingsConflict = (bindings: InputBindings) =>
  bindings.acceptSuggestion === bindings.segmentation;

export function readInputBindings(storage: Pick<Storage, 'getItem'>): InputBindings {
  try {
    const value = JSON.parse(storage.getItem('kanso-input-bindings') ?? 'null');
    if (
      value &&
      BINDING_KEYS.includes(value.acceptSuggestion) &&
      BINDING_KEYS.includes(value.segmentation) &&
      !bindingsConflict(value)
    ) {
      return { acceptSuggestion: value.acceptSuggestion, segmentation: value.segmentation };
    }
  } catch {
    /* Missing or unavailable preferences use the standard bindings. */
  }
  return { ...DEFAULT_INPUT_BINDINGS };
}

type KeyEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
};

/** Return null to preserve the key's normal editing or focus behavior. */
export function inputBindingAction(
  event: KeyEvent,
  bindings: InputBindings,
  context: { candidate: boolean; segmentation: boolean; mobile: boolean },
): 'accept' | 'segment' | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing)
    return null;
  if (!context.mobile && bindingsConflict(bindings)) return null;
  const key = event.key === ' ' ? 'Space' : event.key;
  if (!context.mobile && context.candidate && key === bindings.acceptSuggestion) return 'accept';
  if (context.segmentation && key === (context.mobile ? 'Space' : bindings.segmentation))
    return 'segment';
  return null;
}
