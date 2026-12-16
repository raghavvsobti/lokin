import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
/** iPhone needs its own client id as well as the web one. */
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
export const googleReady = (): boolean => WEB_CLIENT_ID.length > 0 && (Platform.OS !== 'ios' || IOS_CLIENT_ID.length > 0);

/** The Google account picker. Returns an ID token for the server to check, or null when cancelled. */
export async function googleIdToken(): Promise<string | null> {
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, ...(Platform.OS === 'ios' ? { iosClientId: IOS_CLIENT_ID } : {}) });
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const r = await GoogleSignin.signIn();
  if (!isSuccessResponse(r)) return null;
  return r.data.idToken ?? null;
}

export async function googleSignOut(): Promise<void> {
  try { await GoogleSignin.signOut(); } catch { /* not signed in with Google */ }
}

/** Web only: Google's own button. Phones use the account picker instead. */
export async function renderGoogleButton(_elementId: string, _onToken: (idToken: string) => void, _width = 320): Promise<boolean> {
  return false;
}
