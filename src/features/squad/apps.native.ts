import * as Clipboard from 'expo-clipboard';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking } from 'react-native';

import { BOTIM_PACKAGE } from './links';

/**
 * Open Botim with the person's number on the clipboard. Botim publishes no
 * link that opens a chat or starts a call, so this opens the app itself.
 * When Botim is not installed, its Play Store page opens.
 */
export async function openBotim(phone: string): Promise<'opened' | 'missing'> {
  await Clipboard.setStringAsync(phone).catch(() => undefined);
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.MAIN', { packageName: BOTIM_PACKAGE, category: 'android.intent.category.LAUNCHER' });
    return 'opened';
  } catch {
    await Linking.openURL(`market://details?id=${BOTIM_PACKAGE}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${BOTIM_PACKAGE}`).catch(() => undefined));
    return 'missing';
  }
}
