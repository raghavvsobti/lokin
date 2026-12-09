import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { markOf, nextPending, sessionsOf, useManifest } from '@/features/manifest/store';
import { dayKey, sortTimes } from '@/features/manifest/time';
import { go } from '@/lib/routes';
import { HERO } from '@/theme';
import { T } from '@/ui';

/** Artboard: design/screens/ManifestPing.dc.html. The lock screen notification; it opens ManifestSession. */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function ManifestPing() {
  const insets = useSafeAreaInsets();
  const now = useNow();
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const today = dayKey(now);

  const all = sessionsOf(items);
  const next = nextPending(items, marks, today) ?? all[all.length - 1];
  const left = all.filter((s) => !markOf(marks, today, s.key).done).length;

  const h12 = now.getHours() % 12 === 0 ? 12 : now.getHours() % 12;
  const time = `${h12}:${String(now.getMinutes()).padStart(2, '0')}`;
  const date = `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;

  const idx = next ? sortTimes(next.m.times).indexOf(next.time) + 1 : 0;
  const title = next ? `Manifest time. ${idx} of ${next.m.times.length} today` : 'Manifest time';
  const tail = left <= 1 ? 'Finish this one and your flame lights up.' : `${left - 1} more after this one today.`;
  const body = next ? `${next.m.text} ${tail}` : 'Write your first manifestation.';

  return (
    <View style={{ flex: 1, backgroundColor: '#0c0d12', paddingTop: 96 + insets.top, paddingHorizontal: 16, paddingBottom: 40 + insets.bottom }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{date}</T>
        <T size={96} lh={104} w={600} title em={-0.04} color="#ffffff" center>{time}</T>
      </View>
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => (next ? go('ManifestSession', { id: next.m.id, time: next.time }) : go('ManifestAdd'))} accessibilityRole="link"
        style={({ pressed }) => ({ backgroundColor: '#26272d', borderRadius: 28, padding: 18, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={15} lh={20} color="#b9b9c0">lokin</T>
          <T size={15} lh={20} color="#b9b9c0">now</T>
        </View>
        <T size={20} lh={25} w={600} color="#ffffff" style={{ marginTop: 6, marginBottom: 2 }}>{title}</T>
        <T lh={23} color="#ffffff">{body}</T>
        <View style={{ marginTop: 14, minHeight: 64, borderRadius: 24, backgroundColor: HERO.lav, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
          <T w={600} color="#1d1d1f">Open session</T>
        </View>
      </Pressable>
    </View>
  );
}
