import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { back, go } from '@/lib/routes';
import { dayMonShort } from '@/features/stash/dates';
import { BtnRow, RowsCard, ValueRow, tick } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { CAT_PLURAL, colorName, inWash, useWardrobe, wornWith } from '@/features/wardrobe/store';
import { TINT } from '@/theme';
import { Btn, Card, Grid, Header, NavBtn, Note, Screen, T } from '@/ui';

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
  const { id } = useLocalSearchParams<{ id?: string }>();
  const items = useWardrobe((s) => s.items);
  const fits = useWardrobe((s) => s.fits);
  const setWash = useWardrobe((s) => s.setWash);
  const remove = useWardrobe((s) => s.remove);
  const [sure, setSure] = useState(false);
  const [w, setW] = useState(0);

  // Opened without an id (from a ping or the canvas link): show the newest piece.
  const item = items.find((i) => i.id === id) ?? (id ? undefined : [...items].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1))[0]);

  if (!item) {
    return (
      <Screen tab="stuff" header={<Header title="Gone" back={{ label: 'The drip', to: 'Wardrobe' }} />}>
        <Note>This piece is no longer in your drip.</Note>
      </Screen>
    );
  }

  const washing = inWash(item);
  const withText = wornWith(item.id, fits, items);
  const del = () => {
    if (!sure) return setSure(true);
    tick();
    remove(item.id);
    back('Wardrobe');
  };

  return (
    <Screen tab="stuff" gap={12} header={<Header title={item.name} sub={CAT_PLURAL[item.cat]} back={{ label: 'The drip', to: 'Wardrobe' }} right={<NavBtn label="Edit" onPress={() => go('ClothAdd', { id: item.id })} />} />}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ backgroundColor: TINT[0], borderRadius: 28, height: 250, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {item.photos.length && w ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: w, height: 250 }}>
            {item.photos.map((p) => <Image key={p} source={{ uri: p }} style={{ width: w, height: 250 }} contentFit="cover" accessibilityLabel={item.name} />)}
          </ScrollView>
        ) : (
          <ClothArt cat={item.cat} color={item.color} size={220} />
        )}
      </View>
      <Card>
        <Grid cols={3} gap={16}>
          <Stat n={String(item.wears)} label={item.wears === 1 ? 'wear' : 'wears'} />
          <Stat n={item.lastWorn ? dayMonShort(item.lastWorn) : 'Never'} label="last worn" />
          <Stat n={String(item.fitChecks)} label={item.fitChecks === 1 ? 'fit check' : 'fit checks'} />
        </Grid>
      </Card>
      <RowsCard>
        <ValueRow first title="Size and color" value={[item.size, colorName(item.color)].filter(Boolean).join(', ')} />
        <ValueRow title="In the laundry" value={washing ? 'Yes' : 'No'} onPress={() => { tick(); setWash(item.id, !washing); }} />
        <ValueRow title="Worn with" value={withText || 'Nothing yet'} onPress={() => go('Outfit')} chevron />
      </RowsCard>
      <BtnRow>
        <Btn label="Fit check with it" onPress={() => go('FitAdd', { pre: item.id })} style={{ flex: 1, minHeight: 64 }} />
        <Btn label={sure ? 'Tap to delete' : 'Delete'} kind="s" onPress={del} style={{ minHeight: 64 }} />
      </BtnRow>
    </Screen>
  );
}
