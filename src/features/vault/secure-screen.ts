import * as ScreenCapture from 'expo-screen-capture';
import { useEffect, useLayoutEffect } from 'react';
import { Platform } from 'react-native';

import { useShowing } from '@/features/security/focused';
import { toast } from '@/ui';
import { useVault } from './store';

const KEY = 'vault';

/**
 * Block screenshots, screen recording and the recents thumbnail while a vault screen is up (FLAG_SECURE).
 * The flag goes on in a layout effect, before the first frame. With "Block screenshots" off it stays off.
 */
export function useSecureScreen(): void {
  const setting = useVault((s) => s.settings.blockScreenshots);
  // Only while a vault screen is showing, not while it sits under another screen.
  const showing = useShowing();
  const block = setting && showing;
  useLayoutEffect(() => {
    if (Platform.OS === 'web' || !block) return undefined;
    void ScreenCapture.preventScreenCaptureAsync(KEY).catch(() => undefined);
    return () => {
      void ScreenCapture.allowScreenCaptureAsync(KEY).catch(() => undefined);
    };
  }, [block]);
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    try {
      const sub = ScreenCapture.addScreenshotListener?.(() => toast('Screenshots are blocked in the vault.'));
      return () => (sub as { remove?: () => void } | undefined)?.remove?.();
    } catch {
      return undefined;
    }
  }, []);
}
