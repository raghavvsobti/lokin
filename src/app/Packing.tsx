import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { live } from '@/lib/record';
import { diffDays, addDays, dayKey, useDayKey, type Day } from '@/lib/time';
import { CheckList, tick } from '@/features/stash/parts';
import { suggest, tripDates } from '@/features/lists/packing';
import { useLists, type PackInput, type Trip } from '@/features/lists/store';
import { CAT_PLURAL, inWash, useWardrobe } from '@/features/wardrobe/store';
import { useTheme } from '@/theme';
import { Btn, Card, DateField, EmptyState, Field, Header, Screen, Sheet, T, toast, Track } from '@/ui';

/** Artboard: design/screens/Packing.dc.html */

export default function Packing() {
  const { c } = useTheme();
  const tripsAll = useLists((s) => s.trips);
  const templates = useLists((s) => s.templates);
  const a = useLists.getState();
  const today = useDayKey();
  const [pickId, setPickId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [dripOpen, setDripOpen] = useState(false);

  const trips = live(tripsAll).sort((x, y) => (x.from < y.from ? -1 : 1));
  const upcoming = trips.filter((t) => t.to >= today);
  const trip: Trip | undefined = trips.find((t) => t.id === pickId) ?? upcoming[0] ?? trips[trips.length - 1];
  const past = !!trip && trip.to < today;

  const newTripSheet = <NewTrip open={newOpen} onClose={() => setNewOpen(false)} onCreated={(id) => { setPickId(id); setNewOpen(false); }} today={today} templates={templates} />;

  if (!trip) {
    return (
      <Screen tab="stuff" header={<Header title="Packing" back={{ label: 'Stash', to: 'Things' }} />}>
        <EmptyState icon="case" title="No trips yet. Plan one." action={{ label: 'New trip', onPress: () => setNewOpen(true) }} />
        {newTripSheet}
      </Screen>
    );
  }

  const items = live(trip.items);
  const done = items.filter((i) => i.done).length;
  const sub = past ? `Past trip. ${tripDates(trip)}` : items.length ? `${tripDates(trip)}. ${done} of ${items.length} packed` : tripDates(trip);

  const add = () => {
    const name = (adding ?? '').trim();
    if (!name) return setAdding(null);
    a.addPack(trip.id, { name });
    setAdding('');
  };

  return (
    <Screen tab="stuff" header={<Header title={trip.place} sub={<Pressable onPress={() => setListOpen(true)} accessibilityRole="button" accessibilityLabel={`${sub}. Choose a trip`} style={{ minHeight: 44, justifyContent: 'center' }}><T size={15} lh={20} color="sub">{sub}</T></Pressable>} back={{ label: 'Stash', to: 'Things' }} />}>
      {items.length && !past ? (
        <View style={{ gap: 6 }} accessible accessibilityRole="progressbar" accessibilityLabel="Packed" accessibilityValue={{ min: 0, max: items.length, now: done }}>
          <Track pct={Math.round((done / items.length) * 100)} h={8} color={done === items.length ? c.tint : undefined} />
          <T size={14} lh={19} color="sub">{done === items.length ? 'All packed. Zip it and go.' : `${items.length - done} left to pack`}</T>
        </View>
      ) : null}
      <CheckList
        rows={items.map((i) => ({
          key: i.id, title: i.name, sub: i.sub, on: i.done, label: `${i.name}${i.sub ? `, ${i.sub}` : ''}, ${i.done ? 'packed' : 'not packed'}`,
          onPress: () => { tick(); a.togglePack(trip.id, i.id); },
          onDelete: () => {
            a.removePack(trip.id, i.id);
            toast(`Deleted ${i.name}.`, { action: { label: 'Undo', onPress: () => a.restorePack(trip.id, i.id) }, ms: 10_000 });
          },
        }))}
      />
      {adding !== null ? (
        <Card padH={16} padV={4}>
          <Field value={adding} onChangeText={setAdding} onSubmitEditing={add} blurOnSubmit={false} returnKeyType="done" placeholder="Add item" autoFocus accessibilityLabel="Add item" style={{ minHeight: 48 }} />
        </Card>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn label="Add item" onPress={() => setAdding('')} style={{ flexGrow: 1, flexBasis: 140 }} />
          {past ? null : <Btn label="From your drip" kind="s" onPress={() => setDripOpen(true)} style={{ flexGrow: 1, flexBasis: 140 }} />}
        </View>
      )}
      <Btn label="Save as a template" kind="s" onPress={() => { a.saveTemplate(trip.id); tick(); toast('Saved as a template'); }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn label="New trip" kind="s" onPress={() => setNewOpen(true)} style={{ flexGrow: 1, flexBasis: 140 }} />
        {trips.length > 1 ? <Btn label="Switch trip" kind="s" onPress={() => setListOpen(true)} style={{ flexGrow: 1, flexBasis: 140 }} /> : null}
      </View>
      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="Trips">
        <View style={{ gap: 4 }}>
          {trips.map((t) => (
            <Pressable key={t.id} onPress={() => { setPickId(t.id); setListOpen(false); }} accessibilityRole="radio" accessibilityState={{ selected: t.id === trip.id }} accessibilityLabel={`${t.place}, ${t.to < today ? 'past trip, ' : ''}${tripDates(t)}`}
              style={{ minHeight: 56, justifyContent: 'center' }}>
              <T w={t.id === trip.id ? 600 : 400}>{t.place}</T>
              <T size={14} lh={19} color="sub">{t.to < today ? `Past trip. ${tripDates(t)}` : tripDates(t)}</T>
            </Pressable>
          ))}
          {past ? (
            <View style={{ gap: 8, marginTop: 8 }}>
              <Btn label="Duplicate" kind="s" onPress={() => { const n = diffDays(trip.from, trip.to); const id = a.duplicateTrip(trip.id, addDays(today, 7), addDays(today, 7 + n)); if (id) setPickId(id); setListOpen(false); }} />
            </View>
          ) : null}
          {trips.length ? (
            <Btn label="Delete this trip" kind="s" onPress={() => {
              a.removeTrip(trip.id);
              setListOpen(false);
              setPickId(null);
              toast(`Deleted ${trip.place}.`, { action: { label: 'Undo', onPress: () => a.restoreTrip(trip.id) }, ms: 10_000 });
            }} style={{ marginTop: 8 }} />
          ) : null}
        </View>
      </Sheet>
      {newTripSheet}
      <FromDrip open={dripOpen} onClose={() => setDripOpen(false)} trip={trip} today={today} />
    </Screen>
  );
}

/** Pick real pieces from the wardrobe. Each lands on the list by its own name, and a piece already on it is left out. */
function FromDrip({ open, onClose, trip, today }: { open: boolean; onClose: () => void; trip: Trip; today: Day }) {
  const items = useWardrobe((s) => s.items);
  const [picked, setPicked] = useState<string[]>([]);
  const onList = new Set(live(trip.items).flatMap((i) => i.refIds));
  const pieces = live(items).filter((i) => !onList.has(i.id)).sort((x, y) => x.cat.localeCompare(y.cat) || x.name.localeCompare(y.name));
  const close = () => { setPicked([]); onClose(); };
  const add = () => {
    const chosen = pieces.filter((p) => picked.includes(p.id));
    chosen.forEach((p) => useLists.getState().addPack(trip.id, { name: p.name, sub: inWash(p, today) ? 'In the wash' : '', source: 'wardrobe', refIds: [p.id] }));
    toast(chosen.length === 1 ? `${chosen[0].name} is on the list` : `${chosen.length} pieces are on the list`);
    close();
  };
  return (
    <Sheet open={open} onClose={close} title="From your drip">
      {pieces.length ? (
        <View style={{ gap: 12 }}>
          <CheckList minH={52} rows={pieces.map((p) => ({
            key: p.id, title: p.name, sub: [CAT_PLURAL[p.cat].toLowerCase(), inWash(p, today) ? 'in the wash' : ''].filter(Boolean).join(', '), on: picked.includes(p.id), label: `${p.name}${inWash(p, today) ? ', in the wash' : ''}`,
            onPress: () => setPicked((o) => (o.includes(p.id) ? o.filter((x) => x !== p.id) : [...o, p.id])),
          }))} />
          <Btn label={picked.length ? `Add ${picked.length}` : 'Pick what you are taking'} disabled={!picked.length} onPress={add} />
        </View>
      ) : (
        <T color="sub">Every piece you own is already on this list, or the drip is empty.</T>
      )}
    </Sheet>
  );
}

function NewTrip({ open, onClose, onCreated, today, templates }: { open: boolean; onClose: () => void; onCreated: (id: string) => void; today: Day; templates: ReturnType<typeof useLists.getState>['templates'] }) {
  const { c } = useTheme();
  const [place, setPlace] = useState('');
  const [from, setFrom] = useState<Day>(() => addDays(dayKey(), 7));
  const [to, setTo] = useState<Day>(() => addDays(dayKey(), 10));
  const [off, setOff] = useState<string[]>([]);
  const [tpl, setTpl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nights = Math.max(0, diffDays(from, to));
  const template = templates.find((t) => t.id === tpl && t.deletedAt === null);
  const list: PackInput[] = template ? template.items.map((i) => ({ name: i.name, sub: i.sub, source: 'template' as const })) : suggest(nights);
  const kept = list.filter((i) => !off.includes(i.name));

  const save = () => {
    if (!place.trim()) return setError('Where to?');
    if (to < from) return setError('Back is before you leave.');
    const id = useLists.getState().addTrip({ place: place.trim(), from, to, items: kept });
    setPlace('');
    setOff([]);
    setTpl(null);
    setError(null);
    onCreated(id);
  };

  return (
    <Sheet open={open} onClose={onClose} title="New trip">
      <View style={{ gap: 10, maxHeight: 520 }}>
        <Field value={place} onChangeText={(s) => { setPlace(s); setError(null); }} placeholder="Where to" maxLength={40} accessibilityLabel="Place" style={{ minHeight: 48, backgroundColor: c.fill, borderRadius: 14, paddingHorizontal: 14 }} />
        <DateField label="Leaving" value={from} onChange={(d) => { setFrom(d); if (to < d) setTo(d); setError(null); }} min={today} />
        <DateField label="Back" value={to} onChange={(d) => { setTo(d); setError(null); }} />
        {error ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{error}</T> : null}
        <Btn label="Save" onPress={save} />
        {templates.filter((t) => t.deletedAt === null).length ? (
          <View>
            <T size={15} color="sub">Start from a template</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {templates.filter((t) => t.deletedAt === null).map((t) => (
                <Pressable key={t.id} onPress={() => { setTpl(tpl === t.id ? null : t.id); setOff([]); }} accessibilityRole="radio" accessibilityState={{ selected: tpl === t.id }} accessibilityLabel={t.name}
                  style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: tpl === t.id ? c.ink : c.fill, justifyContent: 'center' }}>
                  <T w={600} color={tpl === t.id ? c.onink : 'ink'}>{t.name}</T>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <CheckList rows={list.map((i) => ({ key: i.name, title: i.name, sub: i.sub, on: !off.includes(i.name), label: i.name, onPress: () => setOff((o) => (o.includes(i.name) ? o.filter((x) => x !== i.name) : [...o, i.name])) }))} minH={48} />
      </View>
    </Sheet>
  );
}
