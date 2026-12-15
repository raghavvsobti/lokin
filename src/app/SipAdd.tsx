import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable } from 'react-native';

import { EditRow, RowsCard, SquareCheck } from '@/features/glow/parts';
import { checkCupTime, earliestDay, mgOf, offerUsual, parsePrice, recentPlaces } from '@/features/sips/logic';
import { DRINKS, MILKS, SIZES, SUGARS, useSips, WHERES, type CupSpec } from '@/features/sips/store';
import { formatDay, formatTime, localePrefs } from '@/lib/format';
import { back } from '@/lib/routes';
import { minOf, useNow, dayKey } from '@/lib/time';
import { Btn, Card, Chips, ConfirmSheet, DateField, EmptyState, Header, Labeled, NavBtn, Note, Pills, Row, Screen, T, TimeField, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Only the fields that make a cup. Spreading a whole cup into the form would hand its id to the next one. */
const specOf = (c: CupSpec): CupSpec => ({ drink: c.drink, size: c.size, milk: c.milk, sugar: c.sugar, where: c.where, place: c.place, price: c.price });

/** Artboard: design/screens/SipAdd.dc.html. `usual` prefills from a usual, `id` edits a cup. */

export default function SipAdd() {
  const { usual, id } = useLocalSearchParams<{ usual?: string; id?: string }>();
  const s = useSips();
  const at = useNow();
  const today = dayKey(at);
  const cup = id ? s.cups.find((c) => c.id === id && c.deletedAt === null) : undefined;
  const u = usual ? s.usuals.find((x) => x.id === usual && x.deletedAt === null) : undefined;
  const last = [...s.cups].filter((c) => c.deletedAt === null).sort((a, b) => b.at - a.at)[0];
  // A new cup repeats the last one but not its price: that price belongs to that cup.
  const from: CupSpec | undefined = (cup ? specOf(cup) : undefined) ?? (u ? specOf(u.cup) : undefined) ?? (last ? { ...specOf(last), price: null } : undefined);
  const currency = localePrefs().currency;

  const init = useMemo(() => ({
    spec: from ?? { drink: 'Americano', size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null } as CupSpec,
    day: cup ? dayKey(cup.at) : today,
    time: cup ? minOf(cup.at) : minOf(at),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState(init.spec);
  const [price, setPrice] = useState(init.spec.price ? String(init.spec.price.minor / 100) : '');
  const [day, setDay] = useState(init.day);
  const [time, setTime] = useState(init.time);
  // The red line sits under the block at fault: `at` says which, `error` says what.
  const [error, setError] = useState('');
  const [errAt, setAt] = useState<'price' | 'time'>('price');
  const priceBox = useRef<NudgeRef>(null);
  const timeBox = useRef<NudgeRef>(null);
  const [del, setDel] = useState(false);
  const auto = !cup && offerUsual(s.cups, s.usuals, f);
  const [saveUsual, setSaveUsual] = useState<boolean | null>(null);
  const wantUsual = saveUsual ?? auto;
  const up = (p: Partial<CupSpec>) => { setF((x) => ({ ...x, ...p })); setError(''); };

  if (id && !cup) return <Screen gap={16} header={<Header title="Edit cup" back={{ label: 'Sips', to: 'Sips' }} />}><EmptyState title="This isn't here anymore." body="This cup is gone." action={{ label: 'Back', onPress: () => back('Sips') }} /></Screen>;

  const save = () => {
    const p = parsePrice(price, currency);
    const t = checkCupTime(day, time, at);
    // Save with something wrong: buzz, shake the block at fault and say what is wrong under it.
    if (!p.ok) { setAt('price'); setError(p.error); return refuse(priceBox); }
    if (!t.ok) { setAt('time'); setError(t.error); return refuse(timeBox); }
    const spec: CupSpec = { ...f, place: f.where === 'Cafe' ? f.place.trim() : '', price: p.value };
    if (cup) s.update(cup.id, spec, t.at); else s.add(spec, t.at);
    if (wantUsual) s.saveUsual(spec);
    back('Sips');
  };
  const remove = () => {
    if (!cup) return;
    s.remove(cup.id);
    setDel(false);
    toast('Deleted a cup', { action: { label: 'Undo', onPress: () => useSips.getState().restore(cup.id) } });
    back('Sips');
  };
  const places = recentPlaces(s.cups);

  const err = (k: typeof errAt) => (error && errAt === k ? <T size={15} lh={20} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{error}</T> : null);

  return (
    <Screen gap={16}
      header={<Header title={cup ? 'Edit cup' : 'Log a cup'} sub={`${day === today ? 'Today, ' : ''}${formatDay(day, 'short')}. ${formatTime(time)}`} back={{ label: 'Cancel', to: 'Sips' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Labeled label="What are you sipping">
        <Chips single options={DRINKS} values={[f.drink]} onToggle={(drink) => up({ drink })} />
      </Labeled>
      <Labeled label="Size"><Pills options={SIZES} value={f.size} onChange={(size) => up({ size })} /></Labeled>
      <Labeled label="Milk"><Pills options={MILKS} value={f.milk} onChange={(milk) => up({ milk })} /></Labeled>
      <Labeled label="Sugar"><Pills options={SUGARS} value={f.sugar} onChange={(sugar) => up({ sugar })} /></Labeled>
      <Labeled label="Where"><Pills options={WHERES} value={f.where} onChange={(where) => up({ where })} /></Labeled>
      {f.where === 'Cafe' && places.length ? <Chips single options={places} values={places.includes(f.place) ? [f.place] : []} onToggle={(place) => up({ place })} /> : null}
      <Nudge ref={priceBox} testID="price-box"><RowsCard>
        {f.where === 'Cafe' ? <EditRow first wide title="Cafe" value={f.place} onChangeText={(place) => up({ place })} placeholder="Cafe name" /> : null}
        <EditRow first={f.where !== 'Cafe'} title="Paid" sub="Kept as a record" value={price} prefix={currency} onChangeText={(v) => { setPrice(v.replace(/[^\d.,]/g, '')); setError(''); }} placeholder="0" keyboardType="decimal-pad" />
        <Row title="Caffeine" sub="Estimated from drink and size" trail={`${mgOf(f.drink, f.size)} mg`} />
      </RowsCard></Nudge>
      {err('price')}
      <Nudge ref={timeBox} testID="time-box"><Card><DateField label="Date" value={day} onChange={(d) => { setDay(d); setError(''); }} min={earliestDay(today)} max={today} /><TimeField label="Time" value={time} onChange={(m) => { setTime(m); setError(''); }} /></Card></Nudge>
      {err('time')}
      <Card padH={16} padV={6}>
        <Pressable onPress={() => setSaveUsual(!wantUsual)} accessibilityRole="checkbox" accessibilityState={{ checked: wantUsual }} accessibilityLabel="Save as a usual"
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ flex: 1 }}>Save as a usual</T>
          <SquareCheck on={wantUsual} />
        </Pressable>
        {auto ? <T size={14} lh={19} color="sub">You log this a lot. Save it as a usual?</T> : null}
      </Card>
      <Btn label={cup ? 'Save changes' : 'Log this cup'} onPress={save} />
      {cup ? <Btn label="Delete" kind="s" onPress={() => setDel(true)} /> : null}
      <Note>Pick a usual next time and it logs in one tap.</Note>
      <ConfirmSheet open={del} title="Delete this cup?" confirmLabel="Delete" cancelLabel="Keep it" danger onCancel={() => setDel(false)} onConfirm={remove} />
    </Screen>
  );
}
