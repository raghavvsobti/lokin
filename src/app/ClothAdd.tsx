import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { back } from '@/lib/routes';
import { InputRow, NameField, RowsCard, ValueRow, cycle, pickPhotos } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { CATS, COLORS, SEASONS, SHOE_SIZES, SIZES, useWardrobe, type ClothCat, type DraftPhoto } from '@/features/wardrobe/store';
import { TINT, useTheme } from '@/theme';
import { Btn, Card, Header, Labeled, NavBtn, Pills, Screen, T } from '@/ui';

/** Artboard: design/screens/ClothAdd.dc.html */

/** What a sample drawing most likely is, to fill the form in. */
const GUESS: Record<ClothCat, { name: string; color: string }> = {
  Jacket: { name: 'Navy bomber jacket', color: '#34435a' },
  Shirt: { name: 'White shirt', color: '#f4efe6' },
  Jeans: { name: 'Blue jeans', color: '#51688a' },
  Shoes: { name: 'White sneakers', color: '#fafafa' },
  Other: { name: '', color: '#1d1d1f' },
};

const COUNTS = [1, 2, 3, 4, 5, 6] as const;

export default function ClothAdd() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = useWardrobe((s) => (id ? s.items.find((i) => i.id === id) : undefined));
  const draft = useWardrobe((s) => s.draft);
  const add = useWardrobe((s) => s.add);
  const update = useWardrobe((s) => s.update);

  const firstSample = draft.find((d) => d.sample)?.sample;
  const guess = firstSample ? GUESS[firstSample.cat] : undefined;

  const [photos, setPhotos] = useState<DraftPhoto[]>(() => (editing ? editing.photos.map((uri) => ({ uri })) : draft));
  const [name, setName] = useState(editing?.name ?? guess?.name ?? '');
  const [cat, setCat] = useState<ClothCat>(editing?.cat ?? firstSample?.cat ?? 'Jacket');
  const [color, setColor] = useState(editing?.color ?? guess?.color ?? COLORS[0].hex);
  const [size, setSize] = useState(editing?.size ?? (cat === 'Shoes' ? '9' : 'M'));
  const [count, setCount] = useState(editing?.count ?? 1);
  const [season, setSeason] = useState(editing?.season ?? (cat === 'Jacket' ? 'Winter' : 'All year'));
  const [brand, setBrand] = useState(editing?.brand ?? '');

  const sizes: readonly string[] = cat === 'Shoes' ? SHOE_SIZES : SIZES;
  const real = photos.filter((p) => p.uri).map((p) => p.uri!);
  const hasSample = photos.some((p) => p.sample);

  const save = () => {
    const piece = { name: name.trim() || guess?.name || `New ${cat.toLowerCase()}`, cat, color, size, count, season, brand: brand.trim(), photos: real };
    if (editing) {
      update(editing.id, piece);
      back('Wardrobe');
      return;
    }
    const newId = add(piece);
    useWardrobe.getState().setDraft([]);
    // Save opens the new piece; its back link returns to the drip.
    router.dismissTo('/Wardrobe');
    router.push({ pathname: '/ClothItem', params: { id: newId } });
  };

  const changePhotos = async () => {
    const uris = await pickPhotos(4);
    if (uris.length) setPhotos(uris.map((uri) => ({ uri })));
  };

  return (
    <Screen gap={10} header={<Header title={editing ? 'Edit piece' : 'New piece'} sub={editing ? undefined : 'Step 2 of 2'} back={{ label: 'Back', to: 'ClothPhotos' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Card pad={12}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {photos.slice(0, 2).map((p, i) => (
            <View key={i} style={{ width: 96, height: 96, borderRadius: 16, overflow: 'hidden', backgroundColor: p.sample?.tint ?? TINT[i === 0 ? 0 : 5], alignItems: 'center', justifyContent: 'center' }}>
              {p.uri ? <Image source={{ uri: p.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <ClothArt cat={p.sample?.cat ?? cat} color={color} size={76} />}
            </View>
          ))}
          {!photos.length ? (
            <View style={{ width: 96, height: 96, borderRadius: 16, backgroundColor: TINT[0], alignItems: 'center', justifyContent: 'center' }}>
              <ClothArt cat={cat} color={color} size={76} />
            </View>
          ) : null}
          <View style={{ flex: 1, alignItems: 'flex-end', gap: 6 }}>
            <T size={15} color="sub" style={{ textAlign: 'right' }}>{hasSample || !photos.length ? 'Background removed' : photos.length > 2 ? `${photos.length} photos` : 'Your photos'}</T>
            <Btn label="Edit" kind="s" onPress={changePhotos} />
          </View>
        </View>
      </Card>
      <NameField label="Name" value={name} onChangeText={setName} placeholder="Navy bomber jacket" />
      <Labeled label="Type">
        <Pills options={CATS} value={cat} onChange={(v) => { setCat(v); setSize(v === 'Shoes' ? '9' : 'M'); }} />
      </Labeled>
      <Labeled label="Color">
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {COLORS.map((k) => {
            const on = k.hex === color;
            return (
              <Pressable key={k.hex} onPress={() => setColor(k.hex)} accessibilityRole="radio" accessibilityLabel={k.name} accessibilityState={{ selected: on }}
                style={{ width: 44, height: 44, marginHorizontal: -5, marginVertical: -5, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: k.hex, borderWidth: on ? 0 : 1, borderColor: 'rgba(0,0,0,0.15)' }} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </Labeled>
      <RowsCard>
        <ValueRow first title="Size" value={size} onPress={() => setSize(cycle(sizes, sizes.includes(size) ? size : sizes[0]))} />
        <ValueRow title="How many" value={String(count)} onPress={() => setCount(cycle(COUNTS, count as (typeof COUNTS)[number]))} />
        <ValueRow title="Season" value={season} onPress={() => setSeason(cycle(SEASONS, season as (typeof SEASONS)[number]))} />
        <InputRow title="Brand" value={brand} onChangeText={setBrand} placeholder="Add" />
      </RowsCard>
    </Screen>
  );
}
