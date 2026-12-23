'use no memo';
import { Canvas, Circle, Group, Path, Skia, vec, type SkPath } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { useFocused } from '@/ui/focus';

import { BASE, GRID, moodLabel, swOf, type Shape } from './art';
import type { MascotProps } from './Mascot';
import type { Mood } from './mood';
import { useLook } from './useLook';

export type { MascotProps } from './Mascot';

const cache = new Map<string, SkPath>();
/** A path parsed once, then reused. */
function pathOf(d: string): SkPath {
  let p = cache.get(d);
  if (!p) { p = Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make(); cache.set(d, p); }
  return p;
}

function Piece({ s, k }: { s: Shape; k: number }) {
  const p = pathOf(s.d);
  return (
    <>
      {s.fill ? <Path path={p} color={s.fill} style="fill" /> : null}
      {s.stroke ? <Path path={p} color={s.stroke} style="stroke" strokeWidth={swOf(s.sw ?? 1.5, k)} strokeCap="round" strokeJoin="round" /> : null}
    </>
  );
}

/** Milliseconds for one swing of each mood's idle loop. */
const BEAT: Record<Mood, number> = { blazing: 650, warm: 2200, shivering: 70, asleep: 2400 };

/**
 * The flame character with a gentle idle: blazing flickers, warm sways, shivering shakes a little and
 * asleep breathes with a z that drifts up. Still with reduce motion. The worklets run on the UI thread.
 */
export function Mascot({ mood, size = 48, disc = false, style }: MascotProps) {
  const look = useLook(mood);
  const reduce = useReducedMotion();
  const on = useFocused();
  const t = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    t.value = 0;
    rise.value = 0;
    if (reduce || !on) return undefined;
    t.value = mood === 'shivering'
      ? withRepeat(withSequence(withTiming(1, { duration: BEAT.shivering }), withTiming(-1, { duration: BEAT.shivering * 2 }), withTiming(0, { duration: BEAT.shivering })), -1, false)
      : withRepeat(withTiming(1, { duration: BEAT[mood], easing: Easing.inOut(Easing.sin) }), -1, true);
    if (mood === 'asleep') rise.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, false);
    return () => { cancelAnimation(t); cancelAnimation(rise); };
  }, [mood, reduce, on, t, rise]);

  const body = useDerivedValue(() => {
    const v = t.value;
    if (mood === 'blazing') return [{ scaleX: 1 - 0.035 * v }, { scaleY: 1 + 0.06 * v }];
    if (mood === 'warm') return [{ rotate: (v * 2 - 1) * 0.05 }];
    if (mood === 'shivering') return [{ translateX: v * 0.9 }];
    return [{ scale: 1 + 0.035 * v }];
  });
  const zs = useDerivedValue(() => [{ translateY: -rise.value * 5 }]);
  const zFade = useDerivedValue(() => (reduce ? 1 : 1 - rise.value * 0.85));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={moodLabel(mood)} testID={`mascot-${mood}`} style={[{ width: size, height: size }, style]}>
      <Canvas style={{ width: size, height: size }}>
        <Group transform={[{ scale: size / GRID }]}>
          {disc ? <Circle cx={GRID / 2} cy={GRID / 2} r={GRID / 2} color={look.disc} /> : null}
          <Group transform={[{ translateX: BASE.x }, { translateY: BASE.y }, { scale: look.k }, { translateX: -BASE.x }, { translateY: -BASE.y }]}>
            <Group origin={vec(BASE.x, BASE.y)} transform={body}>
              {look.shapes.map((s, i) => <Piece key={i} s={s} k={look.k} />)}
            </Group>
          </Group>
          {look.zs.length ? (
            <Group transform={zs} opacity={zFade}>
              {look.zs.map((s, i) => <Piece key={`z${i}`} s={s} k={1} />)}
            </Group>
          ) : null}
        </Group>
      </Canvas>
    </View>
  );
}
