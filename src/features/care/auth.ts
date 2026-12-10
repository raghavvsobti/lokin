import * as LocalAuthentication from 'expo-local-authentication';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { type MediaRef } from '@/lib/media';
import { refUri } from './media';

/** Asks for the fingerprint or screen lock before showing something private. Web and phones with no lock just pass. */
export async function unlock(prompt: string): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const ready = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  if (!ready) return true;
  return (await LocalAuthentication.authenticateAsync({ promptMessage: prompt })).success;
}

/** Open a stored file with the phone's own viewer. False when it could not be opened. */
export async function openFile(ref: MediaRef): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      await Linking.openURL(refUri(ref));
      return true;
    }
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(refUri(ref), { mimeType: ref.mime });
    return true;
  } catch {
    return false;
  }
}

