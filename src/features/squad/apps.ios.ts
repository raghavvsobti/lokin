import * as Clipboard from 'expo-clipboard';
import { Linking } from 'react-native';

/**
 * iPhone: expo-intent-launcher is Android only, so Botim opens through its URL scheme.
 * The number goes on the clipboard first, as on Android. When Botim is not installed, the App Store search opens.
 */
export async function openBotim(phone: string): Promise<'opened' | 'missing'> {
  await Clipboard.setStringAsync(phone).catch(() => undefined);
  try {
    await Linking.openURL('botim://');
    return 'opened';
  } catch {
    await Linking.openURL('itms-apps://search.itunes.apple.com/WebObjects/MZSearch.woa/wa/search?media=software&term=botim').catch(() => undefined);
    return 'missing';
  }
}
