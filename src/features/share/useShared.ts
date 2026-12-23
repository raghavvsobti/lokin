import { useEffect, useRef } from 'react';

import { importUri, type MediaRef } from '@/lib/media';

/**
 * A screen opened from "Share to Betterish" gets `shared`: one or more photo uris in Betterish's cache,
 * joined by newlines. This copies them into the screen's own media folder once and hands them over.
 */
export function useSharedPhotos(shared: string | undefined, o: { feature: string; draftId?: string }, add: (refs: MediaRef[]) => void): void {
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!shared || done.current === shared) return;
    done.current = shared;
    void (async () => {
      const refs: MediaRef[] = [];
      for (const uri of shared.split('\n').filter(Boolean)) {
        const r = await importUri(uri, { feature: o.feature, draftId: o.draftId, kind: 'photo' });
        if (r.ok) refs.push(r.value);
      }
      if (refs.length) add(refs);
    })();
  }, [shared]); // eslint-disable-line react-hooks/exhaustive-deps
}
