import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { go } from '@/lib/routes';
import { longDate } from '@/features/cards/srs';
import { useRecap } from '@/features/recap/store';
import { HERO } from '@/theme';
import { Screen, T } from '@/ui';

/**
 * Artboard: design/screens/RecapPing.dc.html
 * The recap notification as it lands on the lock screen. Tapping it opens Report.
 */

const LOCK = '#0c0d12';

function clock(d: Date) {
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function RecapPing() {
  const ping = useRecap((s) => s.ping);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <Screen scroll={false} bg={LOCK} style={{ paddingTop: 96, paddingBottom: 40 }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{longDate(now)}</T>
        <T size={96} lh={104} w={600} title em={-0.04} color="#ffffff" center>{clock(now)}</T>
      </View>
      <Pressable onPress={() => go('Report')} accessibilityRole="link" accessibilityLabel={`lokin, ${ping.title}. ${ping.body}`}
        style={({ pressed }) => ({ marginTop: 'auto', backgroundColor: '#26272d', borderRadius: 28, padding: 18, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={15} lh={20} color="#b9b9c0">lokin</T>
          <T size={15} lh={20} color="#b9b9c0">now</T>
        </View>
        <T size={20} lh={25} w={600} color="#ffffff" style={{ marginTop: 6, marginBottom: 2 }}>{ping.title}</T>
        <T lh={23} color="#ffffff">{ping.body}</T>
        <View style={{ marginTop: 14, minHeight: 48, borderRadius: 24, backgroundColor: HERO.lime, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 16 }}>
          <T w={600} color="#1d1d1f" center>Open recap</T>
        </View>
      </Pressable>
    </Screen>
  );
}
