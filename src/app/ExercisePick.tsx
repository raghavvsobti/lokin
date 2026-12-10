import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { weekday } from '@/features/glow/dates';
import { GLOW_ICONS, tapHaptic } from '@/features/glow/parts';
import { LIBRARY, MUSCLES, type Muscle } from '@/features/gym/library';
import { dayTitle, useGym, planDay } from '@/features/gym/store';
import { back, go } from '@/lib/routes';
import { F, useTheme } from '@/theme';
import { Header, Icon, NavBtn, Note, Pills, Screen, T } from '@/ui';

/** Artboard: design/screens/ExercisePick.dc.html. Params: `day` (0..6), `swap` (exercise to replace). */

export default function ExercisePick() {
  const { c } = useTheme();
  const p = useLocalSearchParams<{ day?: string; swap?: string }>();
  const g = useGym();
  const [muscle, setMuscle] = useState<Muscle>('Back');
  const [q, setQ] = useState('');

  let day = p.day != null && !Number.isNaN(+p.day) ? Math.max(0, Math.min(6, +p.day)) : weekday();
  if (p.day == null) for (let i = 0; i < 7 && planDay(g.days, day).type === 'Rest'; i++) day = (day + 1) % 7;
  const plan = planDay(g.days, day);
  const swap = p.swap && plan.ex.includes(p.swap) ? p.swap : null;

  const query = q.trim().toLowerCase();
  const rows = query ? LIBRARY.filter((e) => e.name.toLowerCase().includes(query) || e.gear.toLowerCase().includes(query)) : LIBRARY.filter((e) => e.muscle === muscle);

  const press = (name: string) => {
    tapHaptic();
    if (swap) {
      if (name !== swap) g.swapEx(day, swap, name);
      back('GymDay');
      return;
    }
    g.toggleEx(day, name);
  };

  return (
    <Screen gap={12}
      header={<Header title="Exercise library" sub={`${swap ? `Swapping ${swap} on` : 'Picking for:'} ${dayTitle(plan.type)}. ${plan.ex.length} added`} back={{ label: 'Back', to: 'GymPlanEdit' }} right={<NavBtn label="Done" onPress={() => back('GymPlanEdit')} />} />}>
      <View style={{ backgroundColor: c.card, borderRadius: 26, minHeight: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon d={GLOW_ICONS.search} size={22} />
        <TextInput value={q} onChangeText={setQ} placeholder={`Search ${LIBRARY.length} exercises`} placeholderTextColor={c.sub} accessibilityLabel={`Search ${LIBRARY.length} exercises`}
          returnKeyType="search" style={{ flex: 1, minWidth: 0, height: 46, fontFamily: F.regular, fontSize: 17, color: c.ink }} />
      </View>
      {!query ? <Pills options={MUSCLES} value={muscle} onChange={setMuscle} /> : null}
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 2 }}>
        {rows.map((e, i) => {
          const on = plan.ex.includes(e.name);
          const label = swap ? (e.name === swap ? 'Current' : 'Swap in') : on ? 'Added' : 'Add';
          const dark = swap ? e.name === swap : on;
          return (
            <View key={e.name} style={{ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <Pressable onPress={() => go('Exercise', { name: e.name, day: String(day) })} accessibilityRole="button" accessibilityLabel={`Watch demo, ${e.name}`}
                style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#17161d', alignItems: 'center', justifyContent: 'center' }}>
                <Icon d='<path d="M7 4l13 8-13 8z" fill="#ffffff" stroke="none"/>' size={18} color="#ffffff" />
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T lh={22} w={600}>{e.name}</T>
                <T size={14} lh={19} color="sub">{query ? `${e.gear}. ${e.muscle}` : e.gear}</T>
              </View>
              <Pressable onPress={() => press(e.name)} accessibilityRole="button" accessibilityState={{ selected: dark }} accessibilityLabel={`${label}, ${e.name}`}
                style={({ pressed }) => ({ minHeight: 44, paddingVertical: 4, paddingHorizontal: 14, borderRadius: 22, backgroundColor: dark ? c.ink : c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                <T size={15} w={600} color={dark ? c.onink : c.ink}>{label}</T>
              </Pressable>
            </View>
          );
        })}
        {!rows.length ? <View style={{ minHeight: 64, justifyContent: 'center' }}><T color="sub">No exercise called “{q.trim()}”.</T></View> : null}
      </View>
      <Note>Each exercise has a looping demo and form tips. Tap the play tile to preview.</Note>
    </Screen>
  );
}
