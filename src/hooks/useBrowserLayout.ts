import { useEffect, useState } from 'react';
import { observeBrowserHeight } from '../browserHeight';

const compactQuery = '(max-width: 640px), (max-width: 1000px) and (pointer: coarse)';

/** Browser-only layout state; preview controls are never enabled in production. */
export function useBrowserLayout(isDesktop: boolean) {
  const [narrow, setNarrow] = useState(() => window.matchMedia(compactQuery).matches);
  const [preview, setPreview] = useState(false);
  const development = import.meta.env.DEV && !isDesktop;
  const mobile = !isDesktop && (narrow || (development && preview));
  useEffect(() => {
    const query = window.matchMedia(compactQuery);
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.platform = isDesktop ? 'desktop' : 'browser';
    root.dataset.layout = mobile ? 'mobile' : 'desktop';
    root.dataset.mobilePreview = String(development && preview);
    if (!isDesktop && mobile) return observeBrowserHeight(window, document);
  }, [isDesktop, mobile, development, preview]);
  return { mobile, development, preview, togglePreview: () => setPreview((value) => !value) };
}
