import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { Pressable, View } from 'react-native';

import { useLocalSearchParams } from 'expo-router';

import { back, go } from '@/lib/routes';
import { minOf, now as nowMs, dayKey } from '@/lib/time';
import { formatDay, formatTime } from '@/lib/format';
import { latest, snapshotKey, useRecap } from '@/features/recap/store';
import { HERO } from '@/theme';
import { Screen, T } from '@/ui';

/**
 * Artboard: design/screens/RecapPing.dc.html
 * The recap notification as it lands on the lock screen. Tapping it opens Report.
 */

const LOCK = '#0c0d12';

export default function RecapPing() {
  const snaps = useRecap((s) => s.snapshots);
  const { key } = useLocalSearchParams<{ key?: string }>();
  const snap = latest(snaps);
  const st = useRecap.getState();

  useEffect(() => {
    if (snap) st.interstitialShown(snap.id, nowMs());
  }, [snap?.id]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back('Main'); return true; });
    return () => sub.remove();
  }, []);

  useEffect(() => { if (!snap) go('Report', key ? { key } : undefined); }, [snap, key]);
  if (!snap) return <Screen scroll={false} bg={LOCK}><T color="#ffffff" center style={{ marginTop: 96 }}>Opening your recap</T></Screen>;

  const at = snap.scheduledFor;
  const stamp = formatDay(dayKey(at), 'long');
  const clockText = formatTime(minOf(at)).replace(/\s?(am|pm)$/i, '');
  const late = nowMs() - at > 3600000;
  const meta = late ? `${formatDay(dayKey(at), 'weekday')} ${formatTime(minOf(at)).toLowerCase()}` : 'now';

  return (
    <Screen scroll={false} bg={LOCK} style={{ paddingTop: 96, paddingBottom: 40 }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{stamp}</T>
        <T size={96} lh={104} w={600} title em={-0.04} color="#ffffff" center>{clockText}</T>
      </View>
      <Pressable onPress={() => { st.markSeen(snap.id, nowMs()); go('Report', { key: snapshotKey(snap) }); }} accessibilityRole="button" accessibilityLabel={`Recap ready. Open recap. ${snap.ping.title}. ${snap.ping.body}`}
        style={({ pressed }) => ({ marginTop: 'auto', backgroundColor: '#26272d', borderRadius: 28, padding: 18, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={15} lh={20} color="#b9b9c0">Betterish</T>
          <T size={15} lh={20} color="#b9b9c0">{meta}</T>
        </View>
        <T size={20} lh={25} w={600} color="#ffffff" style={{ marginTop: 6, marginBottom: 2 }}>{snap.ping.title}</T>
        <T lh={23} color="#ffffff">{snap.ping.body}</T>
        <View style={{ marginTop: 14, minHeight: 64, borderRadius: 32, backgroundColor: HERO.pop, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 16 }}>
          <T w={600} color="#17140f" center>Open recap</T>
        </View>
      </Pressable>
    </Screen>
  );
}
