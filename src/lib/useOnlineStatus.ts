import { useEffect, useState } from 'react';

/**
 * Only an explicit `false` counts as offline. The prerender runs in Node, where
 * `navigator` exists (Node 21+) but `navigator.onLine` is undefined; treating
 * "not true" as offline wrote the offline banner into every static page.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
