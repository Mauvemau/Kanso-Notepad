import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampKeyboardPosition,
  readFloatingKeyboard,
  snapKeyboardToArea,
  followKeyboardEdges,
} from './floatingKeyboardState.ts';
import { virtualKeyFallback } from './virtualKanaKey.ts';

const editorGeometry = {
  size: { width: 620, height: 230 },
  area: { left: 32, right: 1070, top: 149, bottom: 831 },
};

test('keyboard snaps near writing-field edges and corners, with an 8px inset', () => {
  assert.deepEqual(snapKeyboardToArea({ x: 50, y: 168 }, editorGeometry), { x: 40, y: 157 });
  assert.deepEqual(snapKeyboardToArea({ x: 452, y: 583 }, editorGeometry), { x: 442, y: 593 });
  assert.deepEqual(snapKeyboardToArea({ x: 200, y: 300 }, editorGeometry), { x: 200, y: 300 });
  assert.deepEqual(snapKeyboardToArea({ x: 70, y: 300 }, editorGeometry), { x: 70, y: 300 });
});

test('snapping avoids fields too small for the keyboard and distant unrelated edges', () => {
  const small = { ...editorGeometry, area: { left: 32, right: 630, top: 149, bottom: 350 } };
  assert.deepEqual(snapKeyboardToArea({ x: 45, y: 160 }, small), { x: 45, y: 160 });
  assert.deepEqual(snapKeyboardToArea({ x: 40, y: -300 }, editorGeometry), { x: 40, y: -300 });
});

test('snapped edges follow writing-area and keyboard size changes without moving free panels', () => {
  const next = {
    size: { width: 620, height: 250 },
    area: { left: 40, right: 1020, top: 149, bottom: 700 },
  };
  assert.deepEqual(followKeyboardEdges({ x: 442, y: 593 }, editorGeometry, next), {
    x: 392,
    y: 442,
  });
  assert.deepEqual(followKeyboardEdges({ x: 40, y: 157 }, editorGeometry, next), { x: 48, y: 157 });
  assert.deepEqual(followKeyboardEdges({ x: 200, y: 300 }, editorGeometry, next), {
    x: 200,
    y: 300,
  });
});

test('floating keyboard starts clear of the bottom status bar and stays inside a resized viewport', () => {
  assert.deepEqual(
    clampKeyboardPosition(null, { width: 620, height: 230 }, { width: 1120, height: 860 }),
    { x: 436, y: 586 },
  );
  assert.deepEqual(
    clampKeyboardPosition(
      { x: 2000, y: -50 },
      { width: 620, height: 230 },
      { width: 720, height: 520 },
    ),
    { x: 92, y: 8 },
  );
  assert.deepEqual(
    clampKeyboardPosition(
      { x: 1, y: 600 },
      { width: 620, height: 230 },
      { width: 720, height: 520 },
    ),
    { x: 8, y: 282 },
  );
});

test('floating keyboard visibility and position restore safely from preferences', () => {
  const value = { open: true, position: { x: 40, y: 200 } };
  assert.deepEqual(readFloatingKeyboard({ getItem: () => JSON.stringify(value) }), value);
  assert.deepEqual(
    readFloatingKeyboard({ getItem: () => '{"open":true,"position":{"x":"bad","y":0}}' }),
    { open: true, position: null },
  );
  for (const data of [null, '{}', 'invalid'])
    assert.deepEqual(readFloatingKeyboard({ getItem: () => data }), {
      open: false,
      position: null,
    });
});

test('virtual editing defaults insert spaces and line breaks but do not invent actions for ordinary kana keys', () => {
  assert.deepEqual(virtualKeyFallback('かお', 2, 2, 'Space', true), {
    start: 2,
    end: 2,
    text: ' ',
  });
  assert.deepEqual(virtualKeyFallback('かお', 1, 2, 'Enter', true), {
    start: 1,
    end: 2,
    text: '\n',
  });
  assert.equal(virtualKeyFallback('かお', 2, 2, 'Enter', false), null);
  assert.equal(virtualKeyFallback('かお', 2, 2, 'KeyT', true), null);
});

test('virtual Backspace deletes whole graphemes and selections', () => {
  for (const ending of ['が', 'は\u3099', '🙂', '👨‍👩‍👧‍👦']) {
    const text = '前' + ending;
    assert.deepEqual(virtualKeyFallback(text, text.length, text.length, 'Backspace', true), {
      start: 1,
      end: text.length,
      text: '',
    });
  }
  assert.deepEqual(virtualKeyFallback('あいう', 1, 3, 'Backspace', true), {
    start: 1,
    end: 3,
    text: '',
  });
  assert.equal(virtualKeyFallback('', 0, 0, 'Backspace', true), null);
});
