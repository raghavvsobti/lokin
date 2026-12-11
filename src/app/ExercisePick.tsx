import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { GLOW_ICONS } from '@/features/glow/parts';
import { LIBRARY, MUSCLES, type Muscle } from '@/features/gym/library';
import { dayTitle, nameOf } from '@/features/gym/logic';
import { useGymDraft } from '@/features/gym/draft';
import { DAY_TYPES, planDay, useGym, type DayType } from '@/features/gym/store';
import { haptic } from '@/lib/haptics';
import { back, go } from '@/lib/routes';
import { F, useTheme } from '@/theme';
import { Btn, Header, Icon, NavBtn, Note, Pills, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/ExercisePick.dc.html. Params: `day` (0..6) picks, `day` and `swap` swaps, neither browses. */

const plain = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[-\s]+/g, ' ').trim();

export default function ExercisePick() {
  const { c } = useTheme();
  const p = useLocalSearchParams<{ day?: string; swap?: string; draft?: string }>();
  const g = useGym();
  // From GymPlanEdit (draft=1) picks go to the editor's draft and wait for its Save.
  const draft = useGymDraft((s) => s.draft);
  const useDraft = p.draft === '1' && draft !== null;
  const days = useDraft ? draft.days : g.days;
  const toggle = (d: number, id: string) => (useDraft ? useGymDraft.getState().toggleEx(d, id) : useGym.getState().toggleEx(d, id));
  const makeType = (d: number, t: DayType) => (useDraft ? useGymDraft.getState().setDayType(d, t) : useGym.getState().setDayType(d, t));
  const [muscle, setMuscle] = useState<Muscle>('Back');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [restAsk, setRestAsk] = useState(false);
  useEffect(() => { const t = setTimeout(() => setQuery(plain(q)), 150); return () => clearTimeout(t); }, [q]);

  const day = p.day != null && /^[0-6]$/.test(p.day) ? +p.day : null;
  const plan = day !== null ? planDay(days, day) : null;
  const swap = day !== null && p.swap && plan?.exercises.includes(p.swap) ? p.swap : null;
  const mode: 'browse' | 'pick' | 'swap' = day === null ? 'browse' : swap ? 'swap' : 'pick';

  useEffect(() => { if (mode === 'pick' && plan?.type === 'Rest') setRestAsk(true); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = query ? LIBRARY.filter((e) => plain(`${e.name} ${e.gear} ${e.muscle}`).includes(query)) : LIBRARY.filter((e) => e.muscle === muscle);

  const press = (id: string) => {
    if (day === null) return go('Exercise', { id });
    haptic.tap();
    if (swap) {
      if (id === swap || plan!.exercises.includes(id)) return;
      g.swapEx(day, swap, id);
      toast(`Swapped to ${nameOf(id)}`, { action: { label: 'Undo', onPress: () => useGym.getState().swapEx(day, id, swap) } });
      return back('GymDay');
    }
    const had = plan!.exercises.includes(id);
    toggle(day, id);
    toast(had ? `Removed ${nameOf(id)} from ${dayTitle(plan!.type)}` : `Added ${nameOf(id)} to ${dayTitle(plan!.type)}`, { action: { label: 'Undo', onPress: () => toggle(day, id) } });
  };

  const sub = mode === 'browse' ? `Browse. ${LIBRARY.length} exercises` : mode === 'swap' ? `Swapping ${nameOf(swap!)} on ${dayTitle(plan!.type)}` : `Picking for: ${dayTitle(plan!.type)}. ${plan!.exercises.length} added`;

  return (
    <Screen gap={12}
      header={<Header title="Exercise library" sub={sub} back={{ label: 'Back' }} right={<NavBtn label="Done" onPress={() => back('GymPlanEdit')} />} />}>
      <View style={{ backgroundColor: c.card, borderRadius: 26, minHeight: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon d={GLOW_ICONS.search} size={22} />
        <TextInput value={q} onChangeText={setQ} placeholder={`Search ${LIBRARY.length} exercises`} placeholderTextColor={c.sub} accessibilityLabel={`Search ${LIBRARY.length} exercises`}
          returnKeyType="search" style={{ flex: 1, minWidth: 0, height: 46, fontFamily: F.regular, fontSize: 17, color: c.ink, textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 0 }} />
      </View>
      {!query ? <Pills options={MUSCLES} value={muscle} onChange={setMuscle} /> : null}
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 2 }}>
        {rows.map((e, i) => {
          const inPlan = plan?.exercises.includes(e.id) ?? false;
          const label = mode === 'swap' ? (e.id === swap ? 'Current' : inPlan ? 'In plan' : 'Swap in') : inPlan ? 'Added' : 'Add';
          const dark = mode === 'swap' ? e.id === swap : inPlan;
          const off = mode === 'swap' && (e.id === swap || inPlan);
          return (
            <View key={e.id} style={{ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <Pressable onPress={() => go('Exercise', day !== null ? { id: e.id, day: String(day) } : { id: e.id })} accessibilityRole="button" accessibilityLabel={`Open ${e.name}`}
                style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#17161d', alignItems: 'center', justifyContent: 'center' }}>
                <Icon d='<path d="M7 4l13 8-13 8z" fill="#ffffff" stroke="none"/>' size={18} color="#ffffff" />
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T lh={22} w={600}>{e.name}</T>
                <T size={14} lh={19} color="sub">{query ? `${e.gear}. ${e.muscle}` : e.gear}</T>
              </View>
              {mode !== 'browse' ? (
                <Pressable onPress={() => press(e.id)} disabled={off} accessibilityRole="button" accessibilityState={{ selected: dark, disabled: off }} accessibilityLabel={mode === 'pick' && !inPlan ? `Add ${e.name} to ${dayTitle(plan!.type)}` : `${label}, ${e.name}`}
                  style={({ pressed }) => ({ minHeight: 44, paddingVertical: 4, paddingHorizontal: 14, borderRadius: 22, backgroundColor: dark ? c.ink : c.fill, justifyContent: 'center', opacity: pressed || (off && e.id !== swap) ? 0.6 : 1 })}>
                  <T size={15} w={600} color={dark ? c.onink : c.ink}>{label}</T>
                </Pressable>
              ) : null}
            </View>
          );
        })}
        {!rows.length ? <View style={{ minHeight: 64, justifyContent: 'center' }}><T color="sub">No exercise called “{q.trim()}”.</T></View> : null}
      </View>
      <Note>Tap the play tile to open an exercise.</Note>

      <Sheet open={restAsk && day !== null} onClose={() => { setRestAsk(false); back('GymPlanEdit'); }} title="This is a rest day. Make it a training day?">
        <View style={{ gap: 8 }}>
          {DAY_TYPES.filter((t) => t !== 'Rest').map((t: DayType) => (
            <Btn key={t} label={`Make it ${t}`} kind="s" onPress={() => { makeType(day!, t); setRestAsk(false); }} />
          ))}
          <Btn label="Leave it" kind="s" onPress={() => { setRestAsk(false); back('GymPlanEdit'); }} />
        </View>
      </Sheet>
    </Screen>
  );
}
