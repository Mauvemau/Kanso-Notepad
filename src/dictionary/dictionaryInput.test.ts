import assert from 'node:assert/strict';
import test from 'node:test';
import { isDictionaryAcceptanceKey as accepts } from './dictionaryInput.ts';
test('Enter and configured conversion key work, unbound keys keep their ordinary behavior', () => {
  for (const binding of ['Tab', 'Space', 'Enter'] as const) {
    assert.equal(accepts({ key: 'Enter' }, binding), true);
    assert.equal(accepts({ key: binding === 'Space' ? ' ' : binding }, binding), true);
  }
  assert.equal(accepts({ key: 'Tab' }, 'Space'), false);
  assert.equal(accepts({ key: ' ' }, 'Tab'), false);
});
test('native IME confirmation and modified keys are not intercepted', () => {
  for (const guard of [
    { isComposing: true },
    { keyCode: 229 },
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { shiftKey: true },
  ])
    assert.equal(accepts({ key: 'Enter', ...guard }, 'Tab'), false);
  assert.equal(accepts({ key: 'Process' }, 'Tab'), false);
});
