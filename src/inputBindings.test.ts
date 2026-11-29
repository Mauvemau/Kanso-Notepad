import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BINDING_KEYS,
  DEFAULT_INPUT_BINDINGS,
  inputBindingAction,
  readInputBindings,
} from './inputBindings.ts';

const keyEvent = (key: string) => ({
  key: key === 'Space' ? ' ' : key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  isComposing: false,
});

test('each distinct binding pair acts only when its action is available', () => {
  for (const acceptSuggestion of BINDING_KEYS)
    for (const segmentation of BINDING_KEYS) {
      if (acceptSuggestion === segmentation) continue;
      const bindings = { acceptSuggestion, segmentation };
      for (const key of BINDING_KEYS) {
        assert.equal(
          inputBindingAction(keyEvent(key), bindings, {
            candidate: true,
            segmentation: true,
            mobile: false,
          }),
          key === acceptSuggestion ? 'accept' : key === segmentation ? 'segment' : null,
        );
        assert.equal(
          inputBindingAction(keyEvent(key), bindings, {
            candidate: false,
            segmentation: false,
            mobile: false,
          }),
          null,
        );
      }
    }
});

test('conflicts disable both bindings and shortcuts or native IME events remain untouched', () => {
  for (const key of BINDING_KEYS)
    assert.equal(
      inputBindingAction(
        keyEvent(key),
        { acceptSuggestion: key, segmentation: key },
        { candidate: true, segmentation: true, mobile: false },
      ),
      null,
    );
  for (const modifier of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey', 'isComposing']) {
    assert.equal(
      inputBindingAction({ ...keyEvent('Tab'), [modifier]: true }, DEFAULT_INPUT_BINDINGS, {
        candidate: true,
        segmentation: true,
        mobile: false,
      }),
      null,
    );
  }
});

test('mobile retains Space segmentation and tap acceptance regardless of desktop preferences', () => {
  const bindings = { acceptSuggestion: 'Space', segmentation: 'Enter' } as const;
  assert.equal(
    inputBindingAction(keyEvent('Space'), bindings, {
      candidate: true,
      segmentation: true,
      mobile: true,
    }),
    'segment',
  );
  for (const key of BINDING_KEYS)
    assert.equal(
      inputBindingAction(keyEvent(key), bindings, {
        candidate: true,
        segmentation: false,
        mobile: true,
      }),
      null,
    );
});

test('saved valid bindings restore while malformed or conflicting preferences use defaults', () => {
  const preferences = { acceptSuggestion: 'Enter', segmentation: 'Tab' };
  assert.deepEqual(readInputBindings({ getItem: () => JSON.stringify(preferences) }), preferences);
  for (const value of [
    'bad json',
    'null',
    '{"acceptSuggestion":"Escape","segmentation":"Tab"}',
    '{"acceptSuggestion":"Tab","segmentation":"Tab"}',
  ]) {
    assert.deepEqual(readInputBindings({ getItem: () => value }), DEFAULT_INPUT_BINDINGS);
  }
  assert.deepEqual(
    readInputBindings({
      getItem: () => {
        throw new Error('Storage unavailable');
      },
    }),
    DEFAULT_INPUT_BINDINGS,
  );
});
