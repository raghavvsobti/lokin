import { Canvas, Circle, Path, Skia } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { gaugePath, gaugePoint, milestones } from './arc-shape';

/** A chunky three quarter gauge that fills with a spring when it appears and whenever `pct` changes. Ticks at 25, 50 and 75 light up as it passes them. */
export function GoalArc({ pct, size = 72, color, play = 0 }: { pct: number; size?: number; color?: string; play?: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const p = Math.max(0, Math.min(100, pct));
  const fill = useSharedValue(reduce ? p / 100 : 0);
  useEffect(() => {
    fill.value = reduce ? p / 100 : withDelay(120, withSpring(p / 100, { damping: 14, stiffness: 90, mass: 0.9 }));
  }, [p, play, reduce, fill]);
  const stroke = Math.round(size / 7);
  const r = size / 2 - stroke;
  const mid = size / 2;
  const path = Skia.Path.MakeFromSVGString(gaugePath(r, mid, mid));
  return (
    <View testID="goal-arc" accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Canvas pointerEvents="none" style={{ width: size, height: size }}>
        {path ? <Path path={path} style="stroke" strokeWidth={stroke} strokeCap="round" color={c.fill} /> : null}
        {path ? <Path path={path} style="stroke" strokeWidth={stroke} strokeCap="round" color={color ?? c.tint} start={0} end={fill} /> : null}
        {milestones(p).map((m) => {
          const t = gaugePoint(m.at, r, mid, mid);
          return <Circle key={m.at} cx={t.x} cy={t.y} r={stroke / 3} color={m.hit ? c.card : c.sub} />;
        })}
      </Canvas>
    </View>
  );
}
