import { Canvas, Group, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { EASE_LINEAR } from './ease';
import type { SkeletonProps } from './skeleton';

export type { SkeletonProps };

const BAND = 80;

/** A block in the fill colour with a light band that sweeps across it, drawn with Skia. Reduce motion leaves the still block. */
export function Skeleton({ w = '100%', h = 16, radius = 8, style }: SkeletonProps) {
  const { c, dark } = useTheme();
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      sweep.value = 0;
      return;
    }
    sweep.value = withRepeat(withTiming(1, { duration: 1300, easing: EASE_LINEAR }), -1, false);
  }, [reduce, sweep]);
  const move = useDerivedValue(() => [{ translateX: sweep.value * (width + BAND) - BAND }]);
  const light = dark ? 'rgba(246,240,228,0.10)' : 'rgba(255,255,255,0.65)';
  const clear = dark ? 'rgba(246,240,228,0)' : 'rgba(255,255,255,0)';

  return (
    <View testID="skeleton" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[{ width: w, height: h, borderRadius: radius, backgroundColor: c.fill, overflow: 'hidden' }, style]}>
      {reduce || width === 0 ? null : (
        <Canvas pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width, height: h }}>
          <Group transform={move}>
            <Rect x={0} y={0} width={BAND} height={h}>
              <LinearGradient start={vec(0, 0)} end={vec(BAND, 0)} colors={[clear, light, clear]} />
            </Rect>
          </Group>
        </Canvas>
      )}
    </View>
  );
}
