import '@/features/squad/selectors';
import { useState } from 'react';

import { createHabits, missingKeys, removeHabits, STARTER_HABITS, STARTERS, starterSub, type Starter } from '@/features/shell/starters';
import { Rise } from '@/features/today/Rise';
import { readPermission } from '@/lib/notify/permissions';
import { plural } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { HERO } from '@/theme';
import { Btn, ConfirmSheet, Group, Header, Hero, Icon, Screen, Section, T, toast, type IconName } from '@/ui';

/** Artboard: design/screens/First.dc.html. The first-run Today. Main shows `FirstContent` while there are no habits. */

const ic = (n: IconName) => <Icon name={n} size={22} />;
const LEAD: Record<Starter['id'], IconName> = { morning: 'today', evening: 'moon' };

/** The body of the first day: one habit, a starter, a first birthday. Rendered inside a `Screen`. */
export function FirstContent() {
  const wake = useSettings((s) => s.wakeMin);
  const birthday = useStat('squad.nextBirthday');
  const [pick, setPick] = useState<Starter | null>(null);

  const todo = pick ? missingKeys(pick.habits) : [];
  const names = todo.map((t) => t.name).join(', ');

  const add = async () => {
    const starter = pick;
    setPick(null);
    if (!starter || todo.length === 0) return;
    const ids = createHabits(todo, wake);
    const granted = (await readPermission().catch(() => 'denied')) === 'granted';
    toast(`${plural(ids.length, 'habit')} added.${granted ? '' : ' Pings are off.'}`, { action: { label: 'Undo', onPress: () => removeHabits(ids) } });
  };

  return (
    <>
      <Rise i={0}><Hero bg={HERO.sky} pad={24}>
        <T size={26} lh={32} w={700} title em={-0.02}>Start with one habit. Just one.</T>
        <T color="sub" style={{ marginTop: 8, marginBottom: 18 }}>Add another next week. No burnout era.</T>
        <Btn label="Add a habit" to="Routine" />
      </Hero></Rise>
      <Rise i={1} style={{ gap: 12 }}>
        <Section title="Or use a starter" />
        <Group rows={STARTERS.map((s) => ({ key: s.id, lead: ic(LEAD[s.id]), title: s.title, sub: starterSub(s), onPress: () => setPick(s) }))} />
        {birthday ? null : <Group rows={[{ lead: ic('people'), title: 'Add your first birthday', sub: 'Future you will forget. Present you will not.', to: 'PersonAdd' }]} />}
      </Rise>
      <ConfirmSheet open={pick !== null} title={todo.length ? `Add ${plural(todo.length, 'habit')}: ${names}.` : 'Already added'}
        body={todo.length ? undefined : `You already have ${pick?.habits.map((k) => STARTER_HABITS[k].name).join(', ')}.`}
        confirmLabel={todo.length ? 'Add them' : 'OK'} cancelLabel="Cancel" onConfirm={() => void add()} onCancel={() => setPick(null)} />
    </>
  );
}

export default function First() {
  return (
    <Screen tab="today" header={<Header title="Today" sub="Day one. No pressure." />}>
      <FirstContent />
    </Screen>
  );
}
