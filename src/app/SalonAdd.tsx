import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { dayMonth, daysBetween, fromKey } from '@/features/glow/dates';
import { CycleRow, EditRow, RowsCard, TileTag } from '@/features/glow/parts';
import { pickPhoto } from '@/features/glow/photo';
import { newVisit, RATINGS, SERVICES, useSalon, type Visit } from '@/features/salon/store';
import { AddTile, Card, Chips, Field, Header, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/SalonAdd.dc.html. Doubles as the edit screen (`id`). */

const TILES: [keyof Visit['photos'], string][] = [['before', 'Before'], ['after', 'After'], ['ref', 'Reference']];

export default function SalonAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const visits = useSalon((s) => s.visits);
  const save = useSalon((s) => s.save);
  const existing = visits.find((v) => v.id === id);
  const [v, setV] = useState<Visit>(() => existing ?? newVisit(visits[0]));
  const [who, setWho] = useState([v.place, v.barber].filter(Boolean).join(', '));
  const [price, setPrice] = useState(v.price != null ? String(v.price) : '');
  const [weeks, setWeeks] = useState(String(v.every));
  const up = (p: Partial<Visit>) => setV((x) => ({ ...x, ...p }));
  const date = fromKey(v.date);
  const isToday = daysBetween(date, new Date()) === 0;

  const toggle = (s: string) => up({ services: v.services.includes(s) ? v.services.filter((x) => x !== s) : [...v.services, s] });
  const photo = async (k: keyof Visit['photos']) => {
    const uri = await pickPhoto([3, 4]);
    if (uri) up({ photos: { ...v.photos, [k]: uri } });
  };

  const onSave = () => {
    const [place, ...rest] = who.split(',').map((x) => x.trim());
    const out: Visit = { ...v, place: place ?? '', barber: rest.join(', '), price: price ? parseInt(price, 10) : null, every: Math.max(1, Math.min(26, parseInt(weeks, 10) || 4)) };
    save(out);
    router.replace({ pathname: '/SalonVisit', params: { id: out.id } } as never);
  };

  return (
    <Screen gap={12}
      header={<Header title={existing ? 'Edit visit' : 'Log a visit'} sub={isToday ? `Today, ${dayMonth(date)}` : dayMonth(date)} back={{ label: 'Cancel', to: 'Salon' }} right={<NavBtn label="Save" onPress={onSave} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {TILES.map(([k, label]) => {
          const uri = v.photos[k];
          return uri ? (
            <Pressable key={k} onPress={() => photo(k)} accessibilityRole="button" accessibilityLabel={`${label} photo, tap to replace`}
              style={{ flex: 1, height: 96, borderRadius: 16, overflow: 'hidden' }}>
              <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" />
              <TileTag label={label} inset={6} />
            </Pressable>
          ) : <AddTile key={k} label={label} onPress={() => photo(k)} />;
        })}
      </View>
      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>What you got. {v.services.length} picked</T>
        <Chips options={SERVICES} values={v.services} onToggle={toggle} />
      </Card>
      <Card padH={20} padV={16}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Exactly what was done</T>
        <Field value={v.exact} onChangeText={(exact) => up({ exact })} multiline size={19} lh={32} placeholder="Low skin fade, No. 2 above. Scissor top, pushed back." accessibilityLabel="Exactly what was done" style={{ minHeight: 64 }} />
      </Card>
      <RowsCard>
        <EditRow first title="Place and barber" value={who} onChangeText={setWho} placeholder="Kut Kings, Imran" />
        <EditRow title="Paid" value={price} prefix="₹" onChangeText={(s) => setPrice(s.replace(/[^0-9]/g, ''))} placeholder="₹0" keyboardType="number-pad" />
        <EditRow title="Next visit in" value={weeks} suffix={weeks === '1' ? ' week' : ' weeks'} onChangeText={(s) => setWeeks(s.replace(/[^0-9]/g, ''))} placeholder="4" keyboardType="number-pad" />
        <CycleRow title="Rating" value={v.rating || 'Not rated'} onPress={() => up({ rating: RATINGS[(RATINGS.indexOf(v.rating as (typeof RATINGS)[number]) + 1) % RATINGS.length] })} />
        <EditRow title="Products used" value={v.products} onChangeText={(products) => up({ products })} placeholder="Matte clay" />
      </RowsCard>
    </Screen>
  );
}
