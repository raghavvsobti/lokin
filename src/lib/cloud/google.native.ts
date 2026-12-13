import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
export const googleReady = (): boolean => WEB_CLIENT_ID.length > 0;

/** The Google account picker. Returns an ID token for the server to check, or null when cancelled. */
export async function googleIdToken(): Promise<string | null> {
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const r = await GoogleSignin.signIn();
  if (!isSuccessResponse(r)) return null;
  return r.data.idToken ?? null;
}

export async function googleSignOut(): Promise<void> {
  try { await GoogleSignin.signOut(); } catch { /* not signed in with Google */ }
}
