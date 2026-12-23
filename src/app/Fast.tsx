import '@/features/calendar/selectors';
import '@/features/medicine/selectors';
import '@/features/medicine/actions';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { fastDayFor, nextFastDays, placeFor, sunriseNote, upcomingFasts, HAVE_LABEL } from '@/features/calendar/fasts';
import { longDay, shortDay } from '@/features/calendar/format';
import { Choice } from '@/features/calendar/parts';
import { HAVES, useCalendar, type Have } from '@/features/calendar/store';
import { reconcile } from '@/lib/notify';
import { back, go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { plural } from '@/lib/format';
import { addDays, diffDays, isDay, useDayKey, type Day } from '@/lib/time';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Group, H2, Header, Labeled, Note, Screen, Section, Seg, Sheet, T, Toggles, toast } from '@/ui';

/** Artboard: design/screens/Fast.dc.html */

const resync = () => void reconcile('calendar').catch(() => undefined);

function RenameSheet({ name, onSave, onClose }: { name: string; onSave: (n: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(name);
  return (
    <Sheet open onClose={onClose} title="Rename">
      <Labeled label="Name">
        <Field value={value} onChangeText={setValue} placeholder="Name" accessibilityLabel="Name" autoFocus multiline />
      </Labeled>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Cancel" kind="s" onPress={onClose} style={{ flex: 1 }} />
        <Btn label="Save" onPress={() => value.trim() && onSave(value.trim())} disabled={!value.trim()} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/** How far off a fast day is. Always a count, so the row never repeats the date it already spells out. */
const away = (d: Day, today: Day): string => { const n = diffDays(today, d); return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${plural(n, 'day')}`; };

export default function Fast() {
  const { id, raw: rawParam } = useLocalSearchParams<{ id?: string; raw?: string }>();
  const today = useDayKey();
  const rules = useCalendar((s) => s.fasts);
  const dates = useCalendar((s) => s.fastDates);
  const meds = useStat('medicine.withFood') ?? [];
  const rule = useMemo(() => rules.find((f) => f.id === id && f.deletedAt === null), [rules, id]);
  const [changing, setChanging] = useState(false);
  const [warn, setWarn] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Opened with no fast picked (from Glow, Today or search): the list of your fasts.
  if (!id) {
    const list = upcomingFasts(rules, dates, today);
    return (
      <Screen tab="today" gap={14} header={<Header title="Fasting" sub={list.length ? 'Your fast days, soonest first' : undefined} back={{ label: 'Back', to: 'Calendar' }} />}>
        {list.length ? (
          <Group rows={list.map(({ rule: r, next }) => ({
            key: r.id, lead: 'moon' as const, title: r.name,
            sub: next ? `${away(next.date, today)}, ${longDay(next.date)}` : 'No day coming up',
            onPress: () => go('Fast', next ? { id: r.id, raw: next.raw } : { id: r.id }),
          }))} />
        ) : (
          <EmptyState icon="moon" title="No fasts yet." body="Add Ekadashi, Purnima, a weekly fast or a single day. Betterish works out the dates and pings you the evening before." />
        )}
        <Btn label="Add a fast" onPress={() => go('EventAdd', { kind: 'Fast' })} />
        <Note>Fast days also show on the Calendar. Medicines you take with food get flagged on a fast day.</Note>
      </Screen>
    );
  }

  if (!rule) {
    return (
      <Screen tab="today" header={<Header title="Fast" back={{ label: 'Calendar', to: 'Calendar' }} />}>
        <EmptyState title="This isn't here anymore." body="This fast isn't here." action={{ label: 'Back', to: 'Calendar' }} />
      </Screen>
    );
  }

  const place = placeFor();
  const day = fastDayFor(rule, dates, isDay(rawParam) ? rawParam : undefined, today, place);
  const store = useCalendar.getState();
  const tithi = rule.basis.type === 'tithi';
  const upcoming = rule.basis.type === 'date' ? [] : nextFastDays(rule, dates, today, 3, place);

  const header = (sub?: string) => <Header title={rule.name} sub={sub} back={{ label: 'Calendar', to: 'Calendar' }} />;
  const setHave = (v: Have) => store.updateFast(rule.id, { have: v, meal: undefined });
  const del = () => {
    store.deleteFast(rule.id);
    setConfirmDelete(false);
    resync();
    toast(`Deleted ${rule.name}.`, { action: { label: 'Undo', onPress: () => { useCalendar.getState().restoreFast(rule.id); resync(); } } });
    back('Calendar');
  };

  const rows = (
    <>
      <Toggles rows={[{
        title: 'Remind me', sub: 'The evening before at 8:00 pm', on: rule.remind,
        onChange: (v) => { store.updateFast(rule.id, { remind: v }); resync(); },
      }]} />
      {meds.map((m) => (
        <Card key={m.id}>
          <T w={600}>{`You take ${m.name} ${m.when ? m.when.toLowerCase() : 'with food'}.`}</T>
          <T size={15} lh={20} color="sub" style={{ marginTop: 2 }}>Ask your doctor before you move or skip a dose.</T>
        </Card>
      ))}
    </>
  );

  const tail = (
    <>
      {upcoming.length ? <Section title="Coming up" /> : null}
      {upcoming.length ? (
        <Group rows={upcoming.map((u) => ({
          key: u.raw, title: shortDay(u.date), trail: u.rule.basis.type === 'tithi' ? (u.confirmed ? 'Confirmed' : 'Confirm') : undefined,
          onPress: () => go('Fast', { id: rule.id, raw: u.raw }),
        }))} />
      ) : null}
      <Section title="Rule" />
      <Group rows={[
        { title: 'Rename', onPress: () => setRenaming(true) },
        { title: 'Delete', onPress: () => setConfirmDelete(true) },
      ]} />
      <ConfirmSheet open={confirmDelete} title={`Delete ${rule.name}?`} body="Its dates and reminders go." confirmLabel="Delete" danger onConfirm={del} onCancel={() => setConfirmDelete(false)} />
      {renaming ? <RenameSheet name={rule.name} onSave={(n) => { store.updateFast(rule.id, { name: n }); setRenaming(false); }} onClose={() => setRenaming(false)} /> : null}
    </>
  );

  if (!day) {
    return (
      <Screen tab="today" gap={16} header={header()}>
        <Card><T lh={24}>No date is coming up for this fast.</T></Card>
        {rows}
        {tail}
      </Screen>
    );
  }

  const past = day.date < today;
  const options = [-2, -1, 0, 1, 2].map((k) => addDays(day.raw, k));
  const labels = options.map(shortDay);
  const confirm = () => {
    store.confirmFast(rule.id, day.raw);
    resync();
    back('Calendar');
  };
  const change = (label: string) => {
    const to: Day = options[labels.indexOf(label)]!;
    const taken = dates.some((d) => d.ruleId === rule.id && d.deletedAt === null && d.confirmedAt !== null && d.date === to && d.computed !== day.raw);
    if (taken) return setWarn('You already confirmed that day.');
    setWarn('');
    store.moveFast(rule.id, day.raw, to);
    setChanging(false);
    resync();
  };
  const message = past ? 'Done' : day.confirmed ? 'This date is set. Reminders follow it.' : 'Dates differ by city and tradition. Is this one right for you?';

  return (
    <Screen tab="today" gap={16} header={header(longDay(day.date))}>
      <Card>
        <T lh={24}>{message}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {!past && !day.confirmed ? <Btn label="Confirm" onPress={confirm} style={{ flex: 1 }} /> : null}
          <Btn label="Change" kind="s" disabled={past} onPress={() => setChanging((c) => !c)} style={{ flex: 1 }} />
        </View>
        {changing && !past ? (
          <View style={{ marginTop: 14 }}>
            <Choice options={labels} value={shortDay(day.date)} onPick={change} />
            {warn ? <T size={15} lh={20} w={600} accessibilityLiveRegion="polite">{warn}</T> : null}
          </View>
        ) : null}
      </Card>
      {tithi ? <Note>{sunriseNote(day.date, place)}</Note> : null}
      <Card>
        <H2 title="On this day I have" />
        <View style={{ marginTop: 12 }}>
          <Seg options={HAVES} value={rule.have} onChange={setHave} />
        </View>
        <T size={15} lh={20} color="sub" style={{ marginTop: 8 }}>{rule.meal ?? HAVE_LABEL[rule.have]}</T>
      </Card>
      {rows}
      {tail}
    </Screen>
  );
}
