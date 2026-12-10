import { GLOW_ICONS } from '@/features/glow/parts';
import { dosesOn, live, sectionOf, takenText, trailOf } from '@/features/medicine/logic';
import { useMedicine, type Med } from '@/features/medicine/store';
import { formatDay } from '@/lib/format';
import { usePings } from '@/lib/notify';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { Card, EmptyState, Group, Header, Icon, IconBtn, Note, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Medicine.dc.html. Safety rules HS-1 to HS-9 bind this screen. */

const pill = <Icon d={GLOW_ICONS.pill} size={22} />;

export default function Medicine() {
  const day = useDayKey();
  const meds = live(useMedicine((s) => s.meds));
  const doses = useMedicine((s) => s.doses);
  const pingsOn = usePings((s) => s.on.medicine !== false);

  const sub = (m: Med): string => {
    const parts: string[] = [];
    if (m.prescribed && m.course && m.course.endsOn < day) parts.push(`Course ended ${formatDay(m.course.endsOn, 'short')}`);
    else parts.push(m.prescribed ? `Prescribed${m.when ? `. ${m.when}` : ''}` : `For ${m.purpose.toLowerCase()}`);
    if (m.stock !== null && sectionOf(m, day) === 'replace') parts.push(`${m.stock} left`);
    const taken = dosesOn(doses, m.id, day);
    if (taken.length) parts.push(`Taken ${takenText(taken[taken.length - 1].at).replace(/^Taken /, '')}`);
    if (!pingsOn && m.remindTimes.length) parts.push('Reminders are off');
    return parts.join('. ');
  };
  const rows = (list: Med[]): RowSpec[] => list.map((m) => ({
    key: m.id, lead: pill, title: m.name, sub: sub(m), trail: trailOf(m, day), onPress: () => go('MedAdd', { id: m.id }),
    label: `${m.name}. ${sub(m)}. ${trailOf(m, day)}`,
  }));
  const by = (s: 'replace' | 'low' | 'fine') => meds.filter((m) => sectionOf(m, day) === s);
  const replace = by('replace');
  const low = by('low');
  const fine = by('fine');

  return (
    <Screen tab="health" gap={16}
      header={<Header title="Med kit" sub={`${meds.length} in your cabinet`} back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Add medicine" to="MedAdd" />} />}>
      {meds.length === 0 ? (
        <EmptyState icon="health" title="Your cabinet is empty." body="Add what you keep at home. Copy the dose from the label." action={{ label: 'Add medicine', to: 'MedAdd' }} />
      ) : null}
      {replace.length ? <Section title="Use or replace" /> : null}
      {replace.length ? <Group rows={rows(replace)} /> : null}
      {low.length ? <Section title="Running low" /> : null}
      {low.length ? <Group rows={rows(low)} /> : null}
      {fine.length ? <Section title="In date" /> : null}
      {fine.length ? <Group rows={rows(fine)} /> : null}
      <Section title="Each medicine stores" />
      <Card>
        <T lh={24}>Purpose, label dose, gap between doses, daily maximum, food rule, warnings, stock and expiry.</T>
      </Card>
      <Note>You copy the dose from the label or prescription. lokin never works one out.</Note>
    </Screen>
  );
}
