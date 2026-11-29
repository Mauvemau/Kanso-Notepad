type Bounds = { left: number; right: number; top: number; bottom: number };

/** All coordinates use the layout viewport, including VisualViewport offsets. */
export function mobileCandidatePosition(
  anchor: { left: number; top: number; lineHeight: number },
  viewport: Bounds,
  app: Pick<Bounds, 'left' | 'right'>,
  popup: { height: number; scrollHeight: number },
) {
  const leftEdge = Math.max(viewport.left, app.left) + 8;
  const rightEdge = Math.min(viewport.right, app.right) - 8;
  const width = Math.max(0, Math.min(374, rightEdge - leftEdge));
  const topEdge = viewport.top + 8;
  const bottomEdge = viewport.bottom - 8;
  const below = Math.max(0, bottomEdge - anchor.top);
  const aboveEnd = anchor.top - anchor.lineHeight - 8;
  const above = Math.max(0, aboveEnd - topEdge);
  const preferredHeight = Math.min(300, (viewport.bottom - viewport.top) * 0.5);
  const height = Math.min(popup.scrollHeight, preferredHeight);
  const placeBelow = below >= height || below >= above;
  const available = placeBelow ? below : above;
  const maxHeight = Math.min(preferredHeight, Math.max(80, available));
  const actualHeight = Math.min(popup.height, maxHeight);
  const top = placeBelow ? anchor.top : aboveEnd - actualHeight;
  return {
    width,
    left: Math.max(leftEdge, Math.min(anchor.left, rightEdge - width)),
    top: Math.max(topEdge, Math.min(top, bottomEdge - actualHeight)),
    maxHeight,
  };
}
