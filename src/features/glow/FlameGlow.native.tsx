import { BlurMask, Canvas, Circle } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { Flame } from '@/ui';
import { useFocused } from '@/ui/focus';

/** Professional themes show the plain flame, with no halo. */
export function FlameGlow(p: { size?: number; lit?: boolean }) {
  const { pro } = useTheme();
  return pro ? <Flame size={p.size ?? 24} lit={p.lit ?? true} /> : <Glow {...p} />;
}

/** A habit flame with a warm halo that breathes slowly. Unlit flames get no halo. Still with reduce motion. */
function Glow({ size = 24, lit = true }: { size?: number; lit?: boolean }) {
  const reduce = useReducedMotion();
  const on = useFocused();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!lit || reduce || !on) { cancelAnimation(pulse); pulse.value = 1; return undefined; }
    pulse.value = withRepeat(withTiming(0.55, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return undefined;
  }, [lit, reduce, on, pulse]);
  const a = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const pad = Math.round(size * 0.5);
  const box = size + pad * 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {lit ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -pad, left: -pad, width: box, height: box }, a]}>
          <Canvas style={{ width: box, height: box }}>
            <Circle cx={box / 2} cy={box / 2 + size * 0.1} r={size * 0.42} color="#ff9a2e"><BlurMask blur={size * 0.3} style="normal" /></Circle>
          </Canvas>
        </Animated.View>
      ) : null}
      <Flame size={size} lit={lit} />
    </View>
  );
}
