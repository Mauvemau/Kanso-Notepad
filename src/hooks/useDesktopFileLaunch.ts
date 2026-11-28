import { useEffect, useRef } from 'react';

type LaunchedFiles = Awaited<ReturnType<NonNullable<Window['kanso']>['takeFileLaunches']>>;

export function useDesktopFileLaunch(ready: boolean, onFiles: (files: LaunchedFiles) => void) {
  const callback = useRef(onFiles);
  callback.current = onFiles;
  useEffect(() => {
    const bridge = window.kanso;
    if (!ready || !bridge) return;
    let disposed = false;
    const drain = async () => {
      try {
        const files = await bridge.takeFileLaunches();
        if (!disposed && files.length) callback.current(files);
      } catch (error) {
        if (!disposed) callback.current([{ path: '', error: String(error) }]);
      }
    };
    // Subscribe before draining; launches arriving during session restore stay queued.
    const unsubscribe = bridge.onFileLaunch(() => void drain());
    void drain();
    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [ready]);
}
