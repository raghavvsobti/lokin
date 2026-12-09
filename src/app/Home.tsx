import { allStatus, useCar } from '@/features/car/store';
import { Strong } from '@/features/home/form';
import { dueLabel, everyLine, nextDue, useHome } from '@/features/home/store';
import { go } from '@/lib/routes';
import { Group, Header, IconBtn, Screen, Section, type IconName } from '@/ui';

/** Artboard: design/screens/Home.dc.html (Adulting) */

const LEAD: Record<string, IconName> = { Home: 'house', Car: 'car', Gadget: 'laptop' };

export default function Home() {
  const chores = useHome((s) => s.chores);
  const warranties = useHome((s) => s.warranties);
  const model = useCar((s) => s.model);
  const odo = useCar((s) => s.odo);
  const visits = useCar((s) => s.visits);

  const parts = allStatus({ odo, visits }).filter((p) => p.last).sort((a, b) => b.urgency - a.urgency);
  const top = parts[0];
  const due = parts.filter((p) => p.due).length;
  const topLine = top ? (top.overdue ? `${top.spec.short} overdue` : `${top.spec.short} due in ${top.left.replace(/ left$/, '')}`) : 'Nothing logged yet';

  const upcoming = [...chores].sort((a, b) => (nextDue(a) < nextDue(b) ? -1 : 1));

  return (
    <Screen tab="stuff" gap={16}
      header={<Header title="Adulting" back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" to="HomeAdd" />} />}>
      <Group rows={[{ lead: 'car', title: 'Car check', sub: `${model}. ${topLine}`, trail: <Strong>{due ? `${due} due` : 'All good'}</Strong>, to: 'CarCheck' }]} />
      {upcoming.length ? <Section title="Coming up" /> : null}
      {upcoming.length ? (
        <Group rows={upcoming.map((c) => {
          const d = dueLabel(nextDue(c));
          return { key: c.id, lead: LEAD[c.for], title: c.name, sub: c.note ?? everyLine(c.everyMonths), trail: d.soon ? <Strong>{d.text}</Strong> : d.text, onPress: () => go('HomeAdd', { id: c.id }) };
        })} />
      ) : null}
      {warranties.length ? <Section title="Warranties" /> : null}
      {warranties.length ? (
        <Group rows={warranties.map((w) => ({ key: w.id, title: w.name, sub: w.note, trail: `Until ${w.until.slice(0, 4)}`, to: 'Vault' }))} />
      ) : null}
    </Screen>
  );
}
