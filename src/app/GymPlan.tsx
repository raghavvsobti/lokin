import { Pressable, View } from 'react-native';

import { DAY_LETTERS, DAY_NAMES, weekday } from '@/features/glow/dates';
import { GLOW_ICONS, Stats } from '@/features/glow/parts';
import { LIBRARY } from '@/features/gym/library';
import { dayTitle, exList, FOCUS, splitText, tileLabel, useGym, weekStats, weight, planDay } from '@/features/gym/store';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Group, Header, Hero, Icon, NavBtn, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/GymPlan.dc.html */

export default function GymPlan() {
  const { c } = useTheme();
  const g = useGym();
  const today = weekday();
  const plan = planDay(g.days, today);
  const st = weekStats(g.log, g.days);
  const rest = plan.type === 'Rest';
  const minutes = Math.round((plan.ex.length * 3 * 3) / 5) * 5;

  const upcoming: RowSpec[] = [];
  for (let i = 1; i < 7 && upcoming.length < 2; i++) {
    const idx = (today + i) % 7;
    const d = planDay(g.days, idx);
    if (d.type === 'Rest') continue;
    upcoming.push({ key: String(idx), title: `${DAY_NAMES[idx]}, ${d.type.toLowerCase()}`, sub: exList(d.ex), trail: String(d.ex.length), to: 'GymDay', onPress: () => go('GymDay', { day: String(idx) }) });
  }

  return (
    <Screen tab="health" gap={12}
      header={<Header title="Gym era" sub={splitText(g.split, g.days)} back={{ label: 'Glow', to: 'Health' }} right={<NavBtn label="Edit" to="GymPlanEdit" />} />}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {g.days.map((d, i) => {
          const on = i === today;
          const done = st.doneThisWeek(i) && i <= today;
          return (
            <Pressable key={i} onPress={() => go('GymPlanEdit')} accessibilityRole="button" accessibilityLabel={`${DAY_NAMES[i]}, ${d.type}${done ? ', done' : ''}`}
              style={{ flex: 1, minWidth: 0, borderRadius: 16, paddingVertical: 8, alignItems: 'center', backgroundColor: on ? c.ink : c.card }}>
              <T size={13} lh={18} color={on ? c.onink : c.ink} style={{ opacity: 0.7 }}>{DAY_LETTERS[i]}</T>
              <T size={13} lh={18} w={600} color={on ? c.onink : c.ink} center>{tileLabel(d.type)}</T>
              <View style={{ height: 18, marginTop: 2 }}>{done ? <Icon d={GLOW_ICONS.tick} size={18} color="tint" sw={2.4} /> : null}</View>
            </Pressable>
          );
        })}
      </View>
      <Hero bg={HERO.lime} pad={20}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={15} lh={20}>Today</T>
          {!rest ? <T size={15} lh={20}>About {minutes} min</T> : null}
        </View>
        <T size={32} lh={38} w={800} title em={-0.02} style={{ marginTop: 4, marginBottom: 2 }}>{dayTitle(plan.type)}</T>
        <T style={{ marginBottom: rest ? 0 : 16 }}>{rest ? FOCUS.Rest : `${plan.ex.length} exercises. ${FOCUS[plan.type]}`}</T>
        {!rest ? <Btn label="Start workout" onPress={() => go('GymDay', { day: String(today) })} /> : null}
      </Hero>
      <Card>
        <Stats items={[
          { value: `${st.thisWeek} of ${st.planned}`, label: 'this week' },
          { value: String(st.streak), label: 'day streak' },
          st.best ? { value: `+${weight(st.best.gain, g.units)}`, label: st.best.name.toLowerCase() } : { value: '0', label: 'new records' },
        ]} />
      </Card>
      {upcoming.length ? <Section title="Coming up" /> : null}
      {upcoming.length ? <Group rows={upcoming} /> : null}
      <Group rows={[{ lead: <Icon d={GLOW_ICONS.book} size={22} />, title: 'Exercise library', sub: 'Videos and form tips', trail: String(LIBRARY.length), to: 'ExercisePick' }]} />
    </Screen>
  );
}
