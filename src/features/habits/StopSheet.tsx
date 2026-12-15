import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Day } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Field, Icon, Sheet, T, toast } from '@/ui';

import { stepCount, useStops } from './stops';
import { rangeWithLength } from './timeline';
import type { Habit } from './types';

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
                <Pressable onPress={() => toggle(s.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={s.text}
                  style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 9, borderWidth: 2, borderColor: c.ink, backgroundColor: on ? '#8fe0b0' : c.card, alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <Icon name="check" size={16} color="#17140f" sw={2.6} /> : null}
                  </View>
                  <View style={{ flex: 1 }}><T color={on ? 'sub' : 'ink'} style={on ? { textDecorationLine: 'line-through' } : undefined}>{s.text}</T></View>
                </Pressable>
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
