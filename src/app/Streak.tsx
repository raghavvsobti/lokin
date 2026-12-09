import { Pressable, View } from 'react-native';

import { TARGET_LABEL, useHabits } from '@/features/habits/store';
import { dayState, habitStreak, isDone, mainCell, mainStreak, nextMilestone } from '@/features/habits/streak';
import type { Target } from '@/features/habits/types';
import { dayMonth, monthCells, today as todayKey } from '@/features/today/dates';
import { Lead, MonthCalendar, WeekFlames } from '@/features/today/parts';
import { useToday } from '@/features/today/store';
import { go } from '@/lib/routes';
import { FLAME } from '@/theme';
import { Card, Flame, Group, H2, Header, Hero, Icon, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/Streak.dc.html */

const FREEZE = '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>';
const NEXT_TARGET: Record<string, Target> = { '1': 3, '3': 'all', all: 1 };

export default function Streak() {
  const data = useHabits();
  const setTarget = useHabits((s) => s.setTarget);
  const modeDays = useToday((s) => s.modeDays);
  const now = todayKey();
  const { n, since } = mainStreak(data, modeDays, now);
  const next = nextMilestone(n);
  const lit = (k: string) => dayState(data, k, modeDays) === 'lit';
  const litInMonth = (y: number, m: number) => monthCells(y, m).filter((k) => k && k <= now && lit(k)).length;

  return (
    <Screen tab="today" gap={12} header={<Header title="On fire" back={{ label: 'Today', to: 'Main' }} />}>
      <Hero bg="#fff0a8" style={{ paddingVertical: 18, paddingHorizontal: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginBottom: 16 }}>
          <Flame size={104} lit={n > 0} />
          <View style={{ flexShrink: 1 }}>
            <T size={72} lh={72} w={700} title em={-0.04}>{String(n)}</T>
            <T color="sub">day streak</T>
            <T size={14} lh={19} color="#5f596e">{n ? `Since ${dayMonth(since)}` : 'Light today to start one'}</T>
          </View>
        </View>
        <WeekFlames lit={lit} />
      </Hero>

      <MonthCalendar sub={(y, m) => (litInMonth(y, m) ? 'Every lit day this month' : 'No lit days this month')} cell={(k) => mainCell(data, k, modeDays, now)} />

      <Card>
        <H2 title={`Next: ${next} days`} right={`${next - n} to go`} />
        <View style={{ marginTop: 10 }}><Track pct={(n / next) * 100} h={10} color={FLAME.outer} /></View>
      </Card>

      <Card padH={8} padV={12}>
        <View style={{ flexDirection: 'row' }}>
          {data.habits.map((h) => (
            <Pressable key={h.id} onPress={() => go('Habit', { id: h.id })} accessibilityRole="link" accessibilityLabel={`${h.name}, ${habitStreak(data, h, modeDays, now)} days`}
              style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 44 }}>
              <T size={13} lh={18} color="sub" center>{h.short}</T>
              <Flame size={30} lit={isDone(data, h.id, now)} />
              <T w={700}>{String(habitStreak(data, h, modeDays, now))}</T>
            </Pressable>
          ))}
        </View>
      </Card>

      <Group rows={[
        { lead: <Icon d={FREEZE} size={24} color="water" sw={2} />, title: 'Streak freezes', sub: 'Saves one missed day', trail: `${data.freezes} of 2` },
        { lead: <Lead name="flag" />, title: 'Keep it lit with', trail: TARGET_LABEL[String(data.target)], onPress: () => setTarget(NEXT_TARGET[String(data.target)]) },
      ]} />
    </Screen>
  );
}
