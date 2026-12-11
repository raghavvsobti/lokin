import { BlurMask, Canvas, Circle, Group, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { arcPath } from './motion';
import type { ChunkyArcProps } from './ChunkyArc';

export type { ChunkyArcProps };

const BLEED = 10;

/** A chunky progress ring drawn with Skia. Springs forward when `pct` grows and glows once it is full. */
export function ChunkyArc({ size, stroke = 14, pct, color, children, label }: ChunkyArcProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const part = Math.max(0, Math.min(1, pct));
  const end = useSharedValue(part);
  useEffect(() => {
    end.value = reduce ? part : withSpring(part, { damping: 13, stiffness: 90 });
  }, [part, reduce, end]);
  const box = size + BLEED * 2;
  const mid = box / 2;
  const r = (size - stroke) / 2;
  const path = useMemo(() => Skia.Path.MakeFromSVGString(arcPath(mid, mid, r)) ?? Skia.Path.Make(), [mid, r]);
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'progressbar' : undefined}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas pointerEvents="none" style={{ position: 'absolute', top: -BLEED, left: -BLEED, width: box, height: box }}>
        <Circle cx={mid} cy={mid} r={r} style="stroke" strokeWidth={stroke} color={c.fill} />
        {part >= 1 ? (
          <Group opacity={0.55}>
            <Circle cx={mid} cy={mid} r={r} style="stroke" strokeWidth={stroke} color={color}><BlurMask blur={8} style="normal" /></Circle>
          </Group>
        ) : null}
        {part > 0 ? <Path path={path} style="stroke" strokeWidth={stroke} strokeCap="round" color={color} start={0} end={end} /> : null}
      </Canvas>
      {children}
    </View>
  );
}
