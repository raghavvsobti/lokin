import { View } from 'react-native';

import { useTheme } from '@/theme';
import { T } from '@/ui';

import { SLEEP_NEED } from './recovery';

const FULL = '#8fe0b0';
const FAIR = '#ffd447';
const SHORT = '#ff8fa8';
const TOP = 600;

/**
 * Seven nights as bars, each in its own soft column, against the 8 hour line. A short night is rose,
 * a fair one yellow, a full one green. Last night is outlined and wears a moon. A night not logged
 * shows an empty column. Plain views, the same everywhere.
 */
export function SleepBars({ nights, height = 170, label }: { nights: readonly number[]; height?: number; label: string }) {
  const { c } = useTheme();
  const top = Math.max(TOP, ...nights);
  const y = (m: number) => Math.round((m / top) * height);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} testID="sleep-bars" style={{ height: height + 22, paddingTop: 22 }}>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', paddingRight: 30 }}>
        {nights.map((m, i) => {
          const lastOne = i === nights.length - 1;
          const tone = m >= SLEEP_NEED - 30 ? FULL : m >= 390 ? FAIR : SHORT;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', height }}>
              <View style={{ width: '70%', maxWidth: 38, height, borderRadius: 14, backgroundColor: c.fill, justifyContent: 'flex-end', overflow: 'hidden', borderWidth: lastOne ? 2 : 0, borderColor: c.ink }}>
                {m > 0 ? (
                  <View style={{ height: Math.max(14, y(m)), borderRadius: 12, backgroundColor: tone, alignItems: 'center', paddingTop: 6 }}>
                    <T size={11} lh={14} w={800} color="#17140f" maxFontSizeMultiplier={1.2}>{(m / 60).toFixed(1)}</T>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 30, bottom: y(SLEEP_NEED), borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: c.ink, opacity: 0.55 }} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', right: 0, width: 28, top: 22 + height - y(SLEEP_NEED) - 9, alignItems: 'flex-end' }}><T size={12} lh={16} w={800} color="sub" maxFontSizeMultiplier={1.2}>8h</T></View>
    </View>
  );
}
