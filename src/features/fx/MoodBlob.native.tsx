import { BlurMask, Canvas, Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import { cancelAnimation, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useFocused } from '@/ui/focus';

/** Same three moods as the journal store; kept here so fx does not import another feature store. */
type Mood = 'Good' | 'Okay' | 'Low';
import { blobPath, lerp, lerpColor, moodLook } from './blob-shape';

/**
 * The mood as a blob. Changing the mood springs it from one shape and colour to the next,
 * with a little jelly overshoot, and it keeps breathing while you look at it.
 */
export function MoodBlob({ mood, size = 168 }: { mood: Mood | null; size?: number }) {
  const reduce = useReducedMotion();
  const look = moodLook(mood);
  const fromR = useSharedValue<readonly number[]>(look.radii);
  const toR = useSharedValue<readonly number[]>(look.radii);
  const fromC = useSharedValue(look.color);
  const toC = useSharedValue(look.color);
  const t = useSharedValue(1);
  const breath = useSharedValue(0);

  useEffect(() => {
    fromR.value = toR.value;
    fromC.value = toC.value;
    toR.value = look.radii;
    toC.value = look.color;
    t.value = reduce ? 1 : 0;
    if (!reduce) t.value = withSpring(1, { damping: 9, stiffness: 90, mass: 0.9 });
  }, [look, reduce, fromR, toR, fromC, toC, t]);

  const on = useFocused();
  useEffect(() => {
    if (reduce || !on) return undefined;
    breath.value = withRepeat(withTiming(1, { duration: 2800 }), -1, true);
    return () => cancelAnimation(breath);
  }, [reduce, on, breath]);

  const box = size + 24;
  const mid = box / 2;
  const d = useDerivedValue(() => {
    const radii = toR.value.map((k, i) => lerp(fromR.value[i] ?? k, k, t.value) * (1 + 0.035 * breath.value * (i % 2 ? 1 : -1)));
    return blobPath(radii, mid, mid, size / 2);
  });
  const color = useDerivedValue(() => lerpColor(fromC.value, toC.value, t.value));

  return (
    <View testID="mood-blob" accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas pointerEvents="none" style={{ position: 'absolute', width: box, height: box }}>
        <Group opacity={0.35}>
          <Path path={d} color={color}><BlurMask blur={14} style="normal" /></Path>
        </Group>
        <Path path={d} color={color} />
      </Canvas>
    </View>
  );
}
