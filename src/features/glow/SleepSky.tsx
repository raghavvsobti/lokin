import { View } from 'react-native';

import { useTheme } from '@/theme';

import { sleepStars } from './motion';


export type SleepSkyProps = { nights: number[]; goalMin?: number; label: string; height?: number };

/** Web and tests: seven dots on a shallow arc, the last one a moon-sized dot. Native draws the Skia sky (SleepSky.native.tsx). */
export function SleepSky({ nights, goalMin = 480, label, height = 120 }: SleepSkyProps) {
  const { c } = useTheme();
  const stars = sleepStars(nights, goalMin);
  return (
    <View accessible accessibilityLabel={label} style={{ height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
      {stars.map((s, i) => {
        const d = 8 + s.scale * (i === stars.length - 1 ? 30 : 18);
        const lift = Math.sin((i / Math.max(1, stars.length - 1)) * Math.PI) * (height * 0.45);
        return <View key={i} style={{ width: d, height: d, borderRadius: d / 2, marginBottom: lift, backgroundColor: s.lit ? (i === stars.length - 1 ? c.tint : c.ink) : 'transparent', borderWidth: s.lit ? 0 : 1.5, borderColor: c.line }} />;
      })}
    </View>
  );
}
