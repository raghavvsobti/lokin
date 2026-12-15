import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { Day } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Field, Icon, Sheet, T, toast } from '@/ui';

import { stepCount, useStops } from './stops';
import { rangeWithLength } from './timeline';
import type { Habit } from './types';

/**
 * One step. Ticking it washes the row with mint from the left and pops the box. The words stay
 * easy to read: a done step is a win, so it is not crossed out.
 */
function StepRow({ text, on, onPress }: { text: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const fill = useSharedValue(on ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (reduce) { fill.value = on ? 1 : 0; return; }
    fill.value = withTiming(on ? 1 : 0, { duration: on ? 320 : 180 });
    if (on) pop.value = withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, { damping: 8 }));
  }, [on, reduce, fill, pop]);
  const wash = useAnimatedStyle(() => ({ width: `${fill.value * 100}%`, opacity: fill.value }));
  const box = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={text}
      style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1.5, borderColor: on ? '#17140f' : c.line, overflow: 'hidden', backgroundColor: on && reduce ? '#8fe0b0' : c.card }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#8fe0b0' }, wash]} />
      <Animated.View style={[{ width: 28, height: 28, borderRadius: 10, borderWidth: 2, borderColor: on ? '#17140f' : c.ink, backgroundColor: on ? '#17140f' : c.card, alignItems: 'center', justifyContent: 'center' }, box]}>
        {on ? <Icon name="check" size={17} color="#8fe0b0" sw={2.8} /> : null}
      </Animated.View>
      <View style={{ flex: 1 }}><T w={on ? 700 : 500} color={on ? '#17140f' : 'ink'}>{text}</T></View>
      {on ? <T size={13} lh={18} w={700} color="#17140f">Done</T> : null}
    </Pressable>
  );
}

/**
 * Everything about one stop, for today: tick it, work through its checklist, keep a note.
 * Ticking the last step ticks the stop.
 */
export function StopSheet({ habit, day, done, onClose, onTick, onDetails }: {
  habit: Habit | null; day: Day; done: boolean; onClose: () => void; onTick: (id: string) => void; onDetails: (id: string) => void;
}) {
  const { c } = useTheme();
  const data = useStops();
  const [draft, setDraft] = useState('');
  const [edit, setEdit] = useState(false);
  if (!habit) return null;
  const id = habit.id;
  const steps = data.steps[id] ?? [];
  const ticked = new Set(data.checks[day]?.[id] ?? []);
  const count = stepCount(data, id, day);

  const add = () => { if (draft.trim()) { data.addStep(id, draft); setDraft(''); } };
  const toggle = (stepId: string) => {
    const all = data.toggleStep(id, stepId, day);
    if (all && !done) { onTick(id); toast(`All steps done. ${habit.name} ticked.`); }
  };

  return (
    <Sheet open onClose={onClose} title={habit.name}>
      <View style={{ gap: 14 }}>
        <T color="sub">{rangeWithLength(habit)}</T>
        <Btn label={done ? 'Done. Tap to untick' : 'Tick this stop'} kind={done ? 's' : 'p'} onPress={() => onTick(id)} />

        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><T w={700}>{steps.length ? `Steps, ${count.done} of ${count.total}` : 'Steps'}</T></View>
            {steps.length ? (
              <Pressable onPress={() => setEdit((v) => !v)} accessibilityRole="button" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
                <T w={600} color="tint">{edit ? 'Done editing' : 'Edit steps'}</T>
              </Pressable>
            ) : null}
          </View>
          {steps.map((s) => {
            const on = ticked.has(s.id);
            return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <StepRow text={s.text} on={on} onPress={() => toggle(s.id)} />
                {edit ? (
                  <Pressable onPress={() => data.removeStep(id, s.id)} accessibilityRole="button" accessibilityLabel={`Remove ${s.text}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon d='<path d="M6 6l12 12M18 6 6 18"/>' size={20} color={c.danger} />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1, minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 16, backgroundColor: c.fill }}>
              <Field value={draft} onChangeText={setDraft} placeholder={steps.length ? 'Add another step' : 'Add a step, like Warm up'} accessibilityLabel="New step" onSubmitEditing={add} returnKeyType="done" submitBehavior="submit" />
            </View>
            <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Add step" style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="plus" size={22} color={c.onink} />
            </Pressable>
          </View>
          {steps.length === 0 ? <T size={14} lh={19} color="sub">Steps are optional. They reset every day.</T> : null}
        </View>

        <View style={{ gap: 6 }}>
          <T w={700}>Note</T>
          <View style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: c.fill }}>
            <Field value={data.notes[id] ?? ''} onChangeText={(v) => data.setNote(id, v)} placeholder="Anything to remember for this stop" accessibilityLabel="Note" multiline />
          </View>
        </View>

        <Btn kind="s" label="Streak and settings" onPress={() => { onClose(); onDetails(id); }} />
      </View>
    </Sheet>
  );
}
