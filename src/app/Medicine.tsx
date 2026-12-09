import { Card, Group, Header, Icon, IconBtn, Note, Screen, Section, T, type RowSpec } from '@/ui';
import { GLOW_ICONS } from '@/features/glow/parts';
import { daysLeft, expiryText, soon, useMedicine, type Med } from '@/features/medicine/store';
import { go } from '@/lib/routes';

/** Artboard: design/screens/Medicine.dc.html */

const pill = <Icon d={GLOW_ICONS.pill} size={22} />;

export default function Medicine() {
  const meds = useMedicine((s) => s.meds);
  const replace = meds.filter(soon);
  const fine = meds.filter((m) => !soon(m));
  const open = (m: Med) => () => go('MedAdd', { id: m.id });

  const replaceRows: RowSpec[] = replace.map((m) => {
    const d = daysLeft(m) ?? 0;
    return {
      key: m.id, lead: pill, title: m.name, onPress: open(m),
      sub: `For ${m.purpose.toLowerCase()}.${m.left != null ? ` ${m.left} left` : ''}`,
      trail: <T size={15} lh={20} w={600}>{d < 0 ? 'Expired' : d === 0 ? 'Today' : `${d} ${d === 1 ? 'day' : 'days'}`}</T>,
    };
  });
  const fineRows: RowSpec[] = fine.map((m) => ({
    key: m.id, lead: pill, title: m.name, onPress: open(m), trail: expiryText(m),
    sub: m.prescribed ? `Prescribed.${m.when ? ` ${m.when}` : ''}` : `For ${m.purpose.toLowerCase()}`,
  }));

  return (
    <Screen tab="health" gap={16}
      header={<Header title="Med kit" sub={`${meds.length} in your cabinet`} back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Add medicine" to="MedAdd" />} />}>
      {replaceRows.length ? <Section title="Use or replace" /> : null}
      {replaceRows.length ? <Group rows={replaceRows} /> : null}
      {fineRows.length ? <Section title="In date" /> : null}
      {fineRows.length ? <Group rows={fineRows} /> : null}
      <Section title="Each medicine stores" />
      <Card>
        <T lh={24}>Purpose, label dose, gap between doses, daily maximum, food rule, warnings, stock and expiry.</T>
      </Card>
      <Note>You copy the dose from the label or prescription. lokin never works one out.</Note>
    </Screen>
  );
}
