import '@/features/car/selectors';
import '@/features/gadgets/selectors';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Strong } from '@/features/care/form';
import { dayDistance, dueLabel, everyLine, monthYear } from '@/features/care/util';
import { nextDue } from '@/features/home/logic';
import { useHome, type Chore, type For } from '@/features/home/store';
import { diffDays, useDayKey } from '@/lib/time';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, DateField, EmptyState, Group, Header, Icon, IconBtn, Screen, Section, Sheet, T, toast, type IconName } from '@/ui';
import { rowMain, rowWrap } from '@/features/fx/rowfit';

/** Artboard: design/screens/Home.dc.html (Adulting) */

const LEAD: Record<For, IconName> = { Home: 'house', Car: 'car', Gadget: 'laptop' };

function ChoreRow({ c: chore, today, first, onOpen }: { c: Chore; today: string; first: boolean; onOpen: (c: Chore) => void }) {
  const { c } = useTheme();
  const due = nextDue(chore);
  const d = dueLabel(due, today);
  const label = `${chore.name}, ${everyLine(chore.everyMonths).toLowerCase()}, due ${d.overdue ? d.text : dayDistance(due, today)}`;
  return (
    <Pressable onPress={() => onOpen(chore)} accessibilityRole="button" accessibilityLabel={label}
      accessibilityActions={[{ name: 'done', label: 'Done today' }, { name: 'edit', label: 'Edit' }, { name: 'delete', label: 'Delete' }]}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'edit') go('HomeAdd', { id: chore.id }); else onOpen(chore); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', columnGap: 12, minHeight: 50, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
      <Icon name={LEAD[chore.for]} />
      <View style={[rowWrap, { flex: 1, minWidth: 0 }]}>
        <View style={rowMain}>
          <T lh={22}>{chore.name}</T>
          <T size={14} lh={19} color="sub">{chore.note || everyLine(chore.everyMonths)}</T>
        </View>
        <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>
          {d.soon ? <Strong color={d.overdue ? 'danger' : 'ink'}>{d.text}</Strong> : <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{d.text}</T>}
        </View>
      </View>
    </Pressable>
  );
}

export default function Home() {
  const today = useDayKey();
  const all = useHome((s) => s.chores);
  const stored = useHome((s) => s.warranties);
  const car = useStat('car.summary');
  const gadgetWarranties = useStat('gadgets.warrantiesEnding', 36500) ?? [];
  const [open, setOpen] = useState<Chore | null>(null);
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState<Chore | null>(null);

  const chores = live(all).sort((a, b) => (nextDue(a) < nextDue(b) ? -1 : nextDue(a) > nextDue(b) ? 1 : 0));
  const warranties = [
    ...gadgetWarranties.map((w) => ({ key: `g${w.gadgetId}`, name: w.name, until: w.until, inDays: w.inDays, gadgetId: w.gadgetId })),
    ...live(stored).map((w) => ({ key: w.id, name: w.name, until: w.until, inDays: diffDays(today, w.until), gadgetId: undefined as string | undefined })),
  ].filter((w) => w.inDays >= -90).sort((a, b) => (a.inDays < 0) !== (b.inDays < 0) ? (a.inDays < 0 ? 1 : -1) : a.inDays - b.inDays);

  const carRow = !car
    ? { sub: 'No car added', trail: 'Set up' }
    : !car.logged
      ? { sub: 'Log your first job', trail: 'Start' }
      : { sub: `${car.name}. ${car.top ?? 'Nothing due'}`, trail: car.due ? `${car.due} due` : 'All good' };

  const done = (c: Chore, day: string) => {
    const logId = useHome.getState().markDone(c.id, day);
    setOpen(null);
    setPicking(false);
    toast(`${c.name} done`, logId ? { ms: 6000, action: { label: 'Undo', onPress: () => useHome.getState().undoDone(logId) } } : undefined);
  };
  const del = (c: Chore) => {
    setAsking(null);
    useHome.getState().remove(c.id);
    toast(`${c.name} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => useHome.getState().restore(c.id) } });
  };

  return (
    <Screen tab="stuff" gap={16}
      header={<Header title="Adulting" back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" to="HomeAdd" />} />}>
      <Group rows={[{ lead: 'car', title: 'Car check', sub: carRow.sub, trail: <Strong color="sub">{carRow.trail}</Strong>, to: 'CarCheck' }]} />
      {chores.length === 0 && warranties.length === 0 ? (
        <EmptyState icon="house" title="Nothing to keep up with yet" body="Add the things that sneak up on you: PUC, AC cleaning, a service, a warranty." action={{ label: 'Add the first one', to: 'HomeAdd' }} />
      ) : null}
      {chores.length ? <Section title="Coming up" /> : null}
      {chores.length ? (
        <Card padH={16} padV={2}>
          {chores.map((c, i) => <ChoreRow key={c.id} c={c} today={today} first={i === 0} onOpen={setOpen} />)}
        </Card>
      ) : null}
      {warranties.length ? <Section title="Warranties" /> : null}
      {warranties.length ? (
        <Group rows={warranties.map((w) => ({
          key: w.key, title: w.name, trail: <Strong color={w.inDays < 0 ? 'danger' : 'sub'}>{w.inDays < 0 ? 'Expired' : `Until ${monthYear(w.until)}`}</Strong>,
          onPress: w.gadgetId ? () => go('GadgetItem', { id: w.gadgetId as string }) : undefined,
        }))} />
      ) : null}
      <Sheet open={!!open && !picking} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        <Btn label="Done today" onPress={() => open && done(open, today)} />
        <Btn label="Done on another day" kind="s" onPress={() => setPicking(true)} />
        <Btn label="Edit" kind="s" onPress={() => { const c = open; setOpen(null); if (c) go('HomeAdd', { id: c.id }); }} />
        <Btn label="Delete" kind="s" onPress={() => { setAsking(open); setOpen(null); }} />
      </Sheet>
      <Sheet open={!!open && picking} onClose={() => setPicking(false)} title="Done on">
        <DateField label="Done on" value={today} onChange={(d) => open && done(open, d)} max={today} />
      </Sheet>
      <ConfirmSheet open={!!asking} title={asking ? `Delete ${asking.name}?` : ''} confirmLabel="Delete" danger onConfirm={() => asking && del(asking)} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
