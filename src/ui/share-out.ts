import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

import { toast } from './feedback';

type WebNav = { share?: (d: { title?: string; text: string }) => Promise<void> };

/**
 * Hand text to the system share sheet. Most desktop browsers have none, and a Share button that
 * does nothing looks broken, so there the text is copied and a line says so.
 * Rejects where the phone's share sheet fails, as `Share.share` does.
 */
export async function shareOut(message: string, title?: string): Promise<void> {
  if (Platform.OS !== 'web') {
    await Share.share(title ? { title, message } : { message });
    return;
  }
  const nav = (typeof navigator === 'undefined' ? {} : navigator) as WebNav;
  if (nav.share) {
    try {
      await nav.share(title ? { title, text: message } : { text: message });
      return;
    } catch (e) {
      // The person closed the browser's share sheet: that is an answer, not a failure.
      if ((e as { name?: string } | null)?.name === 'AbortError') return;
    }
  }
  await Clipboard.setStringAsync(message);
  toast('Copied. Paste it anywhere.');
}
