import { Canvas, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { HERO } from '@/theme';
import { scribble } from './ink-shape';

/** A wobbly marker underline that draws itself, then a shorter second stroke, like someone underlining twice. */
export function InkLine({ width = 120, play = 0 }: { width?: number; play?: number }) {
  const reduce = useReducedMotion();
  const one = useSharedValue(reduce ? 1 : 0);
  const two = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    one.value = 0;
    two.value = 0;
    one.value = withTiming(1, { duration: 650 });
    two.value = withDelay(500, withTiming(1, { duration: 450 }));
  }, [play, reduce, one, two]);
  return (
    <View testID="ink-line" accessible={false} importantForAccessibility="no-hide-descendants" style={{ width, height: 14 }}>
      <Canvas pointerEvents="none" style={{ width, height: 14 }}>
        <Path path={scribble(width, 0)} style="stroke" strokeWidth={3} strokeCap="round" color={HERO.pop} start={0} end={one} />
        <Path path={scribble(width * 0.72, 1)} style="stroke" strokeWidth={2} strokeCap="round" color={HERO.pop} start={0} end={two} opacity={0.6} />
      </Canvas>
    </View>
  );
}
