const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
export const googleReady = (): boolean => WEB_CLIENT_ID.length > 0 && typeof document !== 'undefined';

type Gis = { accounts: { id: { initialize: (o: object) => void; renderButton: (el: HTMLElement, o: object) => void; prompt: (cb?: (n: { isNotDisplayed: () => boolean; isSkippedMoment: () => boolean }) => void) => void } } };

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

/**
 * Google's own button, drawn into the element with this id. One Tap (`googleIdToken`) is often
 * hidden by the browser or by an earlier dismissal; the button always opens Google's window.
 * Calls `onToken` with the ID token once the person picks an account.
 */
export async function renderGoogleButton(elementId: string, onToken: (idToken: string) => void, width = 320): Promise<boolean> {
  if (!googleReady()) return false;
  const g = await loadGis();
  const el = document.getElementById(elementId);
  if (!el) return false;
  g.accounts.id.initialize({ client_id: WEB_CLIENT_ID, callback: (r: { credential?: string }) => { if (r.credential) onToken(r.credential); }, ux_mode: 'popup' });
  el.innerHTML = '';
  g.accounts.id.renderButton(el, { type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'left', width: Math.round(Math.min(400, Math.max(200, width))) });
  return true;
}
