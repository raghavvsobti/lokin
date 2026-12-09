import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { go } from '@/lib/routes';
import { BtnRow, PickTile, pickPhotos, takePhoto, tick } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { useWardrobe, type ClothCat, type DraftPhoto } from '@/features/wardrobe/store';
import { TINT, useTheme } from '@/theme';
import { Btn, Grid, Header, Icon, NavBtn, Note, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/ClothPhotos.dc.html */

const MAX = 4;
const SAMPLE_CATS: ClothCat[] = ['Jacket', 'Shoes', 'Jeans', 'Shirt', 'Shirt', 'Jacket', 'Shoes', 'Jeans', 'Shirt'];

type Tile = { key: string; photo?: string; cat?: ClothCat; tint: string };

const samples: Tile[] = SAMPLE_CATS.map((cat, i) => ({ key: `s${i}`, cat, tint: TINT[i % TINT.length] }));

export default function ClothPhotos() {
  const { c } = useTheme();
  const setDraft = useWardrobe((s) => s.setDraft);
  const [mine, setMine] = useState<Tile[]>([]);
  const [on, setOn] = useState<string[]>(['s0', 's5']);

  const tiles = [...mine, ...samples];

  const toggle = (k: string) => {
    tick();
    setOn((o) => (o.includes(k) ? o.filter((x) => x !== k) : o.length >= MAX ? [...o.slice(1), k] : [...o, k]));
  };

  /** New photos join the grid at the front, already picked. */
  const addPhotos = (uris: string[]) => {
    if (!uris.length) return;
    const added = uris.map((u, i) => ({ key: `p${Date.now()}${i}`, photo: u, tint: TINT[(mine.length + i) % TINT.length] }));
    setMine((m) => [...added, ...m]);
    setOn((o) => [...added.map((a) => a.key), ...o.filter((k) => !k.startsWith('s'))].slice(0, MAX));
  };

  const next = () => {
    const picked: DraftPhoto[] = on
      .map((k) => tiles.find((t) => t.key === k))
      .filter((t): t is Tile => !!t)
      .map((t) => (t.photo ? { uri: t.photo } : { sample: { cat: t.cat!, tint: t.tint } }));
    if (!picked.length) return;
    setDraft(picked);
    go('ClothAdd');
  };

  return (
    <Screen gap={14} header={<Header title="Add to the drip" sub={`Step 1 of 2. ${on.length ? `${on.length} selected` : 'Pick photos'}`} back={{ label: 'Cancel', to: 'Wardrobe' }} right={<NavBtn label="Next" onPress={next} />} />}>
      <BtnRow>
        <Pressable onPress={async () => { const u = await takePhoto(); if (u) addPhotos([u]); }} accessibilityRole="button"
          style={({ pressed }) => ({ flex: 1, minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: pressed ? 0.75 : 1 })}>
          <Icon name="plus" size={20} color={c.onink} />
          <T w={600} lh={20} color={c.onink}>Take photo</T>
        </Pressable>
        <Btn label="Files" kind="s" onPress={async () => addPhotos(await pickPhotos(MAX))} style={{ flex: 1 }} />
      </BtnRow>
      <Section title="Recent photos" />
      <Grid cols={3} gap={8}>
        {tiles.map((t, i) => (
          <PickTile key={t.key} on={on.includes(t.key)} onPress={() => toggle(t.key)} label={`Photo ${i + 1}`} bg={t.tint}>
            {t.photo ? <Image source={{ uri: t.photo }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <ClothArt cat={t.cat!} size={80} />}
          </PickTile>
        ))}
      </Grid>
      <Note>Pick up to 4 photos of one piece. Plain wall, good light. lokin cuts out the background. Sample photos.</Note>
    </Screen>
  );
}
