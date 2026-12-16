import { useLockCover } from '@/lib/lock';
import { useEffect } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Mascot } from '@/features/flame';
import { count, plural } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { T } from '@/ui';

import { litLine, litTitle } from './litLines';
import { useCountUp } from './useCountUp';

const CREAM = '#fbf8f1';
const SOFT = 'rgba(251,248,241,0.72)';
const GOLD = '#ffd447';
/** Where each ember starts across the screen, how big it is and how long its rise takes. */
const EMBERS = [[0.08, 5, 5200], [0.2, 3, 4300], [0.31, 6, 6100], [0.44, 4, 4700], [0.56, 3, 5600], [0.67, 6, 4500], [0.78, 4, 6300], [0.9, 5, 5000], [0.15, 3, 6800], [0.5, 5, 7200], [0.84, 3, 5800], [0.36, 4, 6600]] as const;
const FLAME_SPARK = 20;

/**
 * The moment the day's flame lights: a calm full screen with the flame, the run, the Spark it paid
 * and one line to keep. It shows once a day. A tap anywhere, or "Keep going", closes it.
 */
export function FlameLit({ open, day, run, name, onClose }: { open: boolean; day: string; run: number; /** Set for one habit's milestone. Missing means the day's flame. */ name?: string; onClose: () => void }) {
  const lockCover = useLockCover();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const spark = useStat('spark.summary');
  const shown = useCountUp(open ? run : 0);
  const breath = useSharedValue(0);
  const rise = useSharedValue(0);
  const enter = useSharedValue(0);

  useEffect(() => {
    if (!open) { enter.value = 0; return; }
    if (reduce) { enter.value = 1; return; }
    enter.value = withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) });
    // A slow breath: about six a minute, the pace of calm breathing.
    breath.value = withRepeat(withSequence(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 4200, easing: Easing.inOut(Easing.sin) })), -1);
    rise.value = withRepeat(withTiming(1, { duration: 60000, easing: Easing.linear }), -1);
  }, [open, reduce, breath, rise, enter]);

  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + breath.value * 0.16 }], opacity: 0.2 + breath.value * 0.14 }));
  const halo2 = useAnimatedStyle(() => ({ transform: [{ scale: 0.86 + breath.value * 0.3 }], opacity: 0.1 + breath.value * 0.08 }));
  const flame = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + enter.value * 0.4 + breath.value * 0.03 }], opacity: enter.value }));
  const text = useAnimatedStyle(() => ({ opacity: enter.value, transform: [{ translateY: (1 - enter.value) * 16 }] }));

  const quiet = !spark || spark.quiet;
  const big = Math.min(260, width * 0.66);
  return (
    <Modal visible={open && !lockCover} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={`${name ?? 'Flame lit'}. ${plural(run, 'day')}. Close`} testID="flame-lit" style={{ flex: 1, backgroundColor: '#141833' }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="flamelit" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#141833" />
                <Stop offset="0.55" stopColor="#3a2452" />
                <Stop offset="0.85" stopColor="#a8503f" />
                <Stop offset="1" stopColor="#ff8a5c" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#flamelit)" />
          </Svg>
          {reduce ? null : EMBERS.map(([x, size, ms], i) => <Ember key={i} x={x * width} size={size} ms={ms} i={i} clock={rise} height={height} />)}
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 48, gap: 18 }}>
          <View style={{ width: big, height: big, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={[{ position: 'absolute', width: big, height: big, borderRadius: big / 2, backgroundColor: GOLD }, halo2]} />
            <Animated.View style={[{ position: 'absolute', width: big * 0.72, height: big * 0.72, borderRadius: big / 2, backgroundColor: GOLD }, halo]} />
            <Animated.View style={reduce ? undefined : flame}><Mascot mood="blazing" size={big * 0.56} /></Animated.View>
          </View>
          <Animated.View style={[{ alignItems: 'center', gap: 6 }, reduce ? undefined : text]}>
            <T size={17} lh={22} w={700} color={GOLD}>{name ?? litTitle(run)}</T>
            <T size={64} lh={66} w={800} title em={-0.03} color={CREAM}>{`Day ${shown}`}</T>
            {quiet ? null : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4 }}>
                {name ? null : <View style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, backgroundColor: GOLD }}><T size={16} lh={20} w={800} color="#17140f">{`+${FLAME_SPARK} Spark`}</T></View>}
                <View style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, borderWidth: 1.5, borderColor: 'rgba(251,248,241,0.5)' }}><T size={16} lh={20} w={700} color={CREAM}>{`${count(spark.earnedToday)} today`}</T></View>
              </View>
            )}
          </Animated.View>
          <Animated.View style={[{ maxWidth: 420, alignItems: 'center' }, reduce ? undefined : text]}>
            <T size={20} lh={29} w={600} color={CREAM} style={{ textAlign: 'center' }}>{litLine(day, run)}</T>
          </Animated.View>
          <Animated.View style={[{ marginTop: 10, alignItems: 'center', gap: 10 }, reduce ? undefined : text]}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Keep going" style={({ pressed }) => ({ minHeight: 54, minWidth: 200, paddingHorizontal: 28, borderRadius: 27, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
              <T size={17} lh={22} w={800} color="#17140f">Keep going</T>
            </Pressable>
            <T size={13} lh={18} color={SOFT}>Take a slow breath with the flame.</T>
          </Animated.View>
        </View>
      </Pressable>
    </Modal>
  );
}

/** One ember drifting up, on its own loop cut from the shared clock. */
function Ember({ x, size, ms, i, clock, height }: { x: number; size: number; ms: number; i: number; clock: SharedValue<number>; height: number }) {
  const style = useAnimatedStyle(() => {
    const p = ((clock.value * 60000) / ms + i * 0.37) % 1;
    return { transform: [{ translateY: -p * height * 0.9 }, { translateX: Math.sin(p * 6.28 + i) * 14 }], opacity: p < 0.15 ? p / 0.15 * 0.8 : (1 - p) * 0.8 };
  });
  return <Animated.View style={[{ position: 'absolute', left: x, bottom: -8, width: size, height: size, borderRadius: size / 2, backgroundColor: i % 3 === 0 ? '#ff8a5c' : GOLD }, style]} />;
}
