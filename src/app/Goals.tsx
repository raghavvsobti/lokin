import '@/features/goals/selectors';

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { formatDay } from '@/lib/format';
import { live } from '@/lib/record';
import { useStat } from '@/lib/stats';
import { go } from '@/lib/routes';
import { dayKey, now, useDayKey } from '@/lib/time';
import { arcCaption } from '@/features/goals/copy';
import { GoalRow } from '@/features/goals/GoalRow';
import { useSyncGoals } from '@/features/goals/hooks';
import { isOverdue, goalDone, onPace, percent, sectionOf } from '@/features/goals/progress';
import { AREAS, useGoals, type Goal } from '@/features/goals/store';
import { useReading } from '@/features/reading/store';
import { useTheme } from '@/theme';
import { Btn, Card, Fragment, Header, Hero, IconBtn, Note, Screen, Section, Sheet, T, toast } from '@/ui';
import { HERO } from '@/theme';
import { Field } from '@/ui';

/** Artboard: design/screens/Goals.dc.html */

const ORDER = [...AREAS, 'Done'] as const;

export default function Goals() {
  const { c } = useTheme();
  const today = useDayKey();
  const goals = useGoals((s) => s.goals);
  const logs = useGoals((s) => s.logs);
  const habits = useStat('goals.habitSnap') ?? undefined;
  const reading = useReading((s) => s);
  const { log, undoLog, setCompleted } = useGoals.getState();
  const [custom, setCustom] = useState<Goal | null>(null);
  const [amount, setAmount] = useState('1');
  useSyncGoals(reading);

  const rows = live(goals).map((g) => {
    const d = goalDone(g, logs, habits as never, reading, today);
    return { g, ...d, section: sectionOf(g, d.done, today, (at) => dayKey(at)) };
  });

  const add = (g: Goal, delta: number) => {
    const row = log(g.id, delta);
    if (!row) return;
    haptic.tap();
    const done = goalDone(g, [...logs, row], habits as never, reading, today).done;
    if (done >= g.target) { haptic.success(); setCompleted(g.id, now()); }
    toast(`+${delta} on ${g.name}.`, { action: { label: 'Undo', onPress: () => { undoLog(row.id); if (done >= g.target) setCompleted(g.id, null); } } });
  };

  const sorted = (list: typeof rows) =>
    [...list].sort((a, b) => Number(isOverdue(b.g, b.done, b.g.target, today)) - Number(isOverdue(a.g, a.done, a.g.target, today)) || (a.g.dueDay ?? '9999').localeCompare(b.g.dueDay ?? '9999') || a.g.createdAt - b.g.createdAt);

  return (
    <Screen tab="learn" header={<Header title="Big W’s" back={{ label: 'Brain', to: 'Cards' }} right={<IconBtn icon="plus" label="Add goal" to="GoalAdd" />} />}>
      {!rows.length ? (
        <Hero bg={HERO.sky} pad={20}>
          <T size={26} lh={32} w={700} title>No goals yet</T>
          <T lh={22} color="sub" style={{ marginTop: 6, marginBottom: 14 }}>Pick one thing you actually want. Add the first step.</T>
          <Btn label="Add a goal" onPress={() => go('GoalAdd')} />
        </Hero>
      ) : null}
      {ORDER.map((area) => {
        const list = sorted(rows.filter((r) => r.section === area));
        if (!list.length) return null;
        return (
          <Fragment key={area}>
            <Section title={area} />
            <Card padH={16} padV={6}>
              {list.map(({ g, done, from, section }, i) => {
                const over = isOverdue(g, done, g.target, today);
                const unit = g.unit ? ` ${g.unit}` : '';
                const value = section === 'Done' ? 'Done' : `${done} of ${g.target}${unit}`;
                const sub = over ? 'Overdue' : g.nextStep ? `Next: ${g.nextStep}` : g.dueDay ? `By ${formatDay(g.dueDay, 'short')}` : g.legacyBy ? `By ${g.legacyBy}` : undefined;
                // Any hand counted goal can move, unit or not: without +1 a unitless goal would sit at 0 forever.
                const canAdd = g.progress.mode === 'manual' && section !== 'Done';
                const behind = !onPace(g, done, today);
                const pct = percent(done, g.target);
                return (
                  <GoalRow key={g.id} index={i} title={g.name} value={value} behind={behind}
                    sub={[sub, from].filter(Boolean).join(' · ') || undefined}
                    pct={pct} caption={arcCaption({ pct, behind, over, done: section === 'Done' })}
                    label={`${g.name}, ${done} of ${g.target}${unit}, ${Math.round(pct)} percent${g.nextStep ? `, next step: ${g.nextStep}` : ''}`}
                    onPress={() => go('GoalAdd', { id: g.id })}
                    action={canAdd ? (
                      <Pressable onPress={() => add(g, 1)} onLongPress={() => { setAmount('1'); setCustom(g); }} accessibilityRole="button" accessibilityLabel={`Add one to ${g.name}`}
                        style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                        <T w={700} color="onink">+1</T>
                      </Pressable>
                    ) : null} />
                );
              })}
            </Card>
          </Fragment>
        );
      })}
      {rows.length ? <Note>One next step. Then go.</Note> : null}
      <Sheet open={!!custom} onClose={() => setCustom(null)} title={custom ? `Add to ${custom.name}` : 'Add'}>
        <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
          <Field value={amount} onChangeText={setAmount} keyboardType="decimal-pad" accessibilityLabel="Amount" />
        </View>
        <Btn label="Add" onPress={() => { const n = Number(amount.replace(',', '.')); if (custom && n > 0) { add(custom, n); setCustom(null); } }} />
      </Sheet>
    </Screen>
  );
}
