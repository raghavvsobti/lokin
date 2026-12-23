/**
 * The water bottle from the canvas: an SVG body with a clip path. The water
 * rises with a spring and a slow wave scrolls across it (2.4 s loop). With the
 * phone's reduce motion setting on, the level jumps and the wave stands still.
 */
import { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';
import { useFocused } from '@/ui/focus';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const BODY = 'M44 30h32v12c0 10 22 14 22 36v156a18 18 0 01-18 18H40a18 18 0 01-18-18V78c0-22 22-26 22-36z';

/** Top of the water in viewBox units for a 0..1 fill. */
const levelY = (p: number) => 254 - 210 * Math.max(0, Math.min(1, p));

export function Bottle({ pct, w, h, marks = [], label }: {
  /** 0..1 of the day's goal. */
  pct: number;
  w: number;
  h: number;
  /** Refill lines on the side, each 0..1 of the goal. */
  marks?: number[];
  label: string;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const on = useFocused();
  const clipId = `bottle${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const target = levelY(pct);
  const y = useSharedValue(target);
  const phase = useSharedValue(0);

  useEffect(() => {
    y.value = reduce ? target : withSpring(target, { damping: 11, stiffness: 110, mass: 1 });
  }, [target, reduce, y]);

  useEffect(() => {
    if (reduce) {
      cancelAnimation(phase);
      phase.value = 0;
      return;
    }
    if (!on) return;
    phase.value = 0;
    phase.value = withRepeat(withTiming(60, { duration: 2400, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(phase);
  }, [reduce, on, phase]);

  const wave = useAnimatedProps(() => {
    const x = phase.value - 60;
    return { d: `M${x} ${y.value + 4}q15-8 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0V${y.value + 270}H${x}z` };
  });

  const k = h / 260;
  return (
    <View style={{ width: w, height: h }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={w} height={h} viewBox="0 0 120 260">
        <Defs>
          <ClipPath id={clipId}>
            <Path d={BODY} />
          </ClipPath>
        </Defs>
        <Path d={BODY} fill={c.fill} />
        <G clipPath={`url(#${clipId})`}>
          <AnimatedPath animatedProps={wave} fill={c.water} />
          <Path d="M33 84v140" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={6} strokeLinecap="round" />
        </G>
        <Path d={BODY} fill="none" stroke={c.sub} strokeWidth={2.5} />
        <Rect x={40} y={6} width={40} height={22} rx={6} fill={c.ink} />
      </Svg>
      {marks.map((m) => (
        <View key={m} style={{ position: 'absolute', left: Math.round((76 * w) / 112), top: Math.round(levelY(m) * k), width: 15, height: 2, backgroundColor: c.ink }} />
      ))}
    </View>
  );
}
