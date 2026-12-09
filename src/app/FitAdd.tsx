import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { dayMonth } from '@/features/stash/dates';
import { PickTile, RowsCard, ValueRow, cycle, pickPhotos, takePhoto, tick } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { OCCASIONS, RATINGS, inWash, useWardrobe, type Cloth } from '@/features/wardrobe/store';
import { TINT } from '@/theme';
import { Btn, Grid, Header, Labeled, NavBtn, Pills, Screen } from '@/ui';

/** Artboard: design/screens/FitAdd.dc.html */

type Occasion = (typeof OCCASIONS)[number];

export default function FitAdd() {
  const { pre } = useLocalSearchParams<{ pre?: string }>();
  const items = useWardrobe((s) => s.items);
  const lastFit = useWardrobe((s) => s.fits[0]);
  const logFit = useWardrobe((s) => s.logFit);

  const clean = useMemo(() => items.filter((i) => !inWash(i) || i.id === pre), [items, pre]);
  const [on, setOn] = useState<string[]>(() => (pre ? [pre] : (lastFit?.items ?? []).filter((id) => clean.some((i) => i.id === id))));
  /** Picked pieces first, then the rest, so the grid starts with what you wear. */
  const [order] = useState(() => [...on.map((id) => clean.find((i) => i.id === id)).filter((x): x is Cloth => !!x), ...clean.filter((i) => !on.includes(i.id))]);
  const [occ, setOcc] = useState<Occasion>('Office');
  const [wash, setWash] = useState(true);
  const [rating, setRating] = useState<string>(RATINGS[0]);
  const [photo, setPhoto] = useState<string>();

  const picked = on.map((id) => items.find((i) => i.id === id)).filter((x): x is Cloth => !!x);
  const shown = (picked.filter((p) => p.cat !== 'Shoes').length ? picked.filter((p) => p.cat !== 'Shoes') : picked).slice(0, 2);

  const toggle = (id: string) => {
    tick();
    setOn((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  };

  const save = () => {
    if (!on.length) return;
    logFit({ place: occ, items: on, photo, rating, wash });
    router.dismissTo('/Outfit');
  };

  return (
    <Screen gap={10} header={<Header title="Fit check" sub={`Today, ${dayMonth(new Date().toISOString())}`} back={{ label: 'Cancel', to: 'Outfit' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <View style={{ backgroundColor: TINT[4], borderRadius: 28, height: 236, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" accessibilityLabel="Your fit" />
        ) : (
          <View style={{ alignItems: 'center' }}>
            {shown.map((p, i) => (
              <View key={p.id} style={{ marginTop: i ? -28 : 0 }}><ClothArt cat={p.cat} color={p.color} size={110} /></View>
            ))}
          </View>
        )}
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', gap: 8 }}>
          <Btn label="Retake" bg="#ffffff" color="#1d1d1f" onPress={async () => { const u = await takePhoto(); if (u) setPhoto(u); }} style={{ flex: 1 }} />
          <Btn label="Choose photo" bg="#ffffff" color="#1d1d1f" onPress={async () => { const [u] = await pickPhotos(1); if (u) setPhoto(u); }} style={{ flex: 1 }} />
        </View>
      </View>
      <Labeled label={`What you're wearing. ${on.length} tagged`}>
        <Grid cols={4} gap={8}>
          {order.map((p, i) => (
            <PickTile key={p.id} on={on.includes(p.id)} onPress={() => toggle(p.id)} label={p.name} bg={TINT[i % TINT.length]}>
              {p.photos[0] ? <Image source={{ uri: p.photos[0] }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <ClothArt cat={p.cat} color={p.color} size={54} />}
            </PickTile>
          ))}
        </Grid>
      </Labeled>
      <Labeled label="Where to">
        <Pills options={OCCASIONS} value={occ} onChange={setOcc} />
      </Labeled>
      <RowsCard>
        <ValueRow first title="Send worn pieces to the wash" value={wash ? 'On' : 'Off'} onPress={() => setWash(!wash)} />
        <ValueRow title="Rate the fit" value={rating} onPress={() => setRating(cycle(RATINGS, rating as (typeof RATINGS)[number]))} />
      </RowsCard>
    </Screen>
  );
}
