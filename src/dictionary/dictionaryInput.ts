import type { BindingKey } from '../inputBindings.ts';

type Event = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
  keyCode?: number;
};
/** Enter is a form-field convenience; the user's configured conversion key also works. */
export function isDictionaryAcceptanceKey(event: Event, configured: BindingKey): boolean {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.key === 'Process'
  )
    return false;
  return event.key === 'Enter' || (event.key === ' ' ? 'Space' : event.key) === configured;
}
