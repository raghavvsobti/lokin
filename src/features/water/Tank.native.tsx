/**
 * The water tank on the Water screen, drawn with Skia. The surface leans and sloshes with the phone's tilt
 * (accelerometer through reanimated), ripples slowly, and the level springs up when you drink.
 * With reduce motion on it stays calm: no ripple, no slosh.
 */
import { BlurMask, Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import { cancelAnimation, Easing, SensorType, useAnimatedReaction, useAnimatedSensor, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { levelTop, surfacePath, tiltOf } from '@/features/glow/motion';
import { HERO, useTheme } from '@/theme';
import { useFocused } from '@/ui/focus';

const PAD = 8;
const R = 34;
const glass = (w: number, h: number) => `M${R} ${PAD}H${w - R}A${R} ${R} 0 0 1 ${w} ${PAD + R}V${h - PAD - R}A${R} ${R} 0 0 1 ${w - R} ${h - PAD}H${R}A${R} ${R} 0 0 1 0 ${h - PAD - R}V${PAD + R}A${R} ${R} 0 0 1 ${R} ${PAD}Z`;

export function Tank({ pct, w, h, marks = [], label }: { pct: number; w: number; h: number; marks?: number[]; label: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const on = useFocused();
  const top = useSharedValue(levelTop(h, pct, PAD + 6));
  const tilt = useSharedValue(0);
  const phase = useSharedValue(0);
  const sensor = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 40 });

  useEffect(() => {
    const t = levelTop(h, pct, PAD + 6);
    top.value = reduce ? t : withSpring(t, { damping: 9, stiffness: 70, mass: 1 });
  }, [pct, h, reduce, top]);

  useEffect(() => {
    if (reduce) { cancelAnimation(phase); phase.value = 0; return undefined; }
    if (!on) return undefined;
    phase.value = withRepeat(withTiming(Math.PI * 2, { duration: 3200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(phase);
  }, [reduce, on, phase]);

  // Soft springs make it overshoot and settle, which is the slosh.
  useAnimatedReaction(
    () => (reduce ? 0 : tiltOf(-sensor.sensor.value.x)),
    (t) => { 'worklet'; tilt.value = withSpring(t, { damping: 5, stiffness: 45, mass: 1.2 }); },
    [reduce],
  );

  const water = useDerivedValue(() => Skia.Path.MakeFromSVGString(surfacePath(w, h, top.value, tilt.value, phase.value, reduce ? 0 : 2.5 + Math.abs(tilt.value) * 5)) ?? Skia.Path.Make());
  const clip = Skia.Path.MakeFromSVGString(glass(w, h)) ?? Skia.Path.Make();
  const marksTop = marks.map((m) => Math.round(levelTop(h, m, PAD + 6)));

  return (
    <View style={{ width: w, height: h }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Canvas style={{ width: w, height: h }}>
        <Path path={clip} color={c.fill} />
        <Group clip={clip}>
          <Path path={water} color={c.ice} opacity={0.55} transform={[{ translateY: -6 }]} />
          <Path path={water} color={c.water} />
          <Group opacity={0.28}>
            <Path path={Skia.Path.MakeFromSVGString(`M${w * 0.18} ${h * 0.2}V${h * 0.7}`) ?? Skia.Path.Make()} style="stroke" strokeWidth={7} strokeCap="round" color={HERO.butter}><BlurMask blur={2} style="normal" /></Path>
          </Group>
        </Group>
        <Path path={clip} style="stroke" strokeWidth={3} color={c.ink} />
      </Canvas>
      {marksTop.map((y, i) => (
        <View key={marks[i]} style={{ position: 'absolute', right: 0, top: y, width: 16, height: 3, borderRadius: 2, backgroundColor: c.ink }} />
      ))}
    </View>
  );
}
