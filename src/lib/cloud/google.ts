const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
export const googleReady = (): boolean => WEB_CLIENT_ID.length > 0 && typeof document !== 'undefined';

type Gis = { accounts: { id: { initialize: (o: object) => void; prompt: (cb?: (n: { isNotDisplayed: () => boolean; isSkippedMoment: () => boolean }) => void) => void } } };

function loadGis(): Promise<Gis> {
  const w = globalThis as unknown as { google?: Gis };
  if (w.google?.accounts) return Promise.resolve(w.google);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (w.google ? resolve(w.google) : reject(new Error('Google did not load.')));
    s.onerror = () => reject(new Error('Google did not load.'));
    document.head.appendChild(s);
  });
}

/** Google Identity Services on the web: the one-tap prompt returns an ID token. Null when dismissed. */
export async function googleIdToken(): Promise<string | null> {
  const g = await loadGis();
  return new Promise((resolve) => {
    g.accounts.id.initialize({ client_id: WEB_CLIENT_ID, callback: (r: { credential?: string }) => resolve(r.credential ?? null), cancel_on_tap_outside: true });
    g.accounts.id.prompt((n) => { if (n.isNotDisplayed() || n.isSkippedMoment()) resolve(null); });
  });
}

export async function googleSignOut(): Promise<void> {}
