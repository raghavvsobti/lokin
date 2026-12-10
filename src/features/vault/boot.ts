import { Platform } from 'react-native';

import { tmpClear } from './fsio';
import { wireAutoLock } from './lock';

/** Runs once at launch: listen for the app leaving the foreground, and clear any decrypted temp copies. */
if (Platform.OS !== 'web') {
  wireAutoLock();
  try {
    tmpClear();
  } catch {
    // Nothing to clear.
  }
}
