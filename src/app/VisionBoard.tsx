import { useLockCover } from '@/lib/lock';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Modal, PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TILE_BG } from '@/features/manifest/art';
import { useHydrated } from '@/features/manifest/hooks';
import { AREAS, picturesLine, tileHeight, type Area, type Picture } from '@/features/manifest/logic';
import { PictureFill } from '@/features/manifest/parts';
import { useManifest } from '@/features/manifest/store';
import { undoable } from '@/features/manifest/undo';
import { newId } from '@/lib/id';
import { commitDraft, discardDraft, pickPhotosSome, removeMedia, type MediaFail, type MediaRef } from '@/lib/media';
import { create } from '@/lib/record';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Header, IconBtn, Pills, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/VisionBoard.dc.html */

const FILTERS = ['All', ...AREAS] as const;
type Filter = (typeof FILTERS)[number];
const SLIDE_MS = 4000;
const MAX_PICK = 20;

function Tile({ p, i, n, onOpen, onRemove }: { p: Picture; i: number; n: number; onOpen: () => void; onRemove: () => void }) {
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${p.title}, ${p.area}, picture ${i + 1} of ${n}`} accessibilityHint="Opens details"
      accessibilityActions={[{ name: 'activate', label: 'Edit' }, { name: 'remove', label: 'Remove' }]}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'remove') onRemove(); else onOpen(); }}
      style={{ minHeight: 44, height: tileHeight(p.width, p.height), borderRadius: 22, backgroundColor: p.bg, overflow: 'hidden' }}>
      <PictureFill p={p} art={130} showTitle={false} />
      <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,.85)' }}>
        <T size={14} lh={19} w={600} color="#17140f">{p.title}</T>
      </View>
    </Pressable>
  );
}

function Slideshow({ pics, onClose }: { pics: Picture[]; onClose: () => void }) {
  const lockCover = useLockCover();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  // Tap the picture to hide the controls and see it alone.
  const [chrome, setChrome] = useState(true);
  const n = pics.length;
  const step = (d: number) => setI((k) => (k + d + n) % n);

  useEffect(() => {
    if (held || n < 2) return undefined;
    const id = setInterval(() => setI((k) => (k + 1) % n), SLIDE_MS);
    return () => clearInterval(id);
  }, [held, n, i]);

  useEffect(() => {
    // Keep the screen on while the show plays. Not every device allows it, and that is fine.
    activateKeepAwakeAsync('vision-slideshow').catch(() => undefined);
    return () => { deactivateKeepAwake('vision-slideshow').catch(() => undefined); };
  }, []);

  const stepRef = useRef(step);
  stepRef.current = step;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderRelease: (_, g) => { if (g.dx < -40) stepRef.current(1); else if (g.dx > 40) stepRef.current(-1); },
  }), []);

  const p = pics[i % n];
  const { width: W } = useWindowDimensions();
  const ink = p.media ? '#ffffff' : '#17140f';
  const chip = p.media ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.85)';
  return (
    <Modal visible={!lockCover} animationType={reduce ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View {...pan.panHandlers} style={{ flex: 1, backgroundColor: p.media ? '#000000' : p.bg }}>
        {/* The picture fills the whole screen. A photo shows whole, over a blurred copy of itself. */}
        <Pressable onPressIn={() => setHeld(true)} onPressOut={() => setHeld(false)} onPress={() => setChrome((v) => !v)} accessibilityRole="button" accessibilityLabel={`${p.title}. Tap to show or hide the controls. Hold to pause. Swipe for the next picture`}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
          <PictureFill p={p} art={Math.min(W * 0.8, 360)} showTitle={false} fit="contain" />
        </Pressable>
        {chrome ? (
          <>
            <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: chip }}>
                <T size={15} lh={20} w={600} color={ink} accessibilityLabel={`Picture ${i + 1} of ${n}`}>{`${i + 1} of ${n}`}</T>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close slideshow" style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: chip }}>
                <T w={600} color={ink}>Close</T>
              </Pressable>
            </View>
            <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexShrink: 1, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.85)' }}>
                <T size={24} lh={30} w={800} title color="#17140f">{p.title}</T>
              </View>
              {n > 1 ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Previous picture" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.85)', alignItems: 'center', justifyContent: 'center' }}><T w={700} color="#17140f">{'<'}</T></Pressable>
                  <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Next picture" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.85)', alignItems: 'center', justifyContent: 'center' }}><T w={700} color="#17140f">{'>'}</T></Pressable>
                </View>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </Modal>
  );
}

type Draft = { id: string; refs: MediaRef[]; title: string; area: Area };

export default function VisionBoard() {
  const params = useLocalSearchParams<{ for?: string }>();
  const ready = useHydrated(useManifest);
  const all = useManifest((s) => s.pictures);
  const items = useManifest((s) => s.items);
  const pictures = useMemo(() => all.filter((p) => p.deletedAt === null).sort((a, b) => a.sort - b.sort), [all]);
  const [filter, setFilter] = useState<Filter>('All');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [off, setOff] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ title: string; area: Area }>({ title: '', area: 'Body' });
  const [confirm, setConfirm] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const store = useManifest.getState();

  const linkedTo = params.for ? items.find((m) => m.id === params.for && m.deletedAt === null) : undefined;
  const shown = filter === 'All' ? pictures : pictures.filter((p) => p.area === filter);
  const left = shown.filter((_, i) => i % 2 === 0);
  const right = shown.filter((_, i) => i % 2 === 1);
  const current = open ? pictures.find((p) => p.id === open) : undefined;

  // A draft left behind when the screen closes is thrown away with its files.
  const draftRef = useRef<Draft | null>(null);
  draftRef.current = draft;
  useEffect(() => () => { if (draftRef.current) void discardDraft(draftRef.current.id); }, []);

  const pick = async () => {
    if (busy) return;
    setBusy(true);
    setOff(false);
    const id = `vision-${newId()}`;
    const res = await pickPhotosSome({ feature: 'vision', draftId: id, max: MAX_PICK });
    setBusy(false);
    if (res.ok) {
      setDraft({ id, refs: res.value, title: '', area: filter === 'All' ? 'Body' : filter });
      if (res.failed > 0) toast(`${res.failed} of ${res.picked} could not be added`);
      return;
    }
    const why: MediaFail = res.reason;
    if (why === 'cancelled') return;
    if (why === 'denied' || why === 'blocked') setOff(true);
    else if (why === 'no-space') toast('Not enough space. Free some up and try again');
    else toast('Those pictures could not be added');
  };

  const saveDraft = async () => {
    if (!draft) return;
    const title = draft.title.trim() || 'My dream';
    const stored = await commitDraft(draft.id);
    const base = Math.max(-1, ...pictures.map((p) => p.sort)) + 1;
    store.addPictures(draft.refs.map((ref, i) => {
      const media = stored[ref.id] ?? ref;
      return create<Picture>({
        title, area: draft.area, media, legacyUri: null, missing: false, art: null, bg: TILE_BG[(base + i) % TILE_BG.length],
        width: media.w ?? 300, height: media.h ?? 300, manifestationIds: linkedTo ? [linkedTo.id] : [], sort: base + i,
      });
    }));
    setDraft(null);
  };

  const cancelDraft = () => {
    if (draft) void discardDraft(draft.id);
    setDraft(null);
  };

  const openTile = (p: Picture) => {
    setEdit({ title: p.title, area: p.area });
    setOpen(p.id);
  };

  const saveEdit = () => {
    if (!current) return;
    store.editPicture(current.id, { title: edit.title.trim() || current.title, area: edit.area });
    setOpen(null);
  };

  const removeIt = (p: Picture) => {
    store.removePicture(p.id);
    setConfirm(null);
    setOpen(null);
    undoable('Picture removed', {
      undo: () => useManifest.getState().restorePicture(p.id),
      commit: () => {
        useManifest.getState().finalizePicture(p.id);
        if (p.media) void removeMedia(p.media);
      },
    });
  };

  if (!ready) return <Screen tab="learn" gap={12} header={<Header title="Vision board" back={{ label: 'Manifest it', to: 'Manifest' }} />}><View /></Screen>;

  const total = pictures.length;
  const sub = total === 0 ? 'Look at it every morning' : `${picturesLine(shown.length, total)}. Look at it every morning`;

  return (
    <Screen tab="learn" gap={12}
      header={<Header title="Vision board" sub={sub} back={{ label: 'Manifest it', to: 'Manifest' }} right={<IconBtn icon="plus" label="Add pictures" onPress={() => void pick()} />} />}>
      {total > 0 ? <Pills options={FILTERS} value={filter} onChange={setFilter} wrap /> : null}

      {off ? (
        <Card>
          <T accessibilityRole="alert">Photos are off</T>
          <T size={15} lh={20} color="sub" style={{ marginTop: 4 }}>Allow photos for Betterish in Settings to add pictures.</T>
          <Btn kind="s" label="Open Settings" style={{ marginTop: 10 }} onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}

      {draft ? (
        <Card>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{draft.refs.length === 1 ? 'New picture' : `${draft.refs.length} new pictures`}</T>
          <Field value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} placeholder="What is this dream?" size={22} lh={28} accessibilityLabel="What is this dream?" />
          <View style={{ height: 12 }} />
          <Pills options={AREAS} value={draft.area} onChange={(a) => setDraft({ ...draft, area: a })} wrap />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Btn kind="s" label="Cancel" style={{ flex: 1 }} onPress={cancelDraft} />
            <Btn label="Add" style={{ flex: 1 }} onPress={() => void saveDraft()} />
          </View>
        </Card>
      ) : null}

      {shown.length ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 10 }}>{left.map((p) => <Tile key={p.id} p={p} i={shown.indexOf(p)} n={shown.length} onOpen={() => openTile(p)} onRemove={() => setConfirm(p.id)} />)}</View>
          <View style={{ flex: 1, gap: 10 }}>{right.map((p) => <Tile key={p.id} p={p} i={shown.indexOf(p)} n={shown.length} onOpen={() => openTile(p)} onRemove={() => setConfirm(p.id)} />)}</View>
        </View>
      ) : total === 0 ? (
        <Card><EmptyState title="No pictures yet" body="Add photos of what you are working towards." action={{ label: 'Add pictures', onPress: () => void pick() }} /></Card>
      ) : (
        <Card><T color="sub">{`No ${filter.toLowerCase()} pictures yet.`}</T></Card>
      )}

      {shown.length ? <Btn label="Play slideshow" onPress={() => setShow(true)} /> : null}

      <Sheet open={!!current} title="Picture" onClose={() => setOpen(null)}>
        <Field value={edit.title} onChangeText={(t) => setEdit({ ...edit, title: t })} placeholder="Title" accessibilityLabel="Title" size={20} lh={26}
          style={{ minHeight: 44 }} />
        <Pills options={AREAS} value={edit.area} onChange={(a) => setEdit({ ...edit, area: a })} wrap />
        <Btn label="Save" onPress={saveEdit} />
        <Btn kind="s" label="Remove" onPress={() => current && setConfirm(current.id)} />
      </Sheet>
      <ConfirmSheet open={!!confirm} title="Remove this picture?" body="You can undo for a few seconds." confirmLabel="Remove" cancelLabel="Keep" danger
        onCancel={() => setConfirm(null)} onConfirm={() => { const p = pictures.find((x) => x.id === confirm); if (p) removeIt(p); else setConfirm(null); }} />
      {show && shown.length ? <Slideshow pics={shown} onClose={() => setShow(false)} /> : null}
    </Screen>
  );
}
