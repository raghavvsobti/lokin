import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { go } from '@/lib/routes';
import { relDay } from '@/features/stash/dates';
import { BtnRow, shareText, tick } from '@/features/stash/parts';
import { ClothPic } from '@/features/wardrobe/art';
import { CAT_PLURAL, TILE_ORDER, inWash, pieces, useWardrobe, wardrobeText, type ClothCat } from '@/features/wardrobe/store';
import { useTheme } from '@/theme';
import { Btn, Grid, Group, Header, Icon, IconBtn, Screen, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Wardrobe.dc.html */

const shirtIcon = <Icon name="shirt" size={22} />;

export default function Wardrobe() {
  const { c } = useTheme();
  const items = useWardrobe((s) => s.items);
  const fits = useWardrobe((s) => s.fits);
  const [cat, setCat] = useState<ClothCat | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const tiles = TILE_ORDER.filter((k) => k !== 'Other' || items.some((i) => i.cat === 'Other'));
  const wash = items.filter((i) => inWash(i)).length;
  const newest = [...items].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1))[0];
  const listed = cat ? items.filter((i) => i.cat === cat) : newest ? [newest] : [];

  const copy = async () => {
    await Clipboard.setStringAsync(wardrobeText(items, fits));
    tick();
    setCopied(true);
  };

  const rows: RowSpec[] = [
    ...listed.map((i) => ({ key: i.id, lead: shirtIcon, title: i.name, sub: cat ? (inWash(i) ? 'In the wash' : `${i.size}${i.count > 1 ? `, ${i.count} of them` : ''}`) : `Added ${relDay(i.addedAt)}`, onPress: () => go('ClothItem', { id: i.id }), to: 'ClothItem' })),
    { key: 'fit', lead: shirtIcon, title: 'Fit check', trail: wash ? `${wash} in the wash` : 'All clean', to: 'Outfit' },
  ];

  return (
    <Screen tab="stuff" header={<Header title="The drip" sub={`${pieces(items)} pieces`} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" to="ClothPhotos" />} />}>
      <Grid cols={2} gap={12}>
        {tiles.map((k) => {
          const list = items.filter((i) => i.cat === k);
          const withPhoto = list.find((i) => i.photos.length);
          const on = cat === k;
          return (
            <Pressable key={k} onPress={() => setCat(on ? null : k)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${CAT_PLURAL[k]}, ${pieces(list)}`}
              style={{ backgroundColor: c.card, borderRadius: 22, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 14, borderWidth: 2, borderColor: on ? c.tint : 'transparent', margin: -2 }}>
              <View style={{ alignItems: 'center', marginBottom: 8 }}>
                <ClothPic cat={k} photo={withPhoto?.photos[0]} box={104} art={104} bg="transparent" />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T w={600} lh={22}>{CAT_PLURAL[k]}</T>
                <T lh={22} color="sub">{String(pieces(list))}</T>
              </View>
            </Pressable>
          );
        })}
      </Grid>
      <BtnRow>
        <Btn label={copied ? 'Copied' : 'Copy for AI'} onPress={copy} style={{ flex: 1 }} />
        <Btn label="Export" kind="s" onPress={() => shareText('The drip', wardrobeText(items, fits))} style={{ flex: 1 }} />
      </BtnRow>
      <Group rows={rows} />
    </Screen>
  );
}
