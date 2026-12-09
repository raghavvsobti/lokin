import { useState } from 'react';

import { useHabits } from '@/features/habits/store';
import { dayState, isDone, mainStreak, scheduledOn } from '@/features/habits/streak';
import { dueDate, isDoneNow, useTasks } from '@/features/tasks/store';
import { addDays, fmtClock, fmtTime, longDate, today as todayKey } from '@/features/today/dates';
import { useNextEvent, useTonight } from '@/features/today/next';
import { useToday } from '@/features/today/store';
import { useWater, useWaterToday } from '@/features/water/store';
import { go } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Header, Hero, Screen, Seg, T } from '@/ui';

/** Artboard: design/screens/Brief.dc.html. Morning brief and night review. */

const SEGS = ['Morning', 'Night'] as const;
type Part = (typeof SEGS)[number];

const joinAnd = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export default function Brief() {
  const [seg, setSeg] = useState<Part>(() => (new Date().getHours() < 15 ? 'Morning' : 'Night'));
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const water = useWaterToday();
  const goal = useWater((s) => s.goal);
  const reminders = useTasks((s) => s.reminders);
  const event = useNextEvent();
  const tonight = useTonight();
  const now = todayKey();
  const m = seg === 'Morning';

  const planned = data.habits.filter((h) => scheduledOn(h, now, modeDays));
  const open = planned.filter((h) => !isDone(data, h.id, now));
  const done = planned.length - open.length;

  const lines: string[] = [];
  if (m) {
    const later = planned.filter((h) => h.time >= 390).slice(0, 2);
    if (later.length === 2) lines.push(`${later[0].name} at ${fmtClock(later[0].time)}, then ${later[1].name.toLowerCase()}.`);
    else if (later.length === 1) lines.push(`${later[0].name} at ${fmtClock(later[0].time)}.`);
    if (event && event.date === now) lines.push(`${event.title} at ${event.time == null ? 'some point today' : fmtTime(event.time)}.`);
    const people = reminders.filter((r) => r.trigger === 'Person' && !isDoneNow(r, now) && dueDate(r, now) <= now);
    for (const r of people.slice(0, 1)) lines.push(`${r.person} thinks you ghosted them.`);
    for (const p of tonight.slice(0, 1)) lines.push(`${p.name} turns a year older at midnight.`);
    if (!lines.length) lines.push('Clear day. Make it count.');
  } else {
    const { n } = mainStreak(data, modeDays, now);
    lines.push(dayState(data, now, modeDays) === 'lit' ? `Streak is lit. ${n} days strong.` : 'Streak is not lit yet. One more tick.');
    if (open.length) lines.push(`${joinAnd(open.map((h, i) => (i ? h.name.toLowerCase() : h.name)))} ${open.length === 1 ? 'is' : 'are'} still open.`);
    const left = Math.max(0, goal - water);
    lines.push(left ? `${parseFloat((left / 1000).toFixed(2))} litres of water to go.` : 'Water goal done.');
    const first = data.habits.filter((h) => scheduledOn(h, addDays(now, 1), modeDays)).sort((a, b) => a.time - b.time)[0];
    if (first) lines.push(`Tomorrow starts at ${fmtTime(first.time)}.`);
  }

  return (
    <Screen tab="today" header={<Header title={m ? 'Morning, icon' : 'Night, legend'} sub={m ? longDate(now) : `${done} of ${planned.length} done`} back={{ label: 'Today', to: 'Main' }} />}>
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      <Hero bg={HERO.lav} style={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 6 }}>
        {lines.map((l) => <T key={l} size={22} lh={29} w={600} title em={-0.01} style={{ marginBottom: 14 }}>{l}</T>)}
      </Hero>
      <Btn label={m ? 'Let’s go' : 'Log off'} onPress={() => go('Main')} />
    </Screen>
  );
}
