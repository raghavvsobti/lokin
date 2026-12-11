import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';

import { newId } from '@/lib/id';
import { discardDraft, pickPhotos, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { back, go } from '@/lib/routes';
import { formatDay } from '@/lib/format';
import { dayKey } from '@/lib/time';
import { BtnRow, HeadBtn, PickTile, cameraOff, photoProblem, tick, useDiscard } from '@/features/stash/parts';
import { useClothDraft } from '@/features/wardrobe/draft';
import { TINT, useTheme } from '@/theme';
import { Btn, Grid, Header, Icon, Note, Screen, Section, T } from '@/ui';
import { Pressable } from 'react-native';

/** Artboard: design/screens/ClothPhotos.dc.html */

const MAX = 4;

export default function ClothPhotos() {
  const { c } = useTheme();
  const draftId = useRef(newId()).current;
  const handedOff = useRef(false);
  const [tiles, setTiles] = useState<MediaRef[]>([]);
  const [on, setOn] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (!handedOff.current) void discardDraft(draftId);
  }, [draftId]);
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 2000);
    return () => clearTimeout(t);
  }, [msg]);

  const leave = () => {
    void discardDraft(draftId);
    back('Wardrobe');
  };
  const { ask, node } = useDiscard(tiles.length > 0, 'Discard these photos?', leave);

  const toggle = (id: string) => {
    tick();
    if (on.includes(id)) return setOn(on.filter((x) => x !== id));
    if (on.length >= MAX) return setMsg('4 is the max');
    setOn([...on, id]);
  };

  const add = (refs: MediaRef[]) => {
    setTiles((t) => [...refs, ...t]);
    setOn((o) => [...refs.map((r) => r.id), ...o].slice(0, MAX));
  };

  const camera = async () => {
    setError(null);
    const r = await takePhoto({ feature: 'wardrobe', draftId });
    if (r.ok) return add([r.value]);
    if (r.reason === 'denied' || r.reason === 'blocked') return cameraOff();
    if (r.reason !== 'cancelled') setError(photoProblem(r.reason));
  };
  const files = async () => {
    setError(null);
    const r = await pickPhotos({ feature: 'wardrobe', draftId, max: MAX });
    if (r.ok) return add(r.value);
    if (r.reason !== 'cancelled') setError(photoProblem(r.reason));
  };

  const next = () => {
    const picked = on.map((id) => tiles.find((t) => t.id === id)).filter((t): t is MediaRef => !!t);
    handedOff.current = true;
    useClothDraft.getState().set(draftId, picked);
    go('ClothAdd');
  };

  const sub = `Step 1 of 2. ${on.length ? `${on.length} selected` : 'Pick a photo'}`;
  return (
    <Screen gap={14} header={<Header title="Add to the drip" sub={msg ?? sub} back={{ label: 'Cancel', to: 'Wardrobe' }} onBack={ask} right={<HeadBtn label="Next" onPress={next} disabled={!on.length} />} />}>
      <BtnRow>
        <Pressable onPress={camera} accessibilityRole="button" accessibilityLabel="Take photo"
          style={({ pressed }) => ({ flex: 1, minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: pressed ? 0.75 : 1 })}>
          <Icon name="plus" size={20} color={c.onink} />
          <T w={600} lh={20} color={c.onink}>Take photo</T>
        </Pressable>
        <Btn label="Files" kind="s" onPress={files} style={{ flex: 1 }} />
      </BtnRow>
      {error ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{error}</T> : null}
      {tiles.length ? <Section title="Your photos" /> : null}
      <Grid cols={3} gap={8}>
        {tiles.map((t, i) => (
          <PickTile key={t.id} on={on.includes(t.id)} order={on.indexOf(t.id) + 1} of={MAX} onPress={() => toggle(t.id)} label={`Photo ${i + 1}, ${formatDay(dayKey(t.createdAt), 'short')}`} bg={TINT[i % TINT.length]}>
            <Image source={{ uri: uriOf(t) }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="" />
          </PickTile>
        ))}
      </Grid>
      <Note>Pick up to 4 photos of one piece. Plain wall, good light.</Note>
      {on.length ? <Btn label={`Next with ${on.length === 1 ? '1 photo' : `${on.length} photos`}`} onPress={next} /> : <Btn label="Skip the photo" kind="s" onPress={next} />}
      {node}
    </Screen>
  );
}
