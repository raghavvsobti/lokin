import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useHabit, useHabits } from '@/features/habits/store';
import { celebrateLine, dayState, habitStreak, isDone, mainStreak } from '@/features/habits/streak';
import { WeekFlames } from '@/features/today/parts';
import { useToday } from '@/features/today/store';
import { go } from '@/lib/routes';
import { Btn, Flame, Screen, T } from '@/ui';

/** Artboard: design/screens/Celebrate.dc.html. Opens on a milestone (7, 14, 30, 50, 100, 365). */

function Flicker({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!reduce) v.value = withRepeat(withTiming(1, { duration: 550, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduce, v]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + v.value * 0.04 }, { scaleX: 1 - v.value * 0.02 }] }));
  return <Animated.View style={[{ transformOrigin: 'bottom' }, st]}>{children}</Animated.View>;
}

export default function Celebrate() {
  const { id, n: nParam } = useLocalSearchParams<{ id?: string; n?: string }>();
  const habit = useHabit(id);
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const current = habit ? habitStreak(data, habit, modeDays) : mainStreak(data, modeDays).n;
  const n = Number(nParam) || current;
  const lit = (k: string) => (habit ? isDone(data, habit.id, k) : dayState(data, k, modeDays) === 'lit');

  return (
    <Screen scroll={false} gap={0} style={{ paddingHorizontal: 0 }}
      footer={<View style={{ paddingTop: 12, paddingHorizontal: 16, paddingBottom: 36 }}><Btn label="Stay locked in" onPress={() => go('Main')} style={{ minHeight: 54, borderRadius: 27 }} /></View>}>
      <View style={{ flex: 1, paddingTop: 96, paddingHorizontal: 24, alignItems: 'center' }}>
        <Flicker><Flame size={220} /></Flicker>
        <View accessibilityRole="header" style={{ marginTop: 20, alignItems: 'center' }}>
          <T size={112} lh={108} w={700} title em={-0.05} center>{String(n)}</T>
          <T size={26} lh={32} w={700} title em={-0.02} center>{habit ? `day ${habit.short.toLowerCase()} streak` : 'day streak'}</T>
        </View>
        <T color="sub" center style={{ marginTop: 10, marginBottom: 28 }}>{celebrateLine(n)}</T>
        <View style={{ alignSelf: 'stretch' }}><WeekFlames lit={lit} /></View>
      </View>
    </Screen>
  );
}
