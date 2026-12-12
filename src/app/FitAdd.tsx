import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatDay } from '@/lib/format';
import { newId } from '@/lib/id';
import { commitDraft, discardDraft, pickPhotos, removeMedia, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { back } from '@/lib/routes';
import { addDays, atMin, dayKey, minOf, now, type Day } from '@/lib/time';
import { HeadBtn, PickTile, RowsCard, SwitchRow, cameraOff, photoProblem, tick, useDiscard } from '@/features/stash/parts';
import { ClothArt } from '@/features/wardrobe/art';
import { OCCASIONS, RATINGS, inWash, sortedFits, useWardrobe, type Cloth, type Rating } from '@/features/wardrobe/store';
import { TINT, useTheme } from '@/theme';
import { Btn, DateField, EmptyState, Field, Grid, Header, Labeled, Pills, Screen, T, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/FitAdd.dc.html */

const OTHER = 'Other';
const WASH_BY_DEFAULT = new Set(['Shirt', 'Other']);

export default function FitAdd() {
  const { c } = useTheme();
  const { pre, fit: fitId } = useLocalSearchParams<{ pre?: string; fit?: string }>();
  const all = useWardrobe((s) => s.items);
  const allFits = useWardrobe((s) => s.fits);
  const editing = fitId ? allFits.find((f) => f.id === fitId && f.deletedAt === null) : undefined;
  const lastFit = useMemo(() => sortedFits(allFits)[0], [allFits]);
  const today = dayKey();
  const draftId = useRef(newId()).current;
  const saved = useRef(false);

  const isKnown = (o: string) => (OCCASIONS as readonly string[]).includes(o);
  const [day, setDay] = useState<Day>(editing ? dayKey(editing.at) : today);
  const [on, setOn] = useState<string[]>(editing ? editing.clothIds : pre ? [pre] : []);
  const [occ, setOcc] = useState<string>(editing ? (isKnown(editing.occasion) ? editing.occasion : OTHER) : '');
  const [other, setOther] = useState(editing && !isKnown(editing.occasion) ? editing.occasion : '');
  const [rating, setRating] = useState<Rating | null>(editing?.rating ?? null);
  const [photo, setPhoto] = useState<MediaRef | null>(editing?.photo ?? null);
  const [washMode, setWashMode] = useState<'default' | 'on' | 'off'>('default');
  const [errors, setErrors] = useState<{ pieces?: string; where?: string }>({});
  const piecesBox = useRef<NudgeRef>(null);
  const whereBox = useRef<NudgeRef>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const touched = <V,>(set: (v: V) => void) => (v: V) => { setDirty(true); set(v); };

  useEffect(() => () => {
    if (!saved.current) void discardDraft(draftId);
  }, [draftId]);

  const items = all.filter((i) => i.deletedAt === null);
  const clean = items.filter((i) => !inWash(i, today) || on.includes(i.id) || i.id === pre);
  const [first] = useState(() => on);
  const grid = [...clean.filter((i) => first.includes(i.id)), ...clean.filter((i) => !first.includes(i.id))];
  const picked = on.map((id) => items.find((i) => i.id === id)).filter((x): x is Cloth => !!x);
  const shown = (picked.filter((p) => p.cat !== 'Shoes').length ? picked.filter((p) => p.cat !== 'Shoes') : picked).slice(0, 2);
  const washIds = washMode === 'off' ? [] : picked.filter((p) => (washMode === 'on' ? p.cat !== 'Shoes' : WASH_BY_DEFAULT.has(p.cat))).map((p) => p.id);
  const washOn = washMode === 'default' ? washIds.length > 0 : washMode === 'on';
  const lateOnes = picked.filter((p) => dayKey(p.createdAt) > day);

  const leave = () => back('Outfit');
  const { ask, node } = useDiscard(dirty, 'Discard this fit?', leave);

  const toggle = (id: string) => {
    tick();
    setDirty(true);
    setErrors((e) => ({ ...e, pieces: undefined }));
    setOn((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  };

  const shoot = async (src: 'camera' | 'files') => {
    setProblem(null);
    const r = src === 'camera' ? await takePhoto({ feature: 'wardrobe', draftId }) : await pickPhotos({ feature: 'wardrobe', draftId, max: 1 });
    if (!r.ok) {
      if (r.reason === 'denied' || r.reason === 'blocked') return cameraOff();
      if (r.reason !== 'cancelled') setProblem(photoProblem(r.reason));
      return;
    }
    setDirty(true);
    setPhoto(Array.isArray(r.value) ? r.value[0] : r.value);
  };

  const sameAsLast = () => {
    if (!lastFit) return;
    setDirty(true);
    setOn(lastFit.clothIds.filter((id) => clean.some((i) => i.id === id)));
  };

  const save = async () => {
    const liveIds = on.filter((id) => items.some((i) => i.id === id));
    const occasion = occ === OTHER ? other.trim() : occ;
    const e: typeof errors = {};
    if (!liveIds.length) e.pieces = 'Tag at least one piece.';
    if (!occasion) e.where = 'Pick where you wore it.';
    setErrors(e);
    // Missing part: buzz and shake it. The red line under it says what is missing.
    if (e.pieces || e.where) return refuse(!!e.pieces && piecesBox, !!e.where && whereBox);
    const committed = await commitDraft(draftId);
    const finalPhoto = photo ? committed[photo.id] ?? photo : null;
    const at = atMin(day, minOf(editing?.at ?? now()));
    const input = { at, occasion, clothIds: liveIds, photo: finalPhoto, rating, washIds: washIds.filter((id) => liveIds.includes(id)) };
    saved.current = true;
    if (editing) {
      useWardrobe.getState().editFit(editing.id, input);
      if (editing.photo && editing.photo.id !== finalPhoto?.id) void removeMedia(editing.photo);
      back('Outfit');
      return;
    }
    useWardrobe.getState().logFit(input);
    router.dismissTo('/Outfit');
  };

  if (fitId && !editing) {
    return (
      <Screen tab="stuff" header={<Header title="Fit check" back={{ label: 'Cancel', to: 'Outfit' }} />}>
        <EmptyState icon="shirt" title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Outfit') }} />
      </Screen>
    );
  }

  return (
    <Screen gap={10} header={<Header title="Fit check" sub={formatDay(day, 'long')} back={{ label: 'Cancel', to: 'Outfit' }} onBack={ask} right={<HeadBtn label="Save" onPress={save} />} />}>
      <View style={{ backgroundColor: TINT[4], borderRadius: 28, height: photo || shown.length ? 236 : 120, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {photo ? (
          <Image source={{ uri: uriOf(photo) }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" accessibilityLabel="Your fit" />
        ) : (
          <View style={{ alignItems: 'center' }}>
            {shown.map((p, i) => (
              <View key={p.id} style={{ marginTop: i ? -28 : 0 }}><ClothArt cat={p.cat} color={p.color || undefined} size={110} /></View>
            ))}
          </View>
        )}
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', gap: 8 }}>
          <Btn label={photo ? 'Retake' : 'Take photo'} bg="#ffffff" color="#17140f" onPress={() => void shoot('camera')} style={{ flex: 1 }} />
          <Btn label="Choose photo" bg="#ffffff" color="#17140f" onPress={() => void shoot('files')} style={{ flex: 1 }} />
          {photo ? <Btn label="Remove" bg="#ffffff" color="#17140f" onPress={() => { setDirty(true); setPhoto(null); }} /> : null}
        </View>
      </View>
      {problem ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{problem}</T> : null}
      <DateField label="Date" value={day} onChange={touched(setDay)} min={addDays(today, -365)} max={today} />
      <Nudge ref={piecesBox} testID="pieces-box"><Labeled label="What you're wearing">
        <T size={14} lh={19} color="sub" accessibilityLiveRegion="polite" style={{ marginBottom: 8 }}>{`${on.length} tagged`}</T>
        {!items.length ? (
          <View style={{ gap: 8 }}>
            <T color="sub">Add a piece first.</T>
            <Btn label="Add a piece" kind="s" to="ClothPhotos" />
          </View>
        ) : (
          <>
            {lastFit ? (
              <Pressable onPress={sameAsLast} accessibilityRole="button" accessibilityLabel="Same as last time" style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center', marginBottom: 8 }}>
                <T w={600}>Same as last time</T>
              </Pressable>
            ) : null}
            <Grid cols={4} gap={8}>
              {grid.map((p, i) => (
                <PickTile key={p.id} on={on.includes(p.id)} onPress={() => toggle(p.id)} label={p.name} bg={TINT[i % TINT.length]}>
                  {p.photos[0] ? <Image source={{ uri: uriOf(p.photos[0]) }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="" /> : <ClothArt cat={p.cat} color={p.color || undefined} size={54} />}
                </PickTile>
              ))}
            </Grid>
          </>
        )}
        {errors.pieces ? <T size={14} lh={19} color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ marginTop: 6 }}>{errors.pieces}</T> : null}
        {lateOnes.length ? <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>Added after this date</T> : null}
      </Labeled></Nudge>
      <Nudge ref={whereBox} testID="where-box"><Labeled label="Where to">
        <Pills options={[...OCCASIONS, OTHER]} value={occ} onChange={(v) => { setDirty(true); setOcc(v); setErrors((e) => ({ ...e, where: undefined })); }} wrap />
        {occ === OTHER ? <Field value={other} onChangeText={touched(setOther)} placeholder="Where" maxLength={40} accessibilityLabel="Where" style={{ minHeight: 44, marginTop: 8 }} /> : null}
        {errors.where ? <T size={14} lh={19} color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ marginTop: 6 }}>{errors.where}</T> : null}
      </Labeled></Nudge>
      <Labeled label="Rate the fit">
        <Pills options={RATINGS} value={(rating ?? '') as Rating} onChange={(v) => { setDirty(true); setRating(v === rating ? null : v); }} />
      </Labeled>
      <RowsCard>
        <SwitchRow first title="Send worn pieces to the wash" on={washOn} onChange={(v) => { setDirty(true); setWashMode(v ? 'on' : 'off'); }} />
      </RowsCard>
      {node}
      <Btn label="Save fit" onPress={() => void save()} />
    </Screen>
  );
}
