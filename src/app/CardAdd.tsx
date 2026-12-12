import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, TextInput, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { commitDraft, discardDraft, pickPhotos, removeMedia, uriOf, type MediaRef } from '@/lib/media';
import { live } from '@/lib/record';
import { back } from '@/lib/routes';
import { CARD_CAP, deckNameError, useCards } from '@/features/cards/store';
import { HERO, useTheme } from '@/theme';
import { Btn, ConfirmSheet, EmptyState, Field, Group, Header, Hero, NavBtn, Note, Nudge, refuse, Screen, Sheet, T, toast, type NudgeRef } from '@/ui';
import { Linking } from 'react-native';

/** Artboard: design/screens/CardAdd.dc.html. Doubles as the edit screen: CardAdd?id=... */

const MAX = 500;

function Side({ label, bg, value, onChange, placeholder, error }: { label: string; bg: string; value: string; onChange: (s: string) => void; placeholder: string; error?: string }) {
  return (
    <Hero bg={bg} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={(s: string) => onChange(Array.from(s).slice(0, MAX).join(''))} placeholder={placeholder} size={22} lh={32} multiline accessibilityLabel={label} style={{ maxHeight: 6 * 32 }} />
      {error ? <T size={15} lh={20} w={700} color="danger" accessibilityLiveRegion="polite" style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#fbf8f1', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2, overflow: 'hidden' }}>{error}</T> : null}
    </Hero>
  );
}

export default function CardAdd() {
  const { id, kidId: kidParam } = useLocalSearchParams<{ id?: string; kidId?: string }>();
  const { c } = useTheme();
  const decks = useCards((s) => s.decks);
  const cards = useCards((s) => s.cards);
  const lastDeckId = useCards((s) => s.lastDeckId);
  const { addDeck, addCard, updateCard, removeCard, restoreCard } = useCards.getState();
  const existing = id ? live(cards).find((x) => x.id === id) : undefined;
  const missing = !!id && !existing;

  // A kid's card (from Kids, or editing one of their cards) picks from that kid's decks only.
  const kidId = (existing ? decks.find((d) => d.id === existing.deckId)?.kidId : kidParam) ?? null;
  const liveDecks = live(decks).filter((d) => (d.kidId ?? null) === kidId);
  const home = kidId ? 'Kids' : 'Cards';
  const [front, setFront] = useState(existing?.front ?? '');
  const [backText, setBack] = useState(existing?.back ?? '');
  const [deckId, setDeckId] = useState<string | null>(existing?.deckId ?? (liveDecks.some((d) => d.id === lastDeckId) ? lastDeckId : null) ?? liveDecks[0]?.id ?? null);
  const [picture, setPicture] = useState<MediaRef | undefined>(existing?.picture);
  // Set when Save was tapped with something missing, so the missing side shows its red line.
  const [tried, setTried] = useState(false);
  const frontBox = useRef<NudgeRef>(null);
  const backBox = useRef<NudgeRef>(null);
  const [sheet, setSheet] = useState<'deck' | null>(null);
  const [newDeck, setNewDeck] = useState('');
  const [deckErr, setDeckErr] = useState('');
  const [pending, setPending] = useState<'save' | 'again' | null>(null);
  const [dupe, setDupe] = useState<'save' | 'again' | null>(null);
  const [discard, setDiscard] = useState(false);
  const [photoOff, setPhotoOff] = useState(false);
  const draftId = useRef(newId()).current;
  const saved = useRef(false);

  useEffect(() => () => { if (!saved.current) discardDraft(draftId).catch(() => undefined); }, [draftId]);

  if (missing) return (
    <Screen header={<Header title="Edit card" back={{ label: 'Brain', to: 'Cards' }} />}>
      <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back(home) }} />
    </Screen>
  );

  const deck = liveDecks.find((d) => d.id === deckId);
  // New card: anything typed. Edit: anything changed. Either way Cancel asks before it throws work away.
  const dirty = existing
    ? front !== existing.front || backText !== existing.back || (deckId ?? '') !== existing.deckId || picture?.id !== existing.picture?.id
    : !!front.trim() || !!backText.trim();

  const pickPicture = async () => {
    const r = await pickPhotos({ feature: 'cards', draftId });
    if (r.ok) { setPicture(r.value[0]); setPhotoOff(false); }
    else if (r.reason === 'denied' || r.reason === 'blocked') setPhotoOff(true);
    else if (r.reason !== 'cancelled') toast("Couldn't add the picture. Try again.");
  };

  const finish = async (card: { id: string }, mode: 'save' | 'again') => {
    const ref = picture;
    let final = ref;
    if (ref && ref.path.startsWith('media/tmp/')) final = (await commitDraft(draftId))[ref.id] ?? ref;
    if (existing) {
      updateCard(existing.id, { front: front.trim(), back: backText.trim(), deckId: card.id, picture: final });
      if (existing.picture && existing.picture.id !== final?.id) removeMedia(existing.picture).catch(() => undefined);
    } else if (!addCard({ deckId: card.id, front, back: backText, picture: final })) {
      toast('That is a lot of cards. Delete some first.');
      return;
    }
    saved.current = true;
    haptic.success();
    if (mode === 'again') {
      saved.current = false;
      setFront(''); setBack(''); setPicture(undefined); setTried(false);
      toast('Saved');
    } else back(home);
  };

  const attempt = (mode: 'save' | 'again', skipDupe = false) => {
    if (!front.trim() || !backText.trim()) {
      setTried(true);
      refuse(!front.trim() && frontBox, !backText.trim() && backBox);
      return;
    }
    if (!existing && live(cards).length >= CARD_CAP) { toast('That is a lot of cards. Delete some first.'); return; }
    if (!deck) { setPending(mode); setSheet('deck'); return; }
    const same = live(cards).some((x) => x.id !== existing?.id && x.deckId === deck.id && x.front.trim().toLowerCase() === front.trim().toLowerCase());
    if (same && !skipDupe) { setDupe(mode); return; }
    finish(deck, mode).catch(() => toast("Couldn't save. Try again."));
  };

  const createDeck = () => {
    const err = deckNameError(newDeck, decks, kidId);
    if (err) { setDeckErr(err); return; }
    const d = addDeck(newDeck, kidId);
    if (!d) return;
    setDeckId(d.id); setNewDeck(''); setDeckErr(''); setSheet(null);
    if (pending) { const m = pending; setPending(null); finish(d, m).catch(() => toast("Couldn't save. Try again.")); }
  };

  const cancel = () => (dirty ? setDiscard(true) : back(home));

  const del = () => {
    if (!existing) return;
    removeCard(existing.id);
    toast('Card deleted.', { action: { label: 'Undo', onPress: () => restoreCard(existing.id) } });
    back(home);
  };

  return (
    <Screen gap={12} header={
      <Header title={existing ? 'Edit card' : 'New card'} sub={`Deck: ${deck?.name ?? 'None yet'}`} back={{ label: 'Cancel', to: 'Cards' }} onBack={cancel}
        right={<NavBtn label="Save" onPress={() => attempt('save')} />} />
    }>
      <Nudge ref={frontBox}><Side label="Front" bg={HERO.pop} value={front} onChange={setFront} placeholder="Which planet has rings you can see?" error={tried && !front.trim() ? 'Add a front' : undefined} /></Nudge>
      <Nudge ref={backBox}><Side label="Back" bg={HERO.sky} value={backText} onChange={setBack} placeholder="Saturn" error={tried && !backText.trim() ? 'Add a back' : undefined} /></Nudge>
      <Group rows={[
        { title: 'Picture', trail: picture ? <Image source={{ uri: uriOf(picture) }} style={{ width: 34, height: 34, borderRadius: 8 }} accessibilityLabel="Picture added" /> : 'Add', onPress: pickPicture },
        ...(picture ? [{ key: 'rm', title: 'Remove picture', onPress: () => setPicture(undefined) }] : []),
        { title: 'Deck', trail: deck?.name ?? 'Pick a deck', onPress: () => setSheet('deck') },
      ]} />
      {photoOff ? (
        <View style={{ gap: 8 }}>
          <Note>Photos are off for lokin</Note>
          <Btn label="Open settings" kind="s" onPress={() => Linking.openSettings().catch(() => toast('No connection, or no app to open this.'))} />
        </View>
      ) : null}
      <Btn label="Save card" onPress={() => void attempt('save')} />
      {!existing ? <Btn label="Save and add another" kind="s" onPress={() => attempt('again')} /> : <Btn label="Delete card" kind="s" onPress={del} />}

      <Sheet open={sheet === 'deck'} onClose={() => { setSheet(null); setPending(null); }} title="Deck">
        {liveDecks.map((d) => (
          <Pressable key={d.id} onPress={() => { setDeckId(d.id); setSheet(null); if (pending) { const m = pending; setPending(null); finish(d, m).catch(() => toast("Couldn't save. Try again.")); } }}
            accessibilityRole="button" accessibilityLabel={d.name} style={{ minHeight: 48, justifyContent: 'center' }}>
            <T w={d.id === deckId ? 700 : 400}>{d.id === deckId ? `${d.name}, picked` : d.name}</T>
          </Pressable>
        ))}
        <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
          <Field value={newDeck} onChangeText={(s) => { setNewDeck(s); setDeckErr(''); }} placeholder="New deck" accessibilityLabel="New deck" maxLength={40} />
        </View>
        {deckErr ? <T size={15} lh={20} w={600} accessibilityLiveRegion="polite">{deckErr}</T> : null}
        <Btn label="Make deck" onPress={createDeck} />
      </Sheet>
      <ConfirmSheet open={discard} title="Discard this card?" confirmLabel="Discard" cancelLabel="Keep editing" danger
        onConfirm={() => { setDiscard(false); back(home); }} onCancel={() => setDiscard(false)} />
      <ConfirmSheet open={!!dupe} title="You already have this one" body="A card with this front is already in this deck." confirmLabel="Save anyway" cancelLabel="Keep editing"
        onConfirm={() => { const m = dupe; setDupe(null); if (m) attempt(m, true); }} onCancel={() => setDupe(null)} />
    </Screen>
  );
}
