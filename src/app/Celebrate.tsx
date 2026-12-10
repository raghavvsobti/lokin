import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { pendingCelebrations } from '@/features/habits/actions';
import { useHabits } from '@/features/habits/store';
import { celebrateLine, dayState, habitStreak, isDone, mainStreak } from '@/features/habits/streak';
import { WeekFlames } from '@/features/today/parts';
import { useToday } from '@/features/today/store';
import { plural } from '@/lib/format';
import { back, go } from '@/lib/routes';
import { Btn, EmptyState, Flame, Header, Screen, T } from '@/ui';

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
  const { cid, id, n: nParam } = useLocalSearchParams<{ cid?: string; id?: string; n?: string }>();
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const mark = useHabits((s) => s.markCelebrated);
  const rec = cid ? data.celebrations.find((c) => c.id === cid && c.deletedAt === null) : undefined;
  const scope = rec ? rec.scope : id ?? 'main';
  const habit = scope === 'main' ? undefined : data.habits.find((h) => h.id === scope);
  const n = rec ? rec.n : Number(nParam) || (habit ? habitStreak(data, habit, modeDays) : mainStreak(data, modeDays).n);
  const gone = (cid && !rec) || (scope !== 'main' && !habit) || n < 1;

  useEffect(() => { if (rec && rec.shownAt === null) mark(rec.id); }, [rec, mark]);

  if (gone) {
    return (
      <Screen scroll={false} header={<Header title="Celebrate" back={{ label: 'Today', to: 'Main' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Main') }} />
      </Screen>
    );
  }
  const lit = (k: string) => (habit ? isDone(data, habit.id, k) : dayState(data, k, modeDays) === 'lit');
  const next = () => {
    const more = pendingCelebrations().find((c) => c.id !== rec?.id);
    if (more) go('Celebrate', { cid: more.id });
    else go('Main');
  };

  return (
    <Screen scroll={false} gap={0} style={{ paddingHorizontal: 0 }}
      footer={<View style={{ paddingTop: 12, paddingHorizontal: 16, paddingBottom: 36 }}><Btn label="Stay locked in" onPress={next} style={{ minHeight: 54, borderRadius: 27 }} /></View>}>
      <View style={{ flex: 1, paddingTop: 96, paddingHorizontal: 24, alignItems: 'center' }}>
        <Flicker><Flame size={220} /></Flicker>
        <View accessibilityRole="header" accessible accessibilityLabel={habit ? `${habit.short}, ${plural(n, 'day')} streak` : `${plural(n, 'day')} streak`} style={{ marginTop: 20, alignItems: 'center' }}>
          <T size={112} lh={108} w={700} title em={-0.05} center>{String(n)}</T>
          <T size={26} lh={32} w={700} title em={-0.02} center>{habit ? `${habit.short}, day streak` : 'day streak'}</T>
        </View>
        <T color="sub" center style={{ marginTop: 10, marginBottom: 28 }}>{celebrateLine(n)}</T>
        <View style={{ alignSelf: 'stretch' }}><WeekFlames lit={lit} /></View>
      </View>
    </Screen>
  );
}
