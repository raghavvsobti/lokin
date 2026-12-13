import { Platform } from 'react-native';

/** What unlocks the phone, in the phone's own words: Face ID on iPhone, fingerprint on Android. */
export const bio = (): string => (Platform.OS === 'ios' ? 'Face ID' : 'fingerprint');
export const Bio = (): string => (Platform.OS === 'ios' ? 'Face ID' : 'Fingerprint');
/** The fallback the phone offers: a passcode on iPhone, a PIN or pattern on Android. */
export const pin = (): string => (Platform.OS === 'ios' ? 'passcode' : 'PIN');

/** "a fingerprint or PIN" on Android, "Face ID or a passcode" on iPhone. */
export const unlockWays = (): string => (Platform.OS === 'ios' ? 'Face ID or a passcode' : 'a fingerprint or PIN');
