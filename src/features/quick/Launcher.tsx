import { router } from 'expo-router';
import * as QuickActions from 'expo-quick-actions';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { findAction } from './actions';
import { repaintWidgets } from './repaint';
import { shortcutItems } from './shortcuts';

/** Opens the Do screen for a shortcut the person pressed on the app icon. Unknown ids are ignored. */
export function openShortcut(action: { params?: Record<string, unknown> | null } | null | undefined): void {
  const id = action?.params?.a;
  if (typeof id === 'string' && findAction(id)) router.navigate({ pathname: '/Do', params: { a: id } } as never);
}

/**
 * Long press the app icon: Log water, Add a task, Write a note, Start Zen. Sets the shortcuts once
 * and routes a press, also the one that started the app, to `/Do?a=<id>`. Renders nothing, and does
 * nothing on the web.
 */
export function Launcher() {
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    repaintWidgets();
    let sub: { remove: () => void } | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      void Promise.resolve(QuickActions.setItems(shortcutItems())).catch(() => undefined);
      // The shortcut that started the app. Let the navigator mount first.
      const first = QuickActions.initial;
      if (first) timer = setTimeout(() => openShortcut(first), 0);
      sub = QuickActions.addListener(openShortcut);
    } catch {
      // A phone or build without shortcut support keeps working without them.
    }
    return () => {
      clearTimeout(timer);
      sub?.remove();
    };
  }, []);
  return null;
}
