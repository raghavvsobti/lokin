import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { ago } from '@/lib/format';
import { dayKey, useNow } from '@/lib/time';
import { Btn, Card, T, TextBtn, toast } from '@/ui';

import { canHealth, connectHealth, openHealthApp } from './health';
import { pulledLine } from './healthMath';
import { syncHealthNow } from './healthSync';
import { useGlow } from './store';

const PLAY = 'market://details?id=com.google.android.apps.healthdata';

/** Steps and sleep from Health Connect: connect once, then it syncs when Glow or Recharge opens. */
export function HealthCard() {
  const health = useGlow((s) => s.health);
  const body = useGlow((s) => s.body);
  const at = useNow();
  const [busy, setBusy] = useState(false);
  useEffect(() => { void syncHealthNow(); }, []);
  if (!canHealth) return null;

  const connect = async () => {
    setBusy(true);
    try {
      const r = await connectHealth();
      if (r === 'ok') {
        useGlow.getState().setHealth(true);
        await syncHealthNow(true);
        toast('Connected. Steps and sleep fill in on their own.');
      } else if (r === 'denied') toast('Allow Steps and Sleep for Betterish in Health Connect.');
      else {
        toast(r === 'update' ? 'Update Health Connect first.' : 'Get Health Connect from the Play Store first.');
        Promise.resolve().then(() => Linking.openURL(PLAY)).catch(() => undefined);
      }
    } catch {
      toast('Health Connect did not answer. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const sync = async () => {
    setBusy(true);
    const ok = await syncHealthNow(true);
    setBusy(false);
    toast(ok ? 'Synced.' : 'Nothing new from Health Connect.');
  };

  if (!health?.on) {
    return (
      <Card>
        <T w={600}>Steps and sleep, on their own</T>
        <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>Read them from Health Connect: Samsung Health, Google Fit, Fitbit or your watch. Read only, and it stays on this phone.</T>
        <Btn label={busy ? 'Connecting…' : 'Connect Health Connect'} onPress={() => { void connect(); }} disabled={busy} style={{ marginTop: 12 }} />
      </Card>
    );
  }
  return (
    <Card>
      <T w={600}>Health Connect</T>
      {pulledLine(body, dayKey(at)) ? <T size={17} lh={23} w={600} style={{ marginTop: 4 }}>{pulledLine(body, dayKey(at))}</T> : null}
      <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>{health.at ? `Synced ${ago(health.at, at)}. A night you log by hand keeps your number.` : 'Not synced yet. Tap Sync now.'}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
        <TextBtn label={busy ? 'Syncing…' : 'Sync now'} onPress={() => { void sync(); }} />
        <TextBtn label="Manage" onPress={openHealthApp} />
        <TextBtn label="Turn off" onPress={() => useGlow.getState().setHealth(false)} />
      </View>
    </Card>
  );
}
