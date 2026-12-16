import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Mascot } from '@/features/flame';
import { plural } from '@/lib/format';
import { T } from '@/ui';

export type Streaked = { /** Goes up with every tick, so the same habit can show twice. */ key: number; name: string; days: number };

/** How long the card stays before it sinks away. */
export const STREAK_POP_MS = 2600;

/** The words under the habit name. Pure. */
export function streakWords(days: number): string {
  if (days <= 1) return 'Day one. It starts here.';
  if (days === 2) return '2 days in a row. Keep it warm.';
  return `${plural(days, 'day')} in a row.`;
}

/**
 * A small card that rises from the bottom each time a habit is ticked: its flame and its run.
 * It never blocks a touch and leaves on its own. Milestones and the day's flame get the full screen.
 */
export function StreakPop({ pop }: { pop: Streaked | null }) {
  const reduce = useReducedMotion();
  const show = useSharedValue(0);
  const bump = useSharedValue(1);
  const key = pop?.key ?? 0;
  useEffect(() => {
    if (!key) return;
    if (reduce) {
      show.value = withSequence(withTiming(1, { duration: 0 }), withDelay(STREAK_POP_MS, withTiming(0, { duration: 0 })));
      return;
    }
    show.value = withSequence(withSpring(1, { damping: 14, stiffness: 160 }), withDelay(STREAK_POP_MS, withTiming(0, { duration: 320 })));
    bump.value = withSequence(withTiming(1.25, { duration: 160 }), withSpring(1, { damping: 8, stiffness: 180 }));
  }, [key, reduce, show, bump]);
  const card = useAnimatedStyle(() => ({ opacity: Math.min(1, show.value), transform: [{ translateY: (1 - show.value) * 40 }] }));
  const flame = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  if (!pop) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 112, alignItems: 'center', paddingHorizontal: 20 }}>
      <Animated.View testID="streak-pop" accessibilityLiveRegion="polite" accessible accessibilityLabel={`${pop.name}. ${streakWords(pop.days)}`}
        style={[{ maxWidth: 420, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 10, paddingRight: 18, borderRadius: 30, backgroundColor: '#17140f', borderWidth: 2, borderColor: '#ffd447', boxShadow: '0px 8px 24px rgba(0,0,0,0.35)' }, card]}>
        <Animated.View style={[{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffd447', alignItems: 'center', justifyContent: 'center' }, flame]}>
          <Mascot mood="blazing" size={34} />
        </Animated.View>
        <View style={{ flexShrink: 1 }}>
          <T size={16} lh={21} w={800} title color="#fbf8f1">{pop.name}</T>
          <T size={14} lh={19} w={600} color="#ffd447">{streakWords(pop.days)}</T>
        </View>
      </Animated.View>
    </View>
  );
}
