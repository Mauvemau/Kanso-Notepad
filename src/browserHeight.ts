/** Keep a mobile editor fitted to the visible viewport throughout keyboard animations. */
export function observeBrowserHeight(browser: Window, page: Document): () => void {
  const viewport = browser.visualViewport;
  const root = page.documentElement;
  let frame = 0;
  let settling: number[] = [];
  let focusCheck: number | undefined;
  let disposed = false;

  const update = () => {
    if (disposed || page.visibilityState === 'hidden') return;
    // Ignore real pinch zoom, but accept rounding around the normal 1× scale.
    if (viewport && Math.abs(viewport.scale - 1) > 0.01) return;
    const height = viewport?.height ?? browser.innerHeight;
    if (!Number.isFinite(height) || height <= 0) return;
    const value = `${height}px`;
    if (root.style.getPropertyValue('--browser-height') !== value)
      root.style.setProperty('--browser-height', value);
  };
  const editing = () =>
    page.visibilityState !== 'hidden' &&
    Boolean(page.activeElement?.matches('textarea, input, [contenteditable="true"]'));
  const checkFocusedField = () => {
    focusCheck = undefined;
    if (disposed || !editing()) return;
    update();
    // Some mobile browsers miss the final keyboard resize event while focus stays
    // in the editor. Only check while editing, and avoid writing unchanged sizes.
    focusCheck = browser.setTimeout(checkFocusedField, 500);
  };
  const clearScheduled = () => {
    browser.cancelAnimationFrame(frame);
    settling.forEach((timer) => browser.clearTimeout(timer));
    settling = [];
    if (focusCheck !== undefined) browser.clearTimeout(focusCheck);
    focusCheck = undefined;
  };
  const refresh = () => {
    clearScheduled();
    if (disposed || page.visibilityState === 'hidden') return;
    update();
    frame = browser.requestAnimationFrame(update);
    // Resize events can precede the final viewport measurements during animation.
    settling = [100, 300, 700].map((delay) => browser.setTimeout(update, delay));
    if (editing()) focusCheck = browser.setTimeout(checkFocusedField, 500);
  };
  const windowEvents = ['resize', 'orientationchange', 'focus', 'pageshow'];
  const documentEvents = ['focusin', 'focusout', 'visibilitychange'];
  const viewportEvents = ['resize', 'scroll', 'scrollend'];
  windowEvents.forEach((event) => browser.addEventListener(event, refresh));
  documentEvents.forEach((event) => page.addEventListener(event, refresh));
  viewportEvents.forEach((event) => viewport?.addEventListener(event, refresh));
  refresh();
  return () => {
    disposed = true;
    clearScheduled();
    windowEvents.forEach((event) => browser.removeEventListener(event, refresh));
    documentEvents.forEach((event) => page.removeEventListener(event, refresh));
    viewportEvents.forEach((event) => viewport?.removeEventListener(event, refresh));
    root.style.removeProperty('--browser-height');
  };
}
