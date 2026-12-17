import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { TARGET_LABEL, useHabits } from '@/features/habits/store';
import { dayState, habitStreak, isDone, mainBest, mainCell, mainStreak, FREEZE_EVERY, MAX_FREEZES, nextMilestone, replay, todayLine } from '@/features/habits/streak';
import type { Target } from '@/features/habits/types';
import { ChunkyArc } from '@/features/glow/ChunkyArc';
import { FlameGlow } from '@/features/glow/FlameGlow';
import { Mascot, useMood } from '@/features/flame';
import { Lead, MonthCalendar, WeekFlames } from '@/features/today/parts';
import { useToday } from '@/features/today/store';
import { formatDay, plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { monthRange, useDayKey } from '@/lib/time';
import { FLAME, useTheme } from '@/theme';
import { Card, Checks, EmptyState, Flame, Group, H2, Header, Hero, Icon, Screen, Sheet, T } from '@/ui';

/** Artboard: design/screens/Streak.dc.html */

const FREEZE = '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>';
const TARGETS: readonly Target[] = [1, 3, 'all'];

export default function Streak() {
  const { c, pro } = useTheme();
  const data = useHabits();
  const setTarget = useHabits((s) => s.setTarget);
  const modeDays = useToday((s) => s.modeDays);
  const now = useDayKey();
  const mood = useMood();
  const [picking, setPicking] = useState(false);
  const { n, since } = mainStreak(data, modeDays, now);
  const best = mainBest(data, modeDays, now);
  const next = nextMilestone(n);
  const rep = replay(data.snapshots, data.boughtFreezes);
  const lit = (k: string) => dayState(data, k, modeDays) === 'lit';
  const litInMonth = (y: number, m: number) => {
    const r = monthRange(`${y}-${String(m + 1).padStart(2, '0')}-01`);
    let c = 0;
    for (let k = r.from; k <= r.to && k <= now; k = `${k.slice(0, 8)}${String(Number(k.slice(8)) + 1).padStart(2, '0')}`) if (lit(k)) c++;
    return c;
  };

  if (data.habits.length === 0) {
    return (
      <Screen tab="today" gap={12} header={<Header title="On fire" back={{ label: 'Today', to: 'Main' }} />}>
        <Card><EmptyState icon="today" title="Add a habit to start a streak." action={{ label: 'Add a habit', to: 'HabitAdd' }} /></Card>
      </Screen>
    );
  }

  return (
    <Screen tab="today" gap={12} header={<Header title="On fire" back={{ label: 'Today', to: 'Main' }} />}>
      <Hero bg="#fff0a8" style={{ paddingVertical: 18, paddingHorizontal: 14 }}>
        <View accessible accessibilityLabel={n ? `${n} day streak, since ${formatDay(since, 'short')}` : 'No streak yet'} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginBottom: 10 }}>
          {pro ? <Flame size={72} lit={n > 0} /> : <Mascot mood={mood} size={104} />}
          <View style={{ flexShrink: 1 }}>
            <T size={72} lh={72} w={700} title em={-0.04}>{String(n)}</T>
            <T color="sub">day streak</T>
            <T size={14} lh={19} color="#5f596e">{n ? `Since ${formatDay(since, 'short')}` : 'Tick one habit and the fire starts'}</T>
            {best > n ? <T size={14} lh={19} color="#5f596e">{`Best ${best}`}</T> : null}
          </View>
        </View>
        <T size={15} lh={20} w={600} center style={{ marginBottom: 14 }}>{todayLine(data, modeDays, now)}</T>
        <WeekFlames lit={lit} />
      </Hero>

      <MonthCalendar
        sub={(y, m) => { const k = litInMonth(y, m); return k ? `${plural(k, 'lit day')} this month` : 'No lit days this month'; }}
        cell={(k) => mainCell(data, k, modeDays, now)}
      />

      <Card>
        <H2 title={`Next: ${next} days`} right={`${next - n} to go`} />
        <View style={{ marginTop: 12, alignItems: 'center' }}>
          <ChunkyArc size={96} stroke={14} pct={Math.min(1, n / next)} color={pro ? c.pop : FLAME.outer} label={`${n} of ${next} days`}>
            <T size={20} lh={24} w={700} title>{String(n)}</T>
          </ChunkyArc>
        </View>
      </Card>

      <Card padH={8} padV={12}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
          {data.habits.map((h) => {
            const k = habitStreak(data, h, modeDays, now);
            return (
              <Pressable key={h.id} onPress={() => go('Habit', { id: h.id })} accessibilityRole="link" accessibilityLabel={`${h.name}, ${plural(k, 'day')}${h.counts ? '' : ', not counted'}`}
                style={{ flexBasis: '20%', flexGrow: 1, minWidth: 64, alignItems: 'center', gap: 3, minHeight: 44 }}>
                <T size={13} lh={18} color="sub" center>{h.short}</T>
                <FlameGlow size={30} lit={isDone(data, h.id, now)} />
                <T w={700}>{String(k)}</T>
                {h.counts ? null : <T size={11} lh={14} color="sub" center>Not counted</T>}
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Group rows={[
        { lead: <Icon d={FREEZE} size={24} color="water" sw={2} />, title: 'Streak freezes', sub: `Saves one missed day. You earn one every ${FREEZE_EVERY} lit days.`, trail: rep.bought ? `${rep.earned} of ${MAX_FREEZES}, ${rep.bought} bought` : `${rep.earned} of ${MAX_FREEZES}` },
        { lead: <Lead name="flag" />, title: 'Keep it lit with', sub: TARGET_LABEL[String(data.target)], onPress: () => setPicking(true) },
      ]} />

      <Sheet open={picking} onClose={() => setPicking(false)} title="Keep it lit with">
        <Checks rows={TARGETS.map((t) => ({ title: TARGET_LABEL[String(t)], on: t === data.target, onChange: () => { setTarget(t); setPicking(false); } }))} />
      </Sheet>
    </Screen>
  );
}
