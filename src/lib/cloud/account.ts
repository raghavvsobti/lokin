import { setSettings, useSettings } from '../settings';
import { now } from '../time';
import { api, cloudConfigured, WAKE_MS, type CloudUser } from './api';
import { googleIdToken, googleSignOut } from './google';
import { resetCloud, saveCloud, useCloud } from './state';
import { syncPhotos, syncRecords } from './sync';
import { clearToken, readToken, writeToken } from './token';

type Session = { token: string; user: CloudUser };

async function begin(s: Session): Promise<CloudUser> {
  await writeToken(s.token);
  // A new account starts from this phone's data; the first sync merges it with the account's.
  saveCloud({ user: s.user, meta: {}, lastSyncAt: null, error: null });
  // Records first, then `mode`: the Gate opens a screen the moment `mode` changes, and before the
  // account's settings are here that would be onboarding. Photos follow on their own.
  await syncRecords();
  const cur = useSettings.getState();
  setSettings({ mode: 'cloud', name: cur.name || s.user.name, createdAt: cur.createdAt ?? now() });
  void syncPhotos();
  return s.user;
}

export const signUp = (email: string, password: string, name: string) => api<Session>('POST', '/auth/signup', { email, password, name }, null, WAKE_MS).then(begin);
export const signIn = (email: string, password: string) => api<Session>('POST', '/auth/login', { email, password }, null, WAKE_MS).then(begin);

/** Null when the Google picker was closed. */
export async function signInWithGoogle(): Promise<CloudUser | null> {
  const idToken = await googleIdToken();
  if (!idToken) return null;
  return begin(await api<Session>('POST', '/auth/google', { idToken }, null, WAKE_MS));
}

/** Web: the ID token came from Google's own button. */
export const signInWithGoogleToken = (idToken: string) => api<Session>('POST', '/auth/google', { idToken }, null, WAKE_MS).then(begin);

/** Ends the session here and on the server. This phone keeps its data; it just stops syncing. */
export async function signOut(): Promise<void> {
  const t = await readToken();
  if (t) await api('POST', '/auth/logout', undefined, t).catch(() => undefined);
  await clearToken();
  await googleSignOut();
  resetCloud();
  setSettings({ mode: 'local' });
}

/** Deletes the account and everything synced to it. This phone's data stays. */
export async function deleteAccount(): Promise<void> {
  await api('DELETE', '/account');
  await clearToken();
  await googleSignOut();
  resetCloud();
  setSettings({ mode: 'local' });
}

/** At launch: check the saved session still works. A 401 means signed out elsewhere. */
export async function checkSession(): Promise<void> {
  if (!(await readToken())) return;
  try {
    const { user } = await api<{ user: CloudUser }>('GET', '/auth/me');
    saveCloud({ user });
  } catch (e) {
    if ((e as { status?: number }).status === 401) { await clearToken(); resetCloud(); }
  }
}

/** Signed in once, but the server ended the session. Nothing syncs until you sign in again. */
export const sessionLost = (): boolean => cloudConfigured() && useSettings.getState().mode === 'cloud' && !useCloud.getState().user;
