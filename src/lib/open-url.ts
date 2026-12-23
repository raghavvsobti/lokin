import { Linking, Platform } from 'react-native';

/** Links a phone app answers (dialer, texts, mail, chat apps), not a web page. */
const APP_SCHEME = /^(tel|sms|mailto|whatsapp|botim|market|itms-apps):/i;

/**
 * Open a link. On the web, react-native-web opens every link in a new tab, so a `tel:` link leaves
 * an empty tab behind, and sending the page itself to `tel:` leaves it stuck mid-navigation. Phone
 * links go through a hidden frame instead: the browser hands them to the dialer (or asks which app
 * to use, or does nothing on a computer without one) and Betterish stays on screen and keeps working.
 * Web pages open in a new tab, as before.
 */
export async function openUrl(url: string): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && APP_SCHEME.test(url)) {
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.src = url;
    document.body.appendChild(frame);
    setTimeout(() => frame.remove(), 1000);
    return;
  }
  await Linking.openURL(url);
}
