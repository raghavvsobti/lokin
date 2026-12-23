import { Canvas, Fill, Turbulence } from '@shopify/react-native-skia';
import { memo, useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { HERO, useTheme } from '@/theme';

import { useFocused } from './focus';

const FILL = StyleSheet.absoluteFill;
/** A light is drawn once at this size and stretched. It is a soft gradient, so the stretch does not show. */
const BOX = 200;

const Light = memo(function Light({ id, color, opacity }: { id: string; color: string; opacity: number }) {
  return (
    <Svg width={BOX} height={BOX}>
      <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={color} stopOpacity={opacity} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient></Defs>
      <Circle cx={BOX / 2} cy={BOX / 2} r={BOX / 2} fill={`url(#${id})`} />
    </Svg>
  );
});

/**
 * Screen backdrop. It sits behind every page, so nothing here is drawn twice: the grain is one still
 * canvas, and each of the two lights is a still picture that a transform slides, 55 seconds a lap.
 * Reduce motion parks them.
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

  const s1 = (Math.max(w, 320) * 1.4) / BOX;
  const s2 = (Math.max(w, 320) * 1.2) / BOX;
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: w * (0.15 + 0.5 * t.value) - BOX / 2 }, { translateY: h * (0.08 + 0.22 * t.value) - BOX / 2 }, { scale: s1 }] }));
  const b = useAnimatedStyle(() => ({ transform: [{ translateX: w * (0.95 - 0.55 * t.value) - BOX / 2 }, { translateY: h * (0.78 - 0.3 * t.value) - BOX / 2 }, { scale: s2 }] }));
  const box = { position: 'absolute' as const, left: 0, top: 0, width: BOX, height: BOX };

  return (
    <View testID="backdrop" pointerEvents="none" style={[FILL, { overflow: 'hidden' }]}>
      <Animated.View style={[box, a]}><Light id="bd-warm" color={HERO.pop} opacity={dark ? 0.13 : 0.22} /></Animated.View>
      <Animated.View style={[box, b]}><Light id="bd-cool" color={dark ? HERO.sky : HERO.butter} opacity={dark ? 0.11 : 0.32} /></Animated.View>
      <Canvas pointerEvents="none" style={FILL}>
        <Fill opacity={dark ? 0.07 : 0.06}><Turbulence freqX={0.9} freqY={0.9} octaves={2} seed={7} /></Fill>
      </Canvas>
    </View>
  );
}
