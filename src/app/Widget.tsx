import { View } from 'react-native';

import { tickHabit } from '@/features/habits/actions';
import { useHabits } from '@/features/habits/store';
import { isDone, scheduledOn } from '@/features/habits/streak';
import { fmtTime, today as todayKey } from '@/features/today/dates';
import { useTonight } from '@/features/today/next';
import { useToday } from '@/features/today/store';
import { litres, useWater, useWaterToday } from '@/features/water/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Card, H2, Screen, T } from '@/ui';

/** Artboard: design/screens/Widget.dc.html. Preview of the home screen widgets: tick habits and water without opening the app. */

export default function Widget() {
  const { c } = useTheme();
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const ml = useWaterToday();
  const water = useWater();
  const tonight = useTonight();
  const now = todayKey();

  const planned = data.habits.filter((h) => scheduledOn(h, now, modeDays));
  const done = planned.filter((h) => isDone(data, h.id, now)).length;
  const next = planned.find((h) => !isDone(data, h.id, now));
  const step = water.mode === 'Bottle' ? Math.round(water.bottle / 4) : water.glass;
  const stepLabel = water.mode === 'Bottle' ? '¼ bottle' : '1 glass';

  return (
    <Screen bg={c.sea} gap={16} style={{ paddingTop: 72, paddingHorizontal: 20 }}>
      <T size={22} lh={28} w={600} style={{ marginHorizontal: 4, marginBottom: 8 }} accessibilityRole="header">Home screen widgets</T>
      <Card pad={20} style={{ borderRadius: 28 }}>
        <H2 title="Next" right={`${done} of ${planned.length}`} />
        <T size={30} lh={36} w={700} title em={-0.02} style={{ marginTop: 14, marginBottom: 2 }} onPress={() => go('Main')}>{next ? next.name : 'All done'}</T>
        <T color="sub" style={{ marginBottom: 16 }}>{next ? fmtTime(next.time) : 'Day is lit. You ate.'}</T>
        <Btn label="Done" disabled={!next} onPress={() => next && tickHabit(next.id, now, false)} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <Card pad={18} style={{ flex: 1, borderRadius: 28 }}>
          <H2 title="Water" />
          <T size={30} lh={36} w={700} style={{ marginTop: 10, marginBottom: 12 }} onPress={() => go('Water')}>{litres(ml)}</T>
          <Btn kind="s" label={stepLabel} onPress={() => water.add(step)} style={{ paddingHorizontal: 8 }} />
        </Card>
        <Card pad={18} style={{ flex: 1, borderRadius: 28 }}>
          <H2 title="Tonight" />
          {tonight.length ? (
            <>
              <T size={20} lh={25} w={600} style={{ marginTop: 10, marginBottom: 2 }} onPress={() => go('Midnight')}>{`${tonight[0].name}’s birthday`}</T>
              <T size={15} color="sub">12:00 am</T>
            </>
          ) : (
            <T size={20} lh={25} w={600} style={{ marginTop: 10 }}>Nothing tonight</T>
          )}
        </Card>
      </View>
    </Screen>
  );
}
