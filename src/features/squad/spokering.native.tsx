import { Canvas, Circle, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import type { SpokeRingProps } from './spokering';
import { ringColor } from './vibe';

export type { SpokeRingProps };

/**
 * How long since you spoke, as a ring around the face. The arc springs round as the gap fills
 * and turns from green to tomato on the way. A friend you spoke to today has a bare track.
 */
export function SpokeRing({ size, frac, stroke = 3, children }: SpokeRingProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const end = useSharedValue(reduce ? frac : 0);
  useEffect(() => {
    end.value = reduce ? frac : withSpring(frac, { damping: 15, stiffness: 90 });
  }, [frac, reduce, end]);
  const mid = size / 2;
  const r = (size - stroke) / 2;
  const arc = useMemo(() => Skia.Path.MakeFromSVGString(`M ${mid} ${mid - r} A ${r} ${r} 0 1 1 ${mid - 0.01} ${mid - r}`) ?? Skia.Path.Make(), [mid, r]);
  return (
    <View testID="spoke-ring" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: size, height: size }}>
        <Circle cx={mid} cy={mid} r={r} style="stroke" strokeWidth={stroke} color={c.fill} />
        <Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="round" color={ringColor(frac)} start={0} end={end} />
      </Canvas>
      {children}
    </View>
  );
}
