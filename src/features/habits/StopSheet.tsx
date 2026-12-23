import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { plural } from '@/lib/format';
import type { Day } from '@/lib/time';
import { useTheme } from '@/theme';
import { Field, Icon, Sheet, T, toast } from '@/ui';

import { stepCount, useStops } from './stops';
import { rangeWithLength } from './timeline';
import type { Habit } from './types';

const MINT = '#8fe0b0';
const DARK_INK = '#17140f';

/**
 * One step: a round check, the words, a thin divider above. A done step fills the circle with mint and
 * pops it, and the whole row gets a solid mint tint. The words stay readable (a done step is a win, so
 * it is not crossed out), just quieter.
 */
function StepRow({ text, on, first, edit, onPress, onRemove }: { text: string; on: boolean; first: boolean; edit: boolean; onPress: () => void; onRemove: () => void }) {
  const { c, dark } = useTheme();
  const reduce = useReducedMotion();
  const pop = useSharedValue(1);
  const seen = useRef(on);
  useEffect(() => {
    if (seen.current === on) return;
    seen.current = on;
    if (on && !reduce) pop.value = withSequence(withTiming(1.25, { duration: 110 }), withSpring(1, { damping: 8 }));
  }, [on, reduce, pop]);
  const box = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: first ? 0 : 1, borderTopColor: c.line, backgroundColor: on ? (dark ? '#1d3a2a' : '#dff3e6') : 'transparent' }}>
      <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={text}
        style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14 }}>
        <Animated.View style={[{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? MINT : c.sub, backgroundColor: on ? MINT : 'transparent', alignItems: 'center', justifyContent: 'center' }, box]}>
          {on ? <Icon name="check" size={16} color={DARK_INK} sw={3} /> : null}
        </Animated.View>
        <View style={{ flex: 1 }}><T w={500} color={on ? 'sub' : 'ink'}>{text}</T></View>
      </Pressable>
      {edit ? (
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${text}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d='<path d="M6 6l12 12M18 6 6 18"/>' size={20} color={c.danger} />
        </Pressable>
      ) : null}
    </View>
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

  const open = steps.filter((s) => !ticked.has(s.id));
  const finished = steps.filter((s) => ticked.has(s.id));

  return (
    <Sheet open onClose={onClose} title={habit.name}>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><T color="sub">{rangeWithLength(habit)}</T></View>
          {steps.length ? (
            <View accessible accessibilityLabel={`${count.done} of ${plural(count.total, 'step')}`} style={{ minHeight: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: c.fill, justifyContent: 'center' }}>
              <T size={13} lh={18} w={700}>{`${count.done} of ${count.total}`}</T>
            </View>
          ) : null}
        </View>

        <Pressable onPress={() => onTick(id)} accessibilityRole="button" accessibilityLabel={done ? 'Done. Tap to undo' : 'Mark as done'}
          style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 16, backgroundColor: done ? MINT : c.ink }}>
          <Icon name="check" size={20} color={done ? DARK_INK : c.onink} sw={2.6} />
          <T w={700} lh={20} color={done ? DARK_INK : c.onink}>{done ? 'Done. Tap to undo' : 'Mark as done'}</T>
        </Pressable>

        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><T w={700}>Steps</T></View>
            {steps.length ? (
              <Pressable onPress={() => setEdit((v) => !v)} accessibilityRole="button" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
                <T size={15} lh={20} w={600} color="sub">{edit ? 'Done editing' : 'Edit steps'}</T>
              </Pressable>
            ) : null}
          </View>
          <View style={{ borderRadius: 18, backgroundColor: c.fill, overflow: 'hidden' }}>
            {[...open, ...finished].map((s, i) => (
              <StepRow key={s.id} text={s.text} on={ticked.has(s.id)} first={i === 0} edit={edit} onPress={() => toggle(s.id)} onRemove={() => data.removeStep(id, s.id)} />
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingLeft: 14, paddingRight: 4, borderTopWidth: steps.length ? 1 : 0, borderTopColor: c.line }}>
              <View style={{ flex: 1, justifyContent: 'center' }}>
                <Field value={draft} onChangeText={setDraft} placeholder={steps.length ? 'Add another step' : 'Add a step, like Warm up'} accessibilityLabel="New step" onSubmitEditing={add} returnKeyType="done" submitBehavior="submit" />
              </View>
              <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Add step" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={22} color={c.ink} />
              </Pressable>
            </View>
          </View>
          {steps.length === 0 ? <T size={14} lh={19} color="sub">Steps are optional. They reset every day.</T> : null}
        </View>

        <View style={{ gap: 6 }}>
          <T w={700}>Note</T>
          <View style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16, backgroundColor: c.fill }}>
            <Field value={data.notes[id] ?? ''} onChangeText={(v) => data.setNote(id, v)} placeholder="Add a note" accessibilityLabel="Note" multiline />
          </View>
        </View>

        <Pressable onPress={() => { onClose(); onDetails(id); }} accessibilityRole="link" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <T w={600} color="sub">Streak and settings</T>
        </Pressable>
      </View>
    </Sheet>
  );
}
