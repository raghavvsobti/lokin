import { Pressable, View } from 'react-native';

import { GLOW_ICONS, Stats } from '@/features/glow/parts';
import { WeekBars } from '@/features/fx/Gauges';
import { Rise } from '@/features/glow/fx';
import { LIBRARY } from '@/features/gym/library';
import { dayTitle, DAY_LETTERS, DAY_NAMES, exList, gymBest, gymStreak, nameOf, plannedDays, splitText, tileWord, typicalMinutes, weekStats, weight } from '@/features/gym/logic';
import { FOCUS, planDay, useGym } from '@/features/gym/store';
import { useMode, useToday } from '@/features/today/store';
import { AccessibilityInfo } from 'react-native';
import { go } from '@/lib/routes';
import { addDays, dayKey, startOfWeek, useNow, weekday, type Day } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Group, Header, Hero, Icon, NavBtn, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/GymPlan.dc.html */

export default function GymPlan() {
  const { c } = useTheme();
  const at = useNow();
  const today: Day = dayKey(at);
  const wd = weekday(today);
  const g = useGym();
  const mode = useMode();
  const modeDays = useToday((s) => s.modeDays);
  const hasPlan = g.days.length > 0;
  const plan = planDay(g.days, wd);
  const rest = plan.type === 'Rest';
  const sick = mode === 'Sick';
  const monday = startOfWeek(today);
  const doneOn = (i: number) => g.sessions.some((s) => s.deletedAt === null && s.status === 'done' && s.date === addDays(monday, i));
  const wk = weekStats(g.sessions, g.days, today);
  const streak = gymStreak(g.sessions, g.days, today, (d) => modeDays[d] === 'Sick' || modeDays[d] === 'Travel');
  const best = gymBest(g.sessions);
  const minutes = typicalMinutes(g.sessions, plan.type);

  const upcoming: RowSpec[] = [];
  for (let i = 1; i < 7 && upcoming.length < 2; i++) {
    const idx = (wd + i) % 7;
    const d = planDay(g.days, idx);
    if (d.type === 'Rest') continue;
    upcoming.push({ key: String(idx), title: `${DAY_NAMES[idx]}, ${d.type.toLowerCase()}`, sub: exList(d.exercises), trail: String(d.exercises.length), onPress: () => go('GymDay', { day: String(idx) }) });
  }
  const library: RowSpec = { lead: <Icon d={GLOW_ICONS.book} size={22} />, title: 'Exercise library', sub: 'Videos and form tips', trail: String(LIBRARY.length), to: 'ExercisePick' };

  if (!hasPlan) {
    return (
      <Screen tab="health" gap={12} header={<Header title="Gym era" back={{ label: 'Glow', to: 'Health' }} right={<NavBtn label="Edit" to="GymPlanEdit" />} />}>
        <Hero bg={HERO.pop} pad={20}>
          <T size={32} lh={38} w={800} title em={-0.02}>No plan. No pressure.</T>
          <T style={{ marginTop: 2, marginBottom: 16 }}>Pick a split and we will build from there.</T>
          <Btn label="Pick a split" onPress={() => go('GymPlanEdit')} />
        </Hero>
        <Group rows={[library]} />
      </Screen>
    );
  }

  return (
    <Screen tab="health" gap={12}
      header={<Header title="Gym era" sub={splitText(g.days)} back={{ label: 'Glow', to: 'Health' }} right={<NavBtn label="Edit" to="GymPlanEdit" />} />}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {g.days.map((d, i) => {
          const on = i === wd;
          const done = doneOn(i);
          const isRest = d.type === 'Rest';
          return (
            <Pressable key={i} onPress={() => (isRest ? AccessibilityInfo.announceForAccessibility('Rest day') : go('GymDay', { day: String(i) }))} onLongPress={() => go('GymPlanEdit', { day: String(i) })}
              accessibilityRole="button" accessibilityLabel={`${DAY_NAMES[i]}, ${d.type}${done ? ', done' : ''}`}
              style={{ flex: 1, minWidth: 44, minHeight: 64, borderRadius: 16, paddingVertical: 8, alignItems: 'center', backgroundColor: on ? c.ink : c.card }}>
              <T size={13} lh={18} color={on ? c.onink : c.ink} style={{ opacity: 0.7 }}>{DAY_LETTERS[i]}</T>
              <T size={13} lh={18} w={600} color={on ? c.onink : c.ink} center>{tileWord(d.type)}</T>
              <View style={{ height: 18, marginTop: 2 }}>{done ? <Icon d={GLOW_ICONS.tick} size={18} color="tint" sw={2.4} /> : null}</View>
            </Pressable>
          );
        })}
      </View>
      <Rise i={1}>
      <Hero bg={HERO.pop} pad={20}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={15} lh={20}>Today</T>
          {!rest && !sick && minutes ? <T size={15} lh={20}>About {minutes} min</T> : null}
        </View>
        {sick ? (
          <>
            <T size={32} lh={38} w={800} title em={-0.02} style={{ marginTop: 4, marginBottom: 2 }}>Sick mode is on. Rest up.</T>
            {!rest ? <Btn label="Start anyway" onPress={() => go('GymDay', { day: String(wd) })} style={{ marginTop: 14 }} /> : null}
          </>
        ) : (
          <>
            <T size={32} lh={38} w={800} title em={-0.02} style={{ marginTop: 4, marginBottom: 2 }}>{dayTitle(plan.type)}</T>
            <T style={{ marginBottom: rest ? 0 : 16 }}>{rest ? FOCUS.Rest : `${plan.exercises.length} exercises. ${FOCUS[plan.type]}`}</T>
            {!rest ? <Btn label="Start workout" onPress={() => go('GymDay', { day: String(wd) })} /> : null}
          </>
        )}
      </Hero>
      </Rise>
      <Rise i={2}>
      <Card>
        {hasPlan ? (
          <View style={{ marginBottom: 16 }}>
            <WeekBars color={HERO.mint} days={g.days.map((d, i) => ({
              label: DAY_LETTERS[i], today: i === wd,
              state: doneOn(i) ? 'done' : d.type === 'Rest' ? 'rest' : i < wd ? 'missed' : 'planned',
            }))} />
          </View>
        ) : null}
        <Stats items={[
          { value: `${wk.done} of ${wk.planned || plannedDays(g.days)}`, label: 'this week' },
          { value: String(streak), label: 'day streak' },
          best ? { value: `+${weight(best.gainKg, g.units)}`, label: nameOf(best.exerciseId).toLowerCase() } : { value: '–', label: 'No records yet' },
        ]} />
      </Card>
      </Rise>
      {upcoming.length ? <Section title="Coming up" /> : null}
      {upcoming.length ? <Group rows={upcoming} /> : null}
      <Group rows={[library]} />
    </Screen>
  );
}
