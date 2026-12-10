import '@/features/shell/selectors';
import '@/features/squad/selectors';
import '@/features/habits/selectors';
import { Pressable, View } from 'react-native';

import { tickHabit } from '@/features/habits/actions';
import { useHabits } from '@/features/habits/store';
import { dayState, isDone, scheduledOn } from '@/features/habits/streak';
import { fmtTime } from '@/features/today/dates';
import { useTonight } from '@/features/today/next';
import { useToday } from '@/features/today/store';
import { addWater, waterStep } from '@/features/water/actions';
import { litres, useWater, useWaterToday } from '@/features/water/store';
import { joinNames, possessive } from '@/lib/format';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, H2, Screen, T } from '@/ui';

/** Artboard: design/screens/Widget.dc.html. A preview of the home screen widget. The real widget comes later. */

export default function Widget() {
  const { c } = useTheme();
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const ml = useWaterToday();
  const water = useWater();
  const tonight = useTonight();
  const day = useDayKey();
  const doneStat = useStat('habits.doneToday');
  const plannedStat = useStat('habits.plannedToday');

  const planned = data.habits.filter((h) => scheduledOn(h, day, modeDays));
  const next = planned.find((h) => !isDone(data, h.id, day));
  const done = doneStat ?? planned.filter((h) => isDone(data, h.id, day)).length;
  const total = plannedStat ?? planned.length;
  const lit = dayState(data, day, modeDays) === 'lit';
  const step = waterStep(water);

  const names = tonight.map((t) => t.name);
  const tonightLine = names.length ? (names.length === 1 ? `${possessive(names[0])} birthday` : `${possessive(names[0])} birthday and ${names.length - 1} more`) : null;

  return (
    <Screen bg={c.sea} gap={16} style={{ paddingTop: 72, paddingHorizontal: 20 }}>
      <T size={22} lh={28} w={600} style={{ marginHorizontal: 4 }} accessibilityRole="header">Home screen widget</T>
      <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4, marginBottom: 8 }}>Preview. The real widget comes later.</T>
      <Card pad={20} style={{ borderRadius: 28 }}>
        <H2 title="Next" right={total > 0 ? `${done} of ${total}` : undefined} />
        <Pressable onPress={() => go('Main')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', marginTop: 8 }}>
          <T size={30} lh={36} w={700} title em={-0.02} accessibilityRole="header">{next ? next.name : total === 0 ? 'Nothing planned' : 'All done'}</T>
        </Pressable>
        <T color="sub" style={{ marginBottom: 16 }}>{next ? fmtTime(next.time) : total === 0 ? 'Add a habit in Today' : lit ? 'Day is lit.' : 'All done for now'}</T>
        {next ? <Btn label="Done" onPress={() => { if (!isDone(useHabits.getState(), next.id, day)) tickHabit(next.id, day, false); }} /> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <Card pad={18} style={{ flex: 1, borderRadius: 28 }}>
          <H2 title="Water" />
          <Pressable onPress={() => go('Water')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', marginVertical: 6 }}>
            <T size={30} lh={36} w={700} accessibilityRole="header">{litres(ml)}</T>
          </Pressable>
          <Btn kind="s" label={step.label} onPress={() => addWater(step.ml, 'app')} style={{ paddingHorizontal: 8 }} />
        </Card>
        <Card pad={18} style={{ flex: 1, borderRadius: 28 }}>
          <H2 title="Tonight" />
          <Pressable onPress={() => go('Midnight')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', marginTop: 6 }}>
            <T size={20} lh={25} w={600} accessibilityRole="header">{tonightLine ?? 'Nothing tonight'}</T>
          </Pressable>
          {tonightLine ? <T size={15} color="sub">12:00 am</T> : null}
        </Card>
      </View>
    </Screen>
  );
}
