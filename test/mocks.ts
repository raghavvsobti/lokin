/** Typed access to the `__` helpers on the module mocks in test/setup.ts. */
import { Platform } from 'react-native';

import type { Min } from '../src/lib/time';

type Mod<T> = T & { __reset(): void };
const mod = <T>(name: string) => jest.requireMock(name) as Mod<T>;

export type ScheduledNotification = { identifier: string; content: Record<string, unknown>; trigger: unknown };
export type LocaleState = { languageTag: string; regionCode: string; currencyCode: string; uses24hourClock: boolean; firstWeekday: number; timeZone: string };

/** Change the device locale, region, currency, 12 or 24 hour clock, first weekday (1 is Sunday) or zone. */
export const setLocale = (patch: Partial<LocaleState>) => mod<{ __set(p: Partial<LocaleState>): void }>('expo-localization').__set(patch);

/**
 * Queue what the Android date or time dialog returns. Each call to `DateTimePickerAndroid.open`
 * takes one entry. `null`, or an empty queue, is a dismissed dialog.
 */
let realOS: string | null = null;
/** Jest runs as iOS, where the pickers open a sheet. The dialog mock is the Android path, so using it means Android until the next reset. */
export const asAndroid = () => { if (realOS === null) { realOS = Platform.OS; (Platform as { OS: string }).OS = 'android'; } };

export const queuePicked = (...answers: (Date | null)[]) => { asAndroid(); mod<{ __queue(...a: (Date | null)[]): void }>('@react-native-community/datetimepicker').__queue(...answers); };

/** The props of the iPhone wheel while its sheet is open. */
export const pickerWheel = () => mod<{ __wheel(): Record<string, any> | null }>('@react-native-community/datetimepicker').__wheel();

/** The props of every `DateTimePickerAndroid.open` call since the last reset. */
export const pickerCalls = () => mod<{ __calls(): Record<string, unknown>[] }>('@react-native-community/datetimepicker').__calls();

/** A local wall clock instant, for `queuePicked`. */
export const wallDate = (y: number, m: number, d: number, min: Min = 0) => new Date(y, m - 1, d, Math.floor(min / 60), min % 60);

/** Queue results for the next image library or camera launches. */
export const queueImages = (...results: unknown[]) => mod<{ __queue(...r: unknown[]): void }>('expo-image-picker').__queue(...results);

/** Queue results for the next document picker launches. */
export const queueDocuments = (...results: unknown[]) => mod<{ __queue(...r: unknown[]): void }>('expo-document-picker').__queue(...results);

/** Set the free disk space the in memory file system reports and enforces on writes. */
export const setFreeSpace = (bytes: number) => mod<{ __setFreeSpace(n: number): void }>('expo-file-system').__setFreeSpace(bytes);

/** Every file in the in memory file system with its size in bytes. */
export const files = () => mod<{ __files(): Record<string, number> }>('expo-file-system').__files();

/** Set what biometric or device PIN unlock returns, or whether the phone has the hardware or an enrolled finger. */
export const setAuth = (p: { result?: { success: boolean; error?: string }; hardware?: boolean; enrolled?: boolean }) =>
  mod<{ __set(p: object): void }>('expo-local-authentication').__set(p);

/** Notifications scheduled through the mocked expo-notifications. */
export const scheduled = () => mod<{ __scheduled(): ScheduledNotification[] }>('expo-notifications').__scheduled();

/** Show a notification as delivered while the app is open. */
export const present = (n: Record<string, unknown>) => mod<{ __present(n: Record<string, unknown>): void }>('expo-notifications').__present(n);

/** Simulate a tap on a notification, cold start or running. */
export const tapNotification = (response: unknown) => mod<{ __emitResponse(r: unknown): void }>('expo-notifications').__emitResponse(response);

/** Secure store keys in the in memory vault. */
export const secureKeys = () => mod<{ __keys(): string[] }>('expo-secure-store').__keys();

const RESETTABLE = ['expo-secure-store', 'expo-localization', 'expo-file-system', 'expo-image-picker', 'expo-document-picker', '@react-native-community/datetimepicker', 'expo-local-authentication', 'expo-notifications'];

/**
 * Return every stateful mock to its starting state. test/after-env.ts calls this after each test.
 * A test that replaces a mock with its own `jest.mock` factory has no `__reset`, and is skipped.
 */
export function resetMocks(): void {
  if (realOS !== null) { (Platform as { OS: string }).OS = realOS; realOS = null; }
  for (const name of RESETTABLE) {
    const m = jest.requireMock(name) as { __reset?: () => void };
    m.__reset?.();
  }
}
