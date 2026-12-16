import { View } from 'react-native';

import { HERO, useTheme } from '@/theme';
import { T } from '@/ui';

import { SLEEP_NEED } from './recovery';

/**
 * Seven nights as bars against the 8 hour line. A short night is rose, a fair one butter, a full one
 * mint. Last night has an ink outline. A night not logged is a dotted stub. Plain views, the same everywhere.
 */
export function SleepBars({ nights, height = 150, label }: { nights: readonly number[]; height?: number; label: string }) {
  const { c } = useTheme();
  const top = Math.max(600, ...nights);
  const y = (m: number) => Math.round((m / top) * height);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} testID="sleep-bars" style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: y(SLEEP_NEED), borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: c.sub, opacity: 0.6 }} />
      <View pointerEvents="none" style={{ position: 'absolute', right: 0, bottom: y(SLEEP_NEED) + 3 }}><T size={11} lh={14} w={700} color="sub">8h goal</T></View>
      {nights.map((m, i) => {
        const lastOne = i === nights.length - 1;
        const tone = m >= SLEEP_NEED - 30 ? HERO.mint : m >= 390 ? HERO.butter : HERO.rose;
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height }}>
            {m > 0
              ? <View style={{ width: '62%', maxWidth: 34, height: Math.max(10, y(m)), borderRadius: 10, backgroundColor: tone, borderWidth: lastOne ? 2.5 : 0, borderColor: c.ink }} />
              : <View style={{ width: '62%', maxWidth: 34, height: 14, borderRadius: 7, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.sub, opacity: 0.6 }} />}
          </View>
        );
      })}
    </View>
  );
}
