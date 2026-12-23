import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { readBattery, request } from '@/features/auth/perms';
import { openExactAlarmSettings, openNotifySettings, useNotifyStatus } from '@/lib/notify';
import { readExact, setStatus } from '@/lib/notify/permissions';
import { go } from '@/lib/routes';
import { useSettings } from '@/lib/settings';
import { Btn, Card, T } from '@/ui';

type Problem = { id: 'demo' | 'notifications' | 'exact' | 'battery'; title: string; body: string; label: string; fix: () => void };

/** Rechecks exact alarms and battery saver each time the person comes back from phone settings. */
function useBattery(): 'granted' | 'denied' | 'unknown' {
  const [b, setB] = useState(readBattery);
  const recheck = useCallback(() => {
    setB(readBattery());
    void readExact().then((exact) => setStatus({ exact })).catch(() => undefined);
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') recheck(); });
    return () => sub.remove();
  }, [recheck]);
  return b === 'blocked' ? 'denied' : b;
}

/**
 * Everything that stops alarms and pings on this phone, one card each, each with its fix.
 * Renders nothing when all is well. `only` limits it to the worst problem (Today).
 */
export function PingHealth({ only = false }: { only?: boolean }) {
  const demo = useSettings((s) => s.demo);
  const status = useNotifyStatus();
  const battery = useBattery();
  const list: Problem[] = [];
  if (demo) list.push({ id: 'demo', title: 'Sample data is on. Alarms and pings are paused.', body: 'They start once you remove the sample data and add your own.', label: 'Open Settings', fix: () => go('Settings') });
  if (status.permission === 'denied' || status.permission === 'blocked') list.push({ id: 'notifications', title: 'Alerts are off.', body: 'Alarms and pings are saved but cannot reach you.', label: 'Open settings', fix: () => void openNotifySettings() });
  if (status.exact === 'denied') list.push({ id: 'exact', title: 'May ring late. Exact alarms are off.', body: 'Allow exact alarms so alarms and pings come on the minute.', label: 'Allow exact alarms', fix: () => void openExactAlarmSettings() });
  if (battery === 'denied') list.push({ id: 'battery', title: 'Battery saver holds pings back.', body: 'Let Betterish run in the background so reminders come on time.', label: 'Allow it', fix: () => void request('battery') });
  const shown = only ? list.slice(0, 1) : list;
  if (shown.length === 0) return null;
  return (
    <View style={{ gap: 12 }}>
      {shown.map((p) => (
        <Card key={p.id} style={{ gap: 8 }}>
          <T w={600} accessibilityLiveRegion="polite">{p.title}</T>
          <T size={14} lh={19} color="sub">{p.body}</T>
          <Btn kind="s" label={p.label} onPress={p.fix} />
        </Card>
      ))}
    </View>
  );
}
