import * as Router from 'expo-router';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { markOf, manifestPingText, nextPending, pendingCount, sessionsOf, statementOf } from '@/features/manifest/logic';
import { useHydrated } from '@/features/manifest/hooks';
import { useManifest } from '@/features/manifest/store';
import { formatDay, formatTime } from '@/lib/format';
import { go } from '@/lib/routes';
import { dayKey, minOf, now } from '@/lib/time';
import { HERO } from '@/theme';
import { NotHere } from '@/features/manifest/parts';
import { Header, Screen, T, toast } from '@/ui';

/**
 * Artboard: design/screens/ManifestPing.dc.html. A "now" card for manifest time. The OS notification
 * is the real one; this card reads the same text from `manifestPingText`, so it never says more than
 * the notification can.
 */

/** Runs while the route is focused. Falls back to mount time where there is no navigator. */
const useWhileFocused: (cb: () => void | (() => void)) => void =
  (Router as unknown as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

export default function ManifestPing() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; time?: string; slotId?: string }>();
  const ready = useHydrated(useManifest);
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const [at, setAt] = useState(() => now());

  useWhileFocused(() => {
    setAt(now());
    const t = setInterval(() => setAt(now()), 15000);
    return () => clearInterval(t);
  });

  const today = dayKey(at);
  const sessions = sessionsOf(items, today);
  const asked = params.id ? items.find((m) => m.id === params.id) : undefined;
  const gone = !!params.id && (!asked || asked.deletedAt !== null);
  const picked = params.id && !gone
    ? sessions.find((s) => s.m.id === params.id && (params.slotId ? s.slot.id === params.slotId : params.time ? String(s.slot.minutes) === params.time : true))
    : undefined;
  const target = picked && !markOf(marks, today, picked.slot.id).done ? picked : nextPending(items, marks, today);
  const left = pendingCount(items, marks, today);

  useEffect(() => {
    if (ready && gone) toast('That one is gone');
  }, [ready, gone]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: '#0c0d12' }} />;
  if (gone) return <Screen header={<Header title="Manifest time" back={{ label: 'Manifest it', to: 'Manifest' }} />}><NotHere heading="That one is gone" to="Manifest" /></Screen>;

  const clock = formatTime(minOf(at));
  const date = formatDay(today, 'long');
  const text = target ? manifestPingText([{ text: statementOf(target.m.text) }], left) : null;
  const heading = target ? `${text?.title}. ${target.index + 1} of ${target.count} today` : 'All done today';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#0c0d12' }} contentContainerStyle={{ flexGrow: 1, paddingTop: 72 + insets.top, paddingHorizontal: 16, paddingBottom: 40 + insets.bottom }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{date}</T>
        <T size={72} lh={80} w={600} title em={-0.04} color="#ffffff" center>{clock}</T>
      </View>
      <View style={{ flex: 1, minHeight: 40 }} />
      <Pressable
        onPress={() => (target ? go('ManifestSession', { id: target.m.id, slotId: target.slot.id, time: String(target.slot.minutes) }) : go('Manifest'))}
        accessibilityRole="link"
        accessibilityLabel={target ? `Open session, ${target.m.title}, ${target.index + 1} of ${target.count}` : 'Open Manifest'}
        style={({ pressed }) => ({ backgroundColor: '#26272d', borderRadius: 28, padding: 18, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={16} lh={20} color="#d4d4da">Betterish</T>
          <T size={16} lh={20} color="#d4d4da">now</T>
        </View>
        <T size={20} lh={25} w={600} color="#ffffff" style={{ marginTop: 6, marginBottom: 2 }}>{heading}</T>
        <T lh={23} color="#ffffff">{target && text ? `${text.body} ${text.tail}` : 'Nothing left for today.'}</T>
        <View style={{ marginTop: 14, minHeight: 64, borderRadius: 24, backgroundColor: HERO.sky, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
          <T w={600} color="#17140f">{target ? 'Open session' : 'Open Manifest'}</T>
        </View>
      </Pressable>
    </ScrollView>
  );
}
