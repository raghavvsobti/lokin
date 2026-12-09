import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { clock, dayMonth } from '@/features/glow/dates';
import { EditRow, RowsCard, SquareCheck } from '@/features/glow/parts';
import { caffeine, cupName, DRINKS, MILKS, placeShort, SIZES, SUGARS, useSips, WHERES, type Drink, type Milk, type Size, type Sugar, type Where } from '@/features/sips/store';
import { parseTime } from '@/lib/notify';
import { back } from '@/lib/routes';
import { Card, Chips, Header, Labeled, NavBtn, Note, Pills, Row, Screen, T } from '@/ui';

/** Artboard: design/screens/SipAdd.dc.html. `usual` prefills from one of your usuals. */

type Form = { drink: Drink; size: Size; milk: Milk; sugar: Sugar; where: Where; place: string; price: string; time: string; usual: boolean };

export default function SipAdd() {
  const { usual } = useLocalSearchParams<{ usual?: string }>();
  const s = useSips();
  const [f, setF] = useState<Form>(() => {
    const u = s.usuals.find((x) => x.id === usual);
    const last = [...s.cups].sort((a, b) => b.at - a.at)[0];
    const from = u ?? last;
    return {
      drink: from?.drink ?? 'Flat white', size: from?.size ?? 'Medium', milk: from?.milk ?? 'Oat', sugar: from?.sugar ?? 'None',
      where: from?.where ?? 'Cafe', place: from?.place ?? '', price: from?.price != null ? String(from.price) : '', time: clock(new Date()), usual: !u,
    };
  });
  const up = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const mg = caffeine(f.drink, f.size);
  const now = new Date();

  const save = () => {
    const { hour, minute } = parseTime(f.time);
    const at = new Date();
    at.setHours(hour, minute, 0, 0);
    const u = s.usuals.find((x) => x.id === usual);
    const name = u && u.drink === f.drink && u.milk === f.milk ? u.name : cupName(f.drink, f.milk);
    const place = f.where === 'Cafe' ? f.place.trim() : '';
    const price = f.price ? parseInt(f.price, 10) : null;
    const cup = { name, drink: f.drink, size: f.size, milk: f.milk, sugar: f.sugar, where: f.where, place, price };
    s.add({ ...cup, at: Math.min(at.getTime(), Date.now()) });
    if (f.usual) s.addUsual({ ...cup, note: `${placeShort(cup)}${price != null ? `. Usually ₹${price}` : ''}` });
    back('Sips');
  };

  return (
    <Screen gap={12}
      header={<Header title="Log a cup" sub={`Today, ${dayMonth(now)}. ${clock(now)}`} back={{ label: 'Cancel', to: 'Sips' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Labeled label="What are you sipping">
        <Chips single options={DRINKS} values={[f.drink]} onToggle={(drink) => up({ drink })} />
      </Labeled>
      <Labeled label="Size"><Pills options={SIZES} value={f.size} onChange={(size) => up({ size })} /></Labeled>
      <Labeled label="Milk"><Pills options={MILKS} value={f.milk} onChange={(milk) => up({ milk })} /></Labeled>
      <Labeled label="Sugar"><Pills options={SUGARS} value={f.sugar} onChange={(sugar) => up({ sugar })} /></Labeled>
      <Labeled label="Where"><Pills options={WHERES} value={f.where} onChange={(where) => up({ where })} /></Labeled>
      <RowsCard>
        {f.where === 'Cafe' ? <EditRow first title="Cafe" value={f.place} onChangeText={(place) => up({ place })} placeholder="Blue Tokai, HSR Layout" /> : null}
        <EditRow first={f.where !== 'Cafe'} title="Paid" sub="Kept as a record" value={f.price} prefix="₹" onChangeText={(v) => up({ price: v.replace(/[^0-9]/g, '') })} placeholder="₹0" keyboardType="number-pad" />
        <EditRow title="Time" value={f.time} onChangeText={(time) => up({ time })} placeholder="4:10 pm" />
        <Row title="Caffeine" sub="Estimated from drink and size" trail={`${mg} mg`} />
      </RowsCard>
      <Card padH={16} padV={6}>
        <Pressable onPress={() => up({ usual: !f.usual })} accessibilityRole="checkbox" accessibilityState={{ checked: f.usual }}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ flex: 1 }}>Save as a usual</T>
          <SquareCheck on={f.usual} />
        </Pressable>
      </Card>
      <Note>Pick a usual next time and it logs in one tap.</Note>
    </Screen>
  );
}
