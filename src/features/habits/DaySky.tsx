import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';
import { T } from '@/ui';

import { onSky, skyAt } from './road-art';
import type { Phase } from './span';

const STARS = [[0.12, 0.2], [0.3, 0.55], [0.46, 0.16], [0.62, 0.42], [0.74, 0.14], [0.9, 0.5], [0.2, 0.8], [0.55, 0.78], [0.84, 0.84]] as const;

/**
 * The top of The grind: the sky as it is right now, the count, and the day as a row of segments,
 * one per stop. A done stop is filled, the one on now is half filled, the rest are open.
 */
export function DaySky({ done, total, line, nowMin, phases }: { done: number; total: number; line: string; nowMin: number; phases: readonly Phase[] }) {
  const { c, dark } = useTheme();
  const top = skyAt(nowMin - 40);
  const foot = skyAt(nowMin + 45);
  const here = skyAt(nowMin);
  const fg = onSky(here);
  const night = fg !== '#17140f';
  const soft = night ? 'rgba(251,248,241,0.28)' : 'rgba(23,20,15,0.2)';
  return (
    <View accessible accessibilityLabel={`${done} of ${total} done. ${line}`}
      style={{ borderRadius: 28, borderWidth: 2, borderColor: dark ? 'rgba(246,240,228,0.3)' : c.ink, overflow: 'hidden', boxShadow: `4px 4px 0px ${dark ? 'rgba(0,0,0,0.6)' : c.ink}` }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="daysky" x1="0" y1="0" x2="0.35" y2="1">
              <Stop offset="0" stopColor={top} />
              <Stop offset="1" stopColor={foot} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#daysky)" />
        </Svg>
        {night ? STARS.map(([x, y], i) => (
          <View key={i} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, width: i % 3 === 0 ? 4 : 3, height: i % 3 === 0 ? 4 : 3, borderRadius: 2, backgroundColor: '#fff8dc', opacity: 0.85 }} />
        )) : null}
      </View>
      {/* The sun by day, the moon by night. */}
      <View pointerEvents="none" style={{ position: 'absolute', right: 18, top: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: night ? '#fff8dc' : '#fff3b0', opacity: 0.95, boxShadow: `0px 0px 22px ${night ? 'rgba(255,248,220,0.55)' : 'rgba(255,243,176,0.95)'}` }}>
        {night ? <View style={{ position: 'absolute', left: 14, top: -4, width: 40, height: 40, borderRadius: 20, backgroundColor: here }} /> : null}
      </View>
      <View style={{ padding: 18, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingRight: 56 }}>
          <T size={48} lh={50} w={800} title em={-0.02} color={fg}>{`${done} of ${total}`}</T>
          <T size={15} lh={20} w={600} color={fg}>done today</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {phases.map((p, i) => (
            <View key={i} style={{ flex: 1, height: 12, borderRadius: 6, borderWidth: 2, borderColor: fg, backgroundColor: p === 'done' ? fg : soft, overflow: 'hidden' }}>
              {p === 'now' ? <View style={{ width: '50%', height: '100%', backgroundColor: fg }} /> : null}
            </View>
          ))}
        </View>
        <T size={17} lh={22} w={700} color={fg}>{line}</T>
      </View>
    </View>
  );
}
