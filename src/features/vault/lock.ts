import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { create } from 'zustand';

/** Stays open this long after an unlock, then asks again. */
const OPEN_MS = 5 * 60_000;

type Lock = {
  until: number;
  /** How the phone unlocks: 'Fingerprint', 'Face', 'Passcode' or 'None'. */
  method: string;
  unlock: () => Promise<boolean>;
  lock: () => void;
  detect: () => Promise<void>;
};

/** Session-only state: never saved, so a restart always locks the vault. */
export const useVaultLock = create<Lock>((set, get) => ({
  until: 0,
  method: Platform.OS === 'web' ? 'None' : 'Fingerprint',
  lock: () => set({ until: 0 }),
  detect: async () => {
    if (Platform.OS === 'web') return set({ method: 'None' });
    const [hw, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const T = LocalAuthentication.AuthenticationType;
    const method = !hw || !enrolled ? 'Passcode' : types.includes(T.FINGERPRINT) ? 'Fingerprint' : types.includes(T.FACIAL_RECOGNITION) ? 'Face' : 'Passcode';
    set({ method });
  },
  unlock: async () => {
    // Browsers have no biometrics; the web build is a preview, so it opens straight away.
    if (Platform.OS === 'web') {
      set({ until: Date.now() + OPEN_MS });
      return true;
    }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Open the vault', cancelLabel: 'Cancel', disableDeviceFallback: false });
    if (r.success) set({ until: Date.now() + OPEN_MS });
    // A phone with no screen lock at all cannot protect the vault; let it open.
    else if (r.error === 'not_enrolled' || r.error === 'passcode_not_set' || r.error === 'not_available') set({ until: Date.now() + OPEN_MS });
    return get().until > Date.now();
  },
}));

export const isOpen = (until: number) => until > Date.now();
