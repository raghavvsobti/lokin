import { useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { useState } from 'react';

import { tickHabit } from '@/features/habits/actions';
import { buildBrief, type BriefLine, type BriefPart } from '@/features/today/brief';
import { useHabits } from '@/features/habits/store';
import { makeBriefInput } from '@/features/today/briefInput';
import { useSquad } from '@/features/squad/store';
import { useTasks } from '@/features/tasks/store';
import { useToday } from '@/features/today/store';
import { formatDay } from '@/lib/format';
import { go } from '@/lib/routes';
import { dayKey, minOf, useNow } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Header, Hero, Screen, Seg, T } from '@/ui';

/** Artboard: design/screens/Brief.dc.html. Morning brief and night review, computed from the day's data. */

const SEGS = ['Morning', 'Night'] as const;
type Seg = (typeof SEGS)[number];

export default function Brief() {
  const { part } = useLocalSearchParams<{ part?: string }>();
  const at = useNow();
  const nowMin = minOf(at);
  const habits = useHabits();
  const tasks = useTasks();
  const today = useToday();
  const people = useSquad((s) => s.people);
  const input = makeBriefInput({ habits, tasks, today, people }, at);
  const [picked, setPicked] = useState<Seg | null>(null);
  const seg: Seg = picked ?? (part === 'night' ? 'Night' : part === 'morning' ? 'Morning' : nowMin < 15 * 60 ? 'Morning' : 'Night');
  const p: BriefPart = seg === 'Morning' ? 'morning' : 'night';
  const day = dayKey(at);
  const brief = buildBrief(p, input, nowMin);
  const logBrief = useToday((s) => s.logBrief);

  const open = (l: BriefLine) => {
    if (!l.to) return;
    // A habit line ticks that habit in place.
    if ((l.id === 'M2' || l.id === 'N2') && l.params?.id) { tickHabit(l.params.id, day, false); return; }
    go(l.to, l.params);
  };
  const finish = () => {
    if (brief.cta.to === 'Main') logBrief(p, day);
    go(brief.cta.to);
  };

  return (
    <Screen tab="today" header={<Header title={brief.title} sub={p === 'morning' ? formatDay(day, 'long') : brief.sub} back={{ label: 'Today', to: 'Main' }} />}>
      <Seg options={SEGS} value={seg} onChange={setPicked} />
      <Hero bg={HERO.lav} style={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 6 }}>
        {brief.lines.map((l) => {
          const text = <T size={22} lh={29} w={600} title em={-0.01} style={{ marginBottom: 14 }}>{l.text}</T>;
          return l.to ? (
            <Pressable key={l.id} onPress={() => open(l)} accessibilityRole="link" accessibilityLabel={l.text} style={{ minHeight: 44, justifyContent: 'center' }}>{text}</Pressable>
          ) : <T key={l.id} size={22} lh={29} w={600} title em={-0.01} style={{ marginBottom: 14 }}>{l.text}</T>;
        })}
      </Hero>
      <Btn label={brief.cta.label} onPress={finish} />
    </Screen>
  );
}
