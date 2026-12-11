import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';
import { gaugePath, gaugePoint, milestones } from './arc-shape';

/** Web and tests: the same gauge drawn with SVG, no motion. Native animates it with Skia (GoalArc.native.tsx). */
export function GoalArc({ pct, size = 72, color }: { pct: number; size?: number; color?: string; play?: number }) {
  const { c } = useTheme();
  const stroke = Math.round(size / 7);
  const r = size / 2 - stroke;
  const mid = size / 2;
  const d = gaugePath(r, mid, mid);
  const len = (Math.PI * 2 * r * 270) / 360;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <View testID="goal-arc" accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Path d={d} stroke={c.fill} strokeWidth={stroke} strokeLinecap="round" fill="none" />
        {p > 0 ? <Path d={d} stroke={color ?? c.tint} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${(len * p) / 100} ${len}`} /> : null}
        {milestones(p).map((m) => {
          const t = gaugePoint(m.at, r, mid, mid);
          return <Circle key={m.at} cx={t.x} cy={t.y} r={stroke / 3} fill={m.hit ? c.card : c.sub} />;
        })}
      </Svg>
    </View>
  );
}
