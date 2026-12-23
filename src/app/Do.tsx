import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { findAction } from '@/features/quick/actions';
import { isLocked } from '@/lib/lock';
import { isSignedIn, useSettings } from '@/lib/settings';
import { path } from '@/lib/routes';
import { useTheme } from '@/theme';
import { T, toast } from '@/ui';

/**
 * Artboard: design/screens/Do.dc.html
 *
 * Opened by `betterish://Do?a=<id>` (a widget cell or a launcher shortcut). It runs one quick action and
 * replaces itself with the screen the action lands on, so Back never returns here. A logging action
 * must not run before the person is in: the Gate keeps screens mounted under the lock and signs
 * a stranger out to Login, so this waits for a signed in, onboarded person and a lifted lock.
 */
export default function Do() {
  const { c } = useTheme();
  const { a } = useLocalSearchParams<{ a?: string }>();
  const s = useSettings();
  const ready = isSignedIn(s) && s.onboarded;
  // One run per open. A re-render, or the same link arriving again, never writes twice.
  const ran = useRef(false);

  useEffect(() => {
    if (!ready || ran.current) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    // The Gate sets the lock after this screen mounts, so look once the commit is over, then keep
    // looking until the lock lifts.
    const attempt = () => {
      if (ran.current) return;
      if (isLocked()) {
        timer = setTimeout(attempt, 250);
        return;
      }
      ran.current = true;
      const action = findAction(a);
      if (!action) {
        router.replace(path('Main') as never);
        return;
      }
      const r = action.run();
      if (r.toast) toast(r.toast, r.undo ? { action: { label: 'Undo', onPress: r.undo } } : {});
      router.replace({ pathname: path(r.to), params: r.params } as never);
    };
    timer = setTimeout(attempt, 0);
    return () => clearTimeout(timer);
  }, [a, ready]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper, padding: 32 }}>
      <T color="sub" center accessibilityRole="header">Opening</T>
    </View>
  );
}
