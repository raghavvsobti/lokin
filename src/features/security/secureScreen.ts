import * as ScreenCapture from 'expo-screen-capture';
import { useLayoutEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Block screenshots, screen recording and the recents thumbnail (FLAG_SECURE on Android) while the
 * calling screen is mounted and `on` is true. The flag goes on in a layout effect, before the first
 * frame, and comes off when the screen unmounts or `on` turns false. `key` keeps two screens from
 * releasing each other's flag: the flag stays until every key was released.
 */
export function useSecureScreen(key: string, on = true): void {
  useLayoutEffect(() => {
    if (Platform.OS === 'web' || !on) return undefined;
    void Promise.resolve(ScreenCapture.preventScreenCaptureAsync(key)).catch(() => undefined);
    return () => {
      void Promise.resolve(ScreenCapture.allowScreenCaptureAsync(key)).catch(() => undefined);
    };
  }, [key, on]);
}
