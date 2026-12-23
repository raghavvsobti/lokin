import { Canvas, Circle, Fill, Group, RadialGradient, Turbulence, vec } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { HERO, useTheme } from '@/theme';

import { useFocused } from './focus';

const FILL = StyleSheet.absoluteFill;

/**
 * Screen backdrop on its own Skia layers. Grain is one static canvas that draws once.
 * The two blobs live on a second canvas, move by a transform only (no re-shading) and
 * take 50 to 70 seconds per lap. Reduce motion parks them.
 */
export function Backdrop() {
  const { dark } = useTheme();
  const reduce = useReducedMotion();
  const { width: w, height: h } = useWindowDimensions();
  const on = useFocused();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      t.value = 0.35;
      return undefined;
    }
    // Under another screen the lights hold still where they are.
    if (!on) return undefined;
    t.value = withRepeat(withTiming(1, { duration: 55000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [reduce, on, t]);

  const R1 = Math.max(w, 320) * 0.7;
  const R2 = Math.max(w, 320) * 0.6;
  const a = useDerivedValue(() => [{ translateX: w * (0.15 + 0.5 * t.value) }, { translateY: h * (0.08 + 0.22 * t.value) }]);
  const b = useDerivedValue(() => [{ translateX: w * (0.95 - 0.55 * t.value) }, { translateY: h * (0.78 - 0.3 * t.value) }]);
  const warm = `${HERO.pop}${dark ? '22' : '38'}`;
  const cool = dark ? '#92c7ff1c' : '#ffd44752';

  return (
    <View testID="backdrop" pointerEvents="none" style={FILL}>
      <Canvas pointerEvents="none" style={FILL}>
        <Group transform={a}>
          <Circle cx={0} cy={0} r={R1}><RadialGradient c={vec(0, 0)} r={R1} colors={[warm, `${HERO.pop}00`]} /></Circle>
        </Group>
        <Group transform={b}>
          <Circle cx={0} cy={0} r={R2}><RadialGradient c={vec(0, 0)} r={R2} colors={[cool, `${dark ? HERO.sky : HERO.butter}00`]} /></Circle>
        </Group>
      </Canvas>
      <Canvas pointerEvents="none" style={FILL}>
        <Fill opacity={dark ? 0.07 : 0.06}><Turbulence freqX={0.9} freqY={0.9} octaves={2} seed={7} /></Fill>
      </Canvas>
    </View>
  );
}
