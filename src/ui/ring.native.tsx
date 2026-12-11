import { BlurMask, Canvas, Circle, Group, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { HERO, useTheme } from '@/theme';
import type { RingProps } from './ring';

export type { RingProps };

/** Room around the ring so its glow is not clipped. */
const BLEED = 8;

/**
 * The day as a ring, drawn with Skia: a tomato arc springs forward with every
 * habit you tick and glows when the day is complete.
 */
export function DayRing({ size, stroke = 5, done, total, children }: RingProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const part = total > 0 ? Math.min(1, done / total) : 0;
  const end = useSharedValue(part);
  useEffect(() => {
    end.value = reduce ? part : withSpring(part, { damping: 14, stiffness: 120 });
  }, [part, reduce, end]);

  const box = size + BLEED * 2;
  const mid = box / 2;
  const r = (size - stroke) / 2;
  const arc = useMemo(() => {
    // A full circle that starts at 12 o'clock and runs clockwise.
    return Skia.Path.MakeFromSVGString(`M ${mid} ${mid - r} A ${r} ${r} 0 1 1 ${mid - 0.01} ${mid - r}`) ?? Skia.Path.Make();
  }, [mid, r]);

  return (
    <View testID="day-ring" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas pointerEvents="none" style={{ position: 'absolute', top: -BLEED, left: -BLEED, width: box, height: box }}>
        <Circle cx={mid} cy={mid} r={r} style="stroke" strokeWidth={stroke} color={c.fill} />
        {part >= 1 ? (
          <Group opacity={0.6}>
            <Circle cx={mid} cy={mid} r={r} style="stroke" strokeWidth={stroke} color={HERO.pop}><BlurMask blur={6} style="normal" /></Circle>
          </Group>
        ) : null}
        <Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="round" color={HERO.pop} start={0} end={end} />
      </Canvas>
      {children}
    </View>
  );
}
