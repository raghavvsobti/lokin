import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { newId } from '@/lib/id';
import { commitDraft, discardDraft, pickPhotos, removeMedia, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { live } from '@/lib/record';
import { back } from '@/lib/routes';
import { InputRow, HeadBtn, NameField, OptionSheet, RowsCard, Stepper, ValueRow, cameraOff, photoProblem, useDiscard } from '@/features/stash/parts';
import { cleanLink, firstLine, nameSuggestions } from '@/features/lists/logic';
import { AISLES, PRIORITIES, useLists, type ListSeg, type Priority } from '@/features/lists/store';
import { useTheme } from '@/theme';
import { Btn, ConfirmSheet, EmptyState, Field, Header, Nudge, Pills, refuse, Screen, Seg, Sheet, T, type NudgeRef } from '@/ui';

/** Artboard: design/screens/ListAdd.dc.html */

const SEGS: readonly ListSeg[] = ['Shopping', 'Wishlist'];
const NAME_MAX = 80;
const NEW_AISLE = '__new__';

export default function ListAdd() {
  const { c } = useTheme();
  const { item, kind } = useLocalSearchParams<{ item?: string; kind?: string }>();
  const shopAll = useLists((s) => s.shop);
  const wishAll = useLists((s) => s.wish);
  const userAisles = useLists((s) => s.aisles);
  const current = useLists((s) => s.seg);
  const shopItem = item && kind !== 'wish' ? live(shopAll).find((i) => i.id === item) : undefined;
  const wishItem = item && (kind === 'wish' || !shopItem) ? live(wishAll).find((i) => i.id === item) : undefined;
  const editing = shopItem ?? wishItem;

  const draftId = useRef(newId()).current;
  const nameBox = useRef<NudgeRef>(null);
  const linkBox = useRef<NudgeRef>(null);
  const saving = useRef(false);
  const saved = useRef(false);
  const [seg, setSeg] = useState<ListSeg>(wishItem ? 'Wishlist' : shopItem ? 'Shopping' : current);
  const [name, setName] = useState(editing?.name ?? '');
  const [qty, setQty] = useState(shopItem?.qty ?? 1);
  const [aisle, setAisle] = useState<string>(shopItem?.aisle ?? AISLES[0]);
  const [link, setLink] = useState(wishItem?.link ?? '');
  const [priority, setPriority] = useState<Priority>(wishItem?.priority ?? 'Medium');
  const [photo, setPhoto] = useState<MediaRef | null>(editing?.photo ?? null);
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [aisleOpen, setAisleOpen] = useState(false);
  const [newAisle, setNewAisle] = useState('');
  const [photoOpen, setPhotoOpen] = useState(false);
  const [dupe, setDupe] = useState(false);
  const w = seg === 'Wishlist';
  const mark = <V,>(f: (v: V) => void) => (v: V) => { setDirty(true); f(v); };

  useEffect(() => () => {
    if (!saved.current) void discardDraft(draftId);
  }, [draftId]);

  const leave = () => back('Lists');
  const { ask, node } = useDiscard(dirty, 'Discard this item?', leave);

  const names = useMemo(() => [...live(shopAll), ...live(wishAll)].sort((x, y) => y.createdAt - x.createdAt).map((i) => i.name), [shopAll, wishAll]);
  const suggestions = nameSuggestions(name, names);
  const aisles = [...AISLES, ...userAisles.filter((x) => !(AISLES as readonly string[]).includes(x))];

  const getPhoto = async (src: 'camera' | 'files') => {
    setProblem(null);
    const r = src === 'camera' ? await takePhoto({ feature: 'lists', draftId }) : await pickPhotos({ feature: 'lists', draftId, max: 1 });
    if (!r.ok) {
      if (r.reason === 'denied' || r.reason === 'blocked') return cameraOff();
      if (r.reason !== 'cancelled') setProblem(photoProblem(r.reason));
      return;
    }
    setDirty(true);
    setPhoto(Array.isArray(r.value) ? r.value[0] : r.value);
  };

  const paste = async () => {
    const t = firstLine(await Clipboard.getStringAsync());
    if (t) { setDirty(true); setLink(t); setLinkError(null); }
  };

  const write = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      const n = name.trim().slice(0, NAME_MAX);
      const lk = w ? cleanLink(link) : { link: '', error: null };
      const committed = await commitDraft(draftId);
      const ph = photo ? committed[photo.id] ?? photo : null;
      const a = useLists.getState();
      saved.current = true;
      if (!(AISLES as readonly string[]).includes(aisle) && !userAisles.includes(aisle)) a.addAisle(aisle);
      if (editing && wishItem && w) a.updateWish(wishItem.id, { name: n, link: lk.link, priority, note: note.trim(), photo: ph });
      else if (editing && shopItem && !w) a.updateShop(shopItem.id, { name: n, aisle, qty, note: note.trim(), photo: ph });
      else if (w) a.addWish({ name: n, link: lk.link, priority, note: note.trim(), photo: ph });
      else a.addShop({ name: n, qty, aisle, note: note.trim(), photo: ph });
      if (editing?.photo && editing.photo.id !== ph?.id) void removeMedia(editing.photo);
      a.setSeg(seg);
      back('Lists');
    } finally {
      saving.current = false;
    }
  };

  const save = () => {
    const n = name.trim();
    if (!n) { setError('Name it first.'); refuse(nameBox); setNonce((x) => x + 1); return; }
    if (w) {
      const lk = cleanLink(link);
      if (lk.error) { setLinkError(lk.error); refuse(linkBox); return; }
    }
    const exists = !w && !editing && live(shopAll).some((i) => !i.done && i.name.toLowerCase() === n.toLowerCase());
    if (exists) return setDupe(true);
    void write();
  };

  if (item && !editing) {
    return (
      <Screen tab="stuff" header={<Header title="Add to list" back={{ label: 'Cancel', to: 'Lists' }} />}>
        <EmptyState icon="bag" title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Lists') }} />
      </Screen>
    );
  }

  return (
    <Screen tab="stuff" gap={12} header={<Header title="Add to list" back={{ label: 'Cancel', to: 'Lists' }} onBack={ask} right={<HeadBtn label="Save" onPress={save} />} />}>
      {!editing ? <Seg options={SEGS} value={seg} onChange={setSeg} /> : null}
      <Nudge ref={nameBox}><NameField label="Item" value={name} onChangeText={(s) => { setDirty(true); setName(s); if (error) setError(null); }} placeholder={w ? 'Running shoes' : 'Milk'} size={26} lh={32} lines={2} maxLength={NAME_MAX} error={error} focusNonce={nonce} /></Nudge>
      {suggestions.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {suggestions.map((s) => (
            <Pressable key={s} onPress={() => { setDirty(true); setName(s); }} accessibilityRole="button" accessibilityLabel={s} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center' }}>
              <T w={600}>{s}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Nudge ref={linkBox}><RowsCard>
        {w ? (
          <ValueRow first title="Link">
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              <Field value={link} onChangeText={(s) => { setDirty(true); setLink(s); setLinkError(null); }} placeholder="Paste" size={15} lh={20} autoCapitalize="none" keyboardType="url" accessibilityLabel="Link address" style={{ flex: 1, minHeight: 44, textAlign: 'right' }} />
              <Pressable onPress={() => void paste()} accessibilityRole="button" accessibilityLabel="Paste" style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}><T size={15} w={600} color="tint">Paste</T></Pressable>
            </View>
          </ValueRow>
        ) : (
          <ValueRow first title="How many"><Stepper value={qty} onChange={mark(setQty)} min={1} max={99} label="how many" /></ValueRow>
        )}
        {w ? (
          <ValueRow title="Priority"><View style={{ flexShrink: 1 }}><Pills options={PRIORITIES} value={priority} onChange={mark(setPriority)} wrap /></View></ValueRow>
        ) : (
          <ValueRow title="Aisle" value={aisle} onPress={() => setAisleOpen(true)} chevron />
        )}
        <ValueRow title="Photo" value={photo ? 'Added' : 'Add'} onPress={() => setPhotoOpen(true)} chevron />
        <InputRow title="Note" value={note} onChangeText={mark(setNote)} placeholder={w ? 'Size 9' : 'Full cream'} maxLength={120} />
      </RowsCard></Nudge>
      {linkError ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">{linkError}</T> : null}
      {problem ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{problem}</T> : null}
      {photo ? <Image source={{ uri: uriOf(photo) }} style={{ width: 96, height: 96, borderRadius: 16 }} contentFit="cover" accessibilityLabel="Photo" /> : null}
      <OptionSheet open={aisleOpen} title="Aisle" options={[...aisles.map((a) => ({ value: a, label: a })), { value: NEW_AISLE, label: 'New aisle' }]} value={aisle}
        onPick={(v) => { if (v === NEW_AISLE) setTimeout(() => setNewAisle(' '), 0); else { setDirty(true); setAisle(v); } }} onClose={() => setAisleOpen(false)} />
      <Sheet open={newAisle !== ''} onClose={() => setNewAisle('')} title="New aisle">
        <View style={{ gap: 10 }}>
          <Field value={newAisle.trimStart()} onChangeText={setNewAisle} placeholder="Pharmacy" maxLength={24} autoFocus accessibilityLabel="New aisle" style={{ minHeight: 44 }} />
          <Btn label="Add aisle" onPress={() => { const t = newAisle.trim(); if (t) { useLists.getState().addAisle(t); setAisle(t); setDirty(true); } setNewAisle(''); }} />
        </View>
      </Sheet>
      <Sheet open={photoOpen} onClose={() => setPhotoOpen(false)} title="Photo">
        <View style={{ gap: 8 }}>
          <Btn label="Take photo" kind="s" onPress={() => { setPhotoOpen(false); void getPhoto('camera'); }} />
          <Btn label="Choose photo" kind="s" onPress={() => { setPhotoOpen(false); void getPhoto('files'); }} />
          {photo ? <Btn label="Remove" kind="s" onPress={() => { setPhotoOpen(false); setDirty(true); setPhoto(null); }} /> : null}
        </View>
      </Sheet>
      <ConfirmSheet open={dupe} title={`${name.trim()} is already on the list.`} body="Add another?" confirmLabel="Add another" onConfirm={() => { setDupe(false); void write(); }} onCancel={() => setDupe(false)} />
      {node}
      <Btn label="Save to list" onPress={() => void save()} />
    </Screen>
  );
}
