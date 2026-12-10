import { useEffect, useState } from 'react';

type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } };

/** False until the store has been read from the phone, so a screen shows a skeleton and not "0 days". */
export function useHydrated(store: Persisted): boolean {
  const [ready, setReady] = useState(() => store.persist.hasHydrated());
  useEffect(() => {
    if (store.persist.hasHydrated()) { setReady(true); return undefined; }
    return store.persist.onFinishHydration(() => setReady(true));
  }, [store]);
  return ready;
}
