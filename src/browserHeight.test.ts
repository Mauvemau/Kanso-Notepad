import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observeBrowserHeight } from './browserHeight.ts';

function environment() {
  let now = 0,
    nextId = 1;
  const tasks = new Map<number, { at: number; callback: () => void }>();
  const values = new Map<string, string>();
  const viewport = Object.assign(new EventTarget(), { height: 800, scale: 1 });
  const browser = Object.assign(new EventTarget(), {
    visualViewport: viewport as typeof viewport | null,
    innerHeight: 800,
    setTimeout: (callback: () => void, delay: number) => {
      const id = nextId++;
      tasks.set(id, { at: now + delay, callback });
      return id;
    },
    clearTimeout: (id: number) => {
      tasks.delete(id);
    },
    requestAnimationFrame: (callback: () => void) => browser.setTimeout(callback, 16),
    cancelAnimationFrame: (id: number) => {
      tasks.delete(id);
    },
  });
  const page = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    activeElement: { matches: () => false },
    documentElement: {
      style: {
        getPropertyValue: (key: string) => values.get(key) ?? '',
        setProperty: (key: string, value: string) => {
          values.set(key, value);
        },
        removeProperty: (key: string) => {
          values.delete(key);
        },
      },
    },
  });
  const tick = (duration: number) => {
    const end = now + duration;
    while (true) {
      const next = [...tasks].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      now = next[1].at;
      tasks.delete(next[0]);
      next[1].callback();
    }
    now = end;
  };
  const start = () =>
    observeBrowserHeight(browser as unknown as Window, page as unknown as Document);
  return {
    browser,
    page,
    viewport,
    tick,
    start,
    tasks,
    height: () => values.get('--browser-height'),
  };
}

test('keyboard height recovers when the resize event arrives before final measurements', () => {
  const env = environment(),
    stop = env.start();
  env.viewport.height = 340;
  env.viewport.dispatchEvent(new Event('resize'));
  assert.equal(env.height(), '340px');
  env.tick(1000);
  env.viewport.dispatchEvent(new Event('resize'));
  env.tick(180);
  env.viewport.height = 800;
  env.tick(120);
  assert.equal(env.height(), '800px');
  stop();
});

test('a focused field recovers from a missing keyboard-dismiss resize event', () => {
  const env = environment();
  env.page.activeElement.matches = () => true;
  const stop = env.start();
  env.viewport.height = 340;
  env.viewport.dispatchEvent(new Event('resize'));
  env.tick(2000);
  env.viewport.height = 800;
  env.tick(500);
  assert.equal(env.height(), '800px');
  env.page.activeElement.matches = () => false;
  env.page.dispatchEvent(new Event('focusout'));
  env.tick(1000);
  assert.equal(env.tasks.size, 0);
  stop();
});

test('normal-scale rounding is accepted while pinch zoom and invalid sizes do not resize the editor', () => {
  const env = environment(),
    stop = env.start();
  env.viewport.scale = 0.9999999;
  env.viewport.height = 760;
  env.viewport.dispatchEvent(new Event('resize'));
  assert.equal(env.height(), '760px');
  env.viewport.scale = 2;
  env.viewport.height = 380;
  env.viewport.dispatchEvent(new Event('resize'));
  env.tick(1000);
  assert.equal(env.height(), '760px');
  env.viewport.scale = 1;
  env.viewport.height = 0;
  env.viewport.dispatchEvent(new Event('resize'));
  assert.equal(env.height(), '760px');
  env.viewport.height = 800;
  env.viewport.dispatchEvent(new Event('scrollend'));
  assert.equal(env.height(), '800px');
  stop();
});

test('backgrounding pauses checks, returning refreshes height, and cleanup removes all observers', () => {
  const env = environment();
  env.page.activeElement.matches = () => true;
  const stop = env.start();
  env.page.visibilityState = 'hidden';
  env.page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.tasks.size, 0);
  env.viewport.height = 650;
  env.tick(1000);
  assert.equal(env.height(), '800px');
  env.page.visibilityState = 'visible';
  env.browser.dispatchEvent(new Event('pageshow'));
  assert.equal(env.height(), '650px');
  stop();
  assert.equal(env.tasks.size, 0);
  assert.equal(env.height(), undefined);
  env.viewport.dispatchEvent(new Event('resize'));
  env.page.dispatchEvent(new Event('focusin'));
  env.browser.dispatchEvent(new Event('resize'));
  env.tick(1000);
  assert.equal(env.tasks.size, 0);
  assert.equal(env.height(), undefined);
});

test('browsers without VisualViewport use the window height', () => {
  const env = environment();
  env.browser.visualViewport = null;
  const stop = env.start();
  env.browser.innerHeight = 560;
  env.browser.dispatchEvent(new Event('orientationchange'));
  assert.equal(env.height(), '560px');
  stop();
});
