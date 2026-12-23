import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { needIn, NEEDS, withNeed, type Need } from '@/features/habits/dayPlan';
import { suggestPlan } from '@/features/habits/sense';
import { useHabits } from '@/features/habits/store';
import { MODES, type Mode } from '@/features/habits/types';
import { MODE_CHIP, useMode } from '@/features/today/store';
import { formatTime, plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Card, Chips, EmptyState, Group, Header, Note, Screen, T, toast } from '@/ui';

const SAY: Record<Mode, string> = {
  Normal: 'Optional habits are free to skip on any normal day.',
  Travel: 'On the road. Keep the few that travel well.',
  Sick: 'Rest first. Keep medicine and water.',
  Fasting: 'Betterish sets this from the fasts in your Calendar.',
  Holiday: 'Betterish sets this from public holidays and your days off.',
};

/** What each kind of day asks of each habit: a must, optional or off. */
export default function DayPlans() {
  const { c } = useTheme();
  const { kind: param } = useLocalSearchParams<{ kind?: string }>();
  const now = useMode();
  const [kind, setKind] = useState<Mode>(MODES.find((m) => m === param) ?? now);
  const habits = useHabits((s) => s.habits);
  const update = useHabits((s) => s.update);
  const list = [...habits].sort((a, b) => a.time - b.time || a.order - b.order);
  const needs = kind === 'Normal' ? NEEDS.filter((n) => n !== 'Off') : NEEDS;
  const count = (n: Need) => list.filter((h) => needIn(h, kind) === n).length;

  const suggest = () => {
    const before = list.map((h) => ({ id: h.id, pauseIn: h.pauseIn, easyIn: h.easyIn ?? [] }));
    for (const h of list) {
      const s = suggestPlan(h.name, h.about);
      update(h.id, { pauseIn: s.off, easyIn: [...s.easy, ...((h.easyIn ?? []).includes('Normal') ? ['Normal' as const] : [])] });
    }
    haptic.success();
    toast('Every kind of day is set.', { action: { label: 'Undo', onPress: () => before.forEach(({ id, ...p }) => update(id, p)) } });
  };

  return (
    <Screen tab="today" fab={false} gap={12} header={<Header title="Day plans" sub="What counts on which day." back={{ label: 'Modes', to: 'Modes' }} />}>
      <Chips single options={MODES} values={[kind]} onToggle={(m) => { haptic.select(); setKind(m); }} />
      <View style={{ marginHorizontal: 4, gap: 2 }}>
        <T size={17} lh={24} w={600}>{`${MODE_CHIP[kind]}: ${count('Must')} must, ${count('Optional')} optional${kind === 'Normal' ? '' : `, ${count('Off')} off`}`}</T>
        <T size={15} lh={21} color="sub">{SAY[kind]}</T>
      </View>
      {list.length ? (
        <Card padH={16} padV={4}>
          {list.map((h, i) => {
            const need = needIn(h, kind);
            return (
              <View key={h.id} style={{ paddingVertical: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'baseline' }}>
                  <T w={600} style={{ flex: 1 }}>{h.name}</T>
                  <T size={14} color="sub">{formatTime(h.time)}</T>
                </View>
                <View accessibilityRole="radiogroup" accessibilityLabel={`${h.name} on a ${MODE_CHIP[kind].toLowerCase()}`} style={{ flexDirection: 'row', gap: 6 }}>
                  {needs.map((n) => {
                    const on = n === need;
                    return (
                      <Pressable key={n} onPress={() => { if (!on) { haptic.tap(); update(h.id, withNeed(h, kind, n)); } }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${h.name}: ${n}`}
                        style={{ flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : c.fill }}>
                        <T size={15} w={600} color={on ? c.onink : c.ink}>{n === 'Must' ? 'Must do' : n}</T>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </Card>
      ) : <Card><EmptyState icon="cal" title="No habits yet." body="Add one, then say which days it counts." action={{ label: 'Add a habit', to: 'HabitAdd' }} /></Card>}
      <Note>Optional ones stay on your road. Leave one open and no streak breaks. Off ones leave the road that day.</Note>
      {list.length ? <Group rows={[
        { title: 'Suggest for me', sub: `Sets ${plural(list.length, 'habit')} for sick, travel, fasting and holidays`, onPress: suggest, chevron: true },
        { title: 'What day is today?', sub: 'Change it if Betterish got it wrong', trail: MODE_CHIP[now], onPress: () => go('Modes'), chevron: true },
      ]} /> : null}
    </Screen>
  );
}
