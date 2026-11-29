import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mobileCandidatePosition } from './mobileCandidatePosition.ts';

const app = { left: 0, right: 390 };
const anchor = { left: 150, top: 210, lineHeight: 40 };

test('compact suggestions appear immediately below the writing line', () => {
  const result = mobileCandidatePosition(anchor, { ...app, top: 0, bottom: 800 }, app, {
    height: 170,
    scrollHeight: 170,
  });
  assert.equal(result.top, anchor.top);
  assert.equal(result.left, 8);
  assert.equal(result.width, 374);
});

test('keyboard resize and viewport panning keep expanded suggestions visible', () => {
  for (const [top, bottom] of [
    [0, 430],
    [80, 460],
    [180, 500],
  ]) {
    const result = mobileCandidatePosition(anchor, { ...app, top, bottom }, app, {
      height: 300,
      scrollHeight: 500,
    });
    assert.ok(result.top >= top + 8);
    assert.ok(result.top + Math.min(300, result.maxHeight) <= bottom - 8);
  }
});

test('suggestions move above a writing line near the keyboard', () => {
  const lowAnchor = { ...anchor, top: 400 };
  const result = mobileCandidatePosition(lowAnchor, { ...app, top: 0, bottom: 430 }, app, {
    height: 170,
    scrollHeight: 170,
  });
  assert.ok(result.top + 170 <= lowAnchor.top - lowAnchor.lineHeight - 8);
});

test('forced mobile preview stays within the preview column', () => {
  const preview = { left: 365, right: 755 };
  const result = mobileCandidatePosition(
    { ...anchor, left: 700 },
    { left: 0, right: 1120, top: 0, bottom: 800 },
    preview,
    { height: 170, scrollHeight: 170 },
  );
  assert.equal(result.left, 373);
  assert.equal(result.width, 374);
});
