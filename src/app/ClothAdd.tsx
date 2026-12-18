import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { newId } from '@/lib/id';
import { commitDraft, discardDraft, pickPhotos, removeMedia, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { back } from '@/lib/routes';
import { HeadBtn, NameField, InputRow, OptionSheet, RowsCard, Stepper, ValueRow, cameraOff, photoProblem, useDiscard } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { useClothDraft } from '@/features/wardrobe/draft';
import { SHOE_RANGE, SHOE_SYSTEMS, parseShoe, shoeSize, sizeChoices, type ShoeSystem } from '@/features/wardrobe/sizes';
import { CATS, COLORS, MORE_COLORS, SEASONS, useWardrobe, type ClothCat, type Season } from '@/features/wardrobe/store';
import { TINT, useTheme } from '@/theme';
import { Btn, Card, EmptyState, Field, Header, Labeled, Nudge, Pills, refuse, Screen, Sheet, T, type NudgeRef } from '@/ui';
import { useSharedPhotos } from '@/features/share/useShared';

/** Artboard: design/screens/ClothAdd.dc.html */

const MAX_PHOTOS = 4;

function SizeSheet({ open, cat, value, onPick, onClose }: { open: boolean; cat: ClothCat; value: string; onPick: (v: string) => void; onClose: () => void }) {
  const { c } = useTheme();
  const shoe = parseShoe(value);
  const [system, setSystem] = useState<ShoeSystem>(shoe?.system ?? 'UK');
  const [free, setFree] = useState(value);
  const choices = cat === 'Shoes' ? SHOE_RANGE[system] : sizeChoices(cat);
  const chip = (label: string, on: boolean, press: () => void, key: string) => (
    <Pressable key={key} onPress={press} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: on }}
      style={{ minWidth: 56, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T w={600} color={on ? c.onink : 'ink'}>{label}</T>
    </Pressable>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Size">
      {cat === 'Shoes' ? <View style={{ marginBottom: 10 }}><Pills options={SHOE_SYSTEMS} value={system} onChange={setSystem} /></View> : null}
      {choices ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, maxHeight: 300 }}>
          {choices.map((s) => {
            const v = cat === 'Shoes' ? shoeSize(system, s) : s;
            return chip(s, v === value, () => { onPick(v); onClose(); }, s);
          })}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Labeled label="Size"><FreeSize value={free} onChange={setFree} /></Labeled>
          <Btn label="Done" onPress={() => { onPick(free.trim()); onClose(); }} />
        </View>
      )}
      {value ? <Btn label="No size" kind="s" onPress={() => { onPick(''); onClose(); }} style={{ marginTop: 10 }} /> : null}
    </Sheet>
  );
}

function FreeSize({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  return <Field value={value} onChangeText={onChange} placeholder="Size" accessibilityLabel="Size" />;
}

export default function ClothAdd() {
  const { id, shared } = useLocalSearchParams<{ id?: string; shared?: string }>();
  const items = useWardrobe((s) => s.items);
  const editing = id ? items.find((i) => i.id === id && i.deletedAt === null) : undefined;
  if (id && !editing) {
    return (
      <Screen tab="stuff" header={<Header title="Edit piece" back={{ label: 'The drip', to: 'Wardrobe' }} />}>
        <EmptyState icon="shirt" title="This isn't here anymore." body="This piece is no longer in your drip." action={{ label: 'Back', onPress: () => back('Wardrobe') }} />
      </Screen>
    );
  }
  return <Form editing={editing} shared={shared} />;
}

function Form({ editing, shared }: { editing?: ReturnType<typeof useWardrobe.getState>['items'][number]; shared?: string }) {
  const { c } = useTheme();
  const items = useWardrobe((s) => s.items);
  const add = useWardrobe((s) => s.add);
  const update = useWardrobe((s) => s.update);
  const draft = useClothDraft.getState();
  const draftId = useRef(draft.draftId ?? newId()).current;
  const lastCat = useMemo(() => [...items].filter((i) => i.deletedAt === null).sort((a, b) => b.createdAt - a.createdAt)[0]?.cat, [items]);

  const initial = useMemo(() => ({
    name: editing?.name ?? '', cat: (editing?.cat ?? lastCat ?? 'Shirt') as ClothCat, color: editing?.color ?? '', size: editing?.size ?? '',
    count: editing?.count ?? 1, season: (editing?.season ?? 'All year') as Season, brand: editing?.brand ?? '',
    photos: editing ? editing.photos : draft.photos,
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [name, setName] = useState(initial.name);
  const [cat, setCat] = useState<ClothCat>(initial.cat);
  const [color, setColor] = useState(initial.color);
  const [size, setSize] = useState(initial.size);
  const [count, setCount] = useState(initial.count);
  const [season, setSeason] = useState<Season>(initial.season);
  const [brand, setBrand] = useState(initial.brand);
  const [photos, setPhotos] = useState<MediaRef[]>(initial.photos);
  useSharedPhotos(shared, { feature: 'wardrobe', draftId }, (refs) => setPhotos((p) => [...p, ...refs].slice(0, MAX_PHOTOS)));
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const saving = useRef(false);
  const saved = useRef(false);

  const dirty = name !== initial.name || cat !== initial.cat || color !== initial.color || size !== initial.size || count !== initial.count || season !== initial.season || brand !== initial.brand || photos.map((p) => p.id).join() !== initial.photos.map((p) => p.id).join();

  useEffect(() => () => {
    if (!saved.current && !editing) {
      void discardDraft(draftId);
      useClothDraft.getState().clear();
    }
  }, [draftId, editing]);

  const leave = () => {
    if (editing) void discardDraft(draftId);
    back(editing ? 'Wardrobe' : 'ClothPhotos');
  };
  const { ask, node } = useDiscard(dirty, 'Discard changes?', leave);

  const changeCat = (v: ClothCat) => {
    setCat(v);
    if (v === 'Shoes' !== (cat === 'Shoes') || sizeChoices(v) !== sizeChoices(cat)) setSize('');
  };

  const addPhoto = async (src: 'camera' | 'files', replace?: string) => {
    setProblem(null);
    const r = src === 'camera' ? await takePhoto({ feature: 'wardrobe', draftId }) : await pickPhotos({ feature: 'wardrobe', draftId, max: replace ? 1 : MAX_PHOTOS - photos.length });
    if (!r.ok) {
      if (r.reason === 'denied' || r.reason === 'blocked') return cameraOff();
      if (r.reason !== 'cancelled') setProblem(photoProblem(r.reason));
      return;
    }
    const got = Array.isArray(r.value) ? r.value : [r.value];
    setPhotos((p) => (replace ? p.map((x) => (x.id === replace ? got[0] : x)) : [...p, ...got].slice(0, MAX_PHOTOS)));
  };

  const save = async () => {
    if (saving.current || saved.current) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give it a name.');
      refuse(nameBox);
      setNonce((n) => n + 1);
      return;
    }
    saving.current = true;
    try {
      const committed = await commitDraft(draftId);
      const finalPhotos = photos.map((p) => committed[p.id] ?? p);
      const piece = { name: trimmed, cat, color, size, count, season, brand: brand.trim(), photos: finalPhotos };
      saved.current = true;
      useClothDraft.getState().clear();
      if (editing) {
        const gone = editing.photos.filter((o) => !finalPhotos.some((p) => p.id === o.id));
        update(editing.id, piece);
        if (gone.length) void removeMedia(gone);
        back('Wardrobe');
        return;
      }
      const newPiece = add(piece);
      router.dismissTo('/Wardrobe');
      router.push({ pathname: '/ClothItem', params: { id: newPiece } });
    } finally {
      saving.current = false;
    }
  };

  const caption = photos.length === 0 ? 'No photo yet' : photos.length === 1 ? '1 photo' : `${photos.length} photos`;
  const sizeLabel = size || 'Add';

  return (
    <Screen gap={10} header={<Header title={editing ? 'Edit piece' : 'New piece'} sub={editing ? undefined : 'Step 2 of 2'} back={{ label: editing ? 'Cancel' : 'Back', to: editing ? 'ClothItem' : 'ClothPhotos' }} onBack={ask} right={<HeadBtn label="Save" onPress={save} />} />}>
      <Card pad={12}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {photos.length === 0 ? (
            <View style={{ width: 96, height: 96, borderRadius: 16, backgroundColor: TINT[0], alignItems: 'center', justifyContent: 'center' }}>
              <ClothArt cat={cat} color={color || undefined} size={76} />
            </View>
          ) : photos.map((p, i) => (
            <Pressable key={p.id} onPress={() => void addPhoto('files', p.id)} onLongPress={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}
              accessibilityRole="button" accessibilityLabel={`Photo ${i + 1} of ${photos.length}. Tap to replace, long press to remove`}
              accessibilityActions={[{ name: 'delete', label: 'Remove photo' }]} onAccessibilityAction={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}
              style={{ width: 72, height: 72, borderRadius: 14, overflow: 'hidden', backgroundColor: TINT[i % TINT.length] }}>
              <Image source={{ uri: uriOf(p) }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="" />
            </Pressable>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <Pressable onPress={() => void addPhoto('files')} accessibilityRole="button" accessibilityLabel="Add photo"
              style={{ width: 72, height: 72, borderRadius: 14, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
              <T size={28} lh={32} color="sub">+</T>
            </Pressable>
          ) : null}
        </View>
        <T size={15} color="sub" style={{ marginTop: 8 }}>{caption}</T>
        {problem ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{problem}</T> : null}
      </Card>
      <Nudge ref={nameBox}><NameField label="Name" value={name} onChangeText={(s) => { setName(s); if (error) setError(null); }} placeholder="Name" error={error} focusNonce={nonce} /></Nudge>
      <Labeled label="Type">
        <Pills options={CATS} value={cat} onChange={changeCat} wrap />
      </Labeled>
      <Labeled label="Color">
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {COLORS.map((k) => {
            const on = k.hex === color;
            return (
              <Pressable key={k.hex} onPress={() => setColor(on ? '' : k.hex)} accessibilityRole="radio" accessibilityLabel={k.name} accessibilityState={{ selected: on }}
                style={{ width: 44, height: 44, marginHorizontal: -5, marginVertical: -5, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: k.hex, borderWidth: on ? 0 : 1, borderColor: 'rgba(0,0,0,0.15)' }} />
                </View>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setMoreOpen(true)} accessibilityRole="button" accessibilityLabel="More colors"
            style={{ minWidth: 44, height: 44, marginVertical: -5, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}>
            <T size={15} w={600} color="tint">More</T>
          </Pressable>
        </View>
      </Labeled>
      <RowsCard>
        <ValueRow first title="Size" value={sizeLabel} onPress={() => setSizeOpen(true)} chevron />
        <ValueRow title="How many">
          <Stepper value={count} onChange={setCount} min={1} max={99} label="how many" />
        </ValueRow>
        <InputRow title="Brand" value={brand} onChangeText={setBrand} placeholder="Add" />
      </RowsCard>
      <Labeled label="Season">
        <Pills options={SEASONS} value={season} onChange={setSeason} wrap />
      </Labeled>
      <SizeSheet open={sizeOpen} cat={cat} value={size} onPick={setSize} onClose={() => setSizeOpen(false)} />
      <OptionSheet open={moreOpen} title="Color" options={MORE_COLORS.map((k) => ({ value: k.hex, label: k.name }))} value={color || null} onPick={setColor} onClose={() => setMoreOpen(false)} />
      {node}
      <Btn label="Save piece" onPress={() => void save()} />
    </Screen>
  );
}
