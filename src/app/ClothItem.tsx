import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { formatDay, plural } from '@/lib/format';
import { uriOf } from '@/lib/media';
import { back, go } from '@/lib/routes';
import { addDays, dayKey, useDayKey } from '@/lib/time';
import { RowsCard, ValueRow, tick } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { laundryValue, wornWith } from '@/features/wardrobe/logic';
import { CAT_PLURAL, WASH_DAYS, clothStats, colorName, inWash, useWardrobe } from '@/features/wardrobe/store';
import { TINT, useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, DateField, EmptyState, Grid, Header, NavBtn, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/ClothItem.dc.html */

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <View>
      <T size={26} lh={32} w={700} title em={-0.02}>{n}</T>
      <T size={14} lh={19} color="sub">{label}</T>
    </View>
  );
}

export default function ClothItem() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const items = useWardrobe((s) => s.items);
  const wears = useWardrobe((s) => s.wears);
  const fits = useWardrobe((s) => s.fits);
  const { setWash, remove, restore, wore } = useWardrobe.getState();
  const today = useDayKey();
  const { width } = useWindowDimensions();
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const [laundry, setLaundry] = useState(false);
  const [sure, setSure] = useState(false);
  const [until, setUntil] = useState(() => addDays(dayKey(), WASH_DAYS));

  const item = id ? items.find((i) => i.id === id && i.deletedAt === null) : undefined;
  // No id: the layout is already sending us to the list, so show nothing instead of flashing an error.
  if (!item && !id) return <Screen tab="stuff">{null}</Screen>;
  if (!item) {
    return (
      <Screen tab="stuff" header={<Header title="The drip" back={{ label: 'The drip', to: 'Wardrobe' }} />}>
        <EmptyState icon="shirt" title="This isn't here anymore." body="This piece is no longer in your drip." action={{ label: 'Back', onPress: () => back('Wardrobe') }} />
      </Screen>
    );
  }

  const st = clothStats(item, wears, fits);
  const wornToday = wears.some((x) => x.clothId === item.id && x.deletedAt === null && dayKey(x.at) === today);
  const washing = inWash(item, today);
  const withText = wornWith(item.id, fits, items);
  const inFits = fits.filter((f) => f.deletedAt === null && f.clothIds.includes(item.id)).length;
  const boxW = w || Math.max(width - 32, 200);
  const statLabel = `${plural(st.wears, 'wear')}, last worn ${st.lastWorn ? formatDay(dayKey(st.lastWorn), 'short') : 'never'}, ${plural(st.fitChecks, 'fit check')}`;

  const del = () => {
    remove(item.id);
    setSure(false);
    tick();
    toast(`Deleted ${item.name}.`, { action: { label: 'Undo', onPress: () => restore(item.id) }, ms: 10_000 });
    back('Wardrobe');
  };
  /** One tap logs the wear. A clean piece also offers the wash, so it is not another trip into the laundry screen. */
  const wearIt = () => {
    tick();
    wore(item.id);
    toast(`${item.name}: worn today.`, washing ? { action: { label: 'Mark clean', onPress: () => setWash(item.id, null) }, ms: 8000 } : { action: { label: 'To the wash', onPress: () => setWash(item.id, addDays(dayKey(), item.washDays ?? WASH_DAYS)) }, ms: 8000 });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / boxW));

  return (
    <Screen tab="stuff" gap={12} header={<Header title={item.name} sub={CAT_PLURAL[item.cat]} back={{ label: 'The drip', to: 'Wardrobe' }} right={<NavBtn label="Edit" onPress={() => go('ClothAdd', { id: item.id })} />} />}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ backgroundColor: TINT[0], borderRadius: 28, height: 250, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {item.photos.length ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} style={{ width: boxW, height: 250 }}>
            {item.photos.map((p, i) => <Image key={p.id} source={{ uri: uriOf(p) }} style={{ width: boxW, height: 250 }} contentFit="cover" accessibilityLabel={`${item.name}, photo ${i + 1} of ${item.photos.length}`} />)}
          </ScrollView>
        ) : (
          <ClothArt cat={item.cat} color={item.color || undefined} size={220} />
        )}
        {item.photos.length > 1 ? (
          <View style={{ position: 'absolute', bottom: 10, flexDirection: 'row', gap: 6 }} accessibilityLabel={`Photo ${page + 1} of ${item.photos.length}`} accessible>
            {item.photos.map((p, i) => <View key={p.id} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === page ? c.ink : c.line }} />)}
          </View>
        ) : null}
      </View>
      <Card>
        <View accessible accessibilityLabel={statLabel}>
          <Grid cols={3} gap={16}>
            <Stat n={String(st.wears)} label={plural(st.wears, 'wear')} />
            <Stat n={st.lastWorn ? formatDay(dayKey(st.lastWorn), 'short') : 'Never'} label="last worn" />
            <Stat n={String(st.fitChecks)} label={plural(st.fitChecks, 'fit check')} />
          </Grid>
        </View>
      </Card>
      <RowsCard>
        <ValueRow first title="Size and color" value={[item.size, colorName(item.color)].filter(Boolean).join(', ') || 'Not set'} />
        <ValueRow title="In the laundry" value={laundryValue(item, today)} onPress={() => { setUntil(item.washUntil && washing ? item.washUntil : addDays(today, item.washDays ?? WASH_DAYS)); setLaundry(true); }} chevron />
        <ValueRow title="Worn with" value={withText || 'Nothing yet'} onPress={() => go('Outfit', { piece: item.id })} chevron />
      </RowsCard>
      <Btn label="Wore it today" kind={wornToday ? 's' : 'p'} disabled={wornToday} onPress={wearIt} style={{ minHeight: 64 }} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Btn label="Fit check with it" kind="s" onPress={() => go('FitAdd', { pre: item.id })} style={{ flex: 1, minHeight: 64 }} />
        <Btn label="Delete" kind="s" onPress={() => (inFits >= 3 ? setSure(true) : del())} style={{ minHeight: 64 }} />
      </View>
      <Sheet open={laundry} onClose={() => setLaundry(false)} title="In the laundry">
        <View style={{ gap: 10 }}>
          <DateField label="Back on" value={until} onChange={setUntil} min={today} />
          <Btn label={washing ? 'Update' : 'Put in the laundry'} onPress={() => { setWash(item.id, until); setLaundry(false); }} />
          {washing ? <Btn label="Mark clean" kind="s" onPress={() => { setWash(item.id, null); setLaundry(false); }} /> : null}
        </View>
      </Sheet>
      <ConfirmSheet open={sure} title={`This piece is in ${inFits} fits. Delete anyway?`} confirmLabel="Delete" danger onConfirm={del} onCancel={() => setSure(false)} />
    </Screen>
  );
}
