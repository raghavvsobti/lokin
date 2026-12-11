import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, Linking, View } from 'react-native';

import { formatDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { mediaExists, pickPhotos, removeMedia, uriOf, type MediaRef } from '@/lib/media';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { addDays, isDay, useDayKey, type Day } from '@/lib/time';
import { InkLine } from '@/features/fx/InkLine';
import { Rise } from '@/features/fx/motion';
import { AllPagesSheet } from '@/features/journal/AllPagesSheet';
import { MoodSeg } from '@/features/journal/parts';
import { MAX_TEXT, promptIdFor, promptText, useJournal, yearAgo, type Mood } from '@/features/journal/store';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, Field, Group, Header, IconBtn, Icon, Note, Screen, Section, T, toast, type RowSpec } from '@/ui';

/** Artboard: design/screens/Journal.dc.html. `?day=2026-12-01` opens an older page. */

const excerpt = (s: string) => {
  const t = s.trim();
  return Array.from(t).length > 120 ? `${Array.from(t).slice(0, 120).join('')}…` : t;
};

/** Ruled lines and a red margin behind the writing, like a late-night notebook page. */
function Paper({ children, lines = 9 }: { children: ReactNode; lines?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: 20, overflow: 'hidden', paddingHorizontal: 20, paddingVertical: 16, transform: [{ rotate: '-0.4deg' }] }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>
        {Array.from({ length: lines }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: 96 + i * 29, height: 1, backgroundColor: c.line, opacity: 0.7 }} />)}
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 12, width: 1.5, backgroundColor: c.tint, opacity: 0.35 }} />
      </View>
      {children}
    </View>
  );
}

function Page({ day, confirm, setConfirm }: { day: Day; confirm: boolean; setConfirm: (v: boolean) => void }) {
  const entries = useJournal((s) => s.entries);
  const { saveDay, removeEntry, restoreEntry } = useJournal.getState();
  const existing = live(entries).find((e) => e.day === day);
  const [text, setText] = useState(existing?.text ?? '');
  const [mood, setMood] = useState<Mood | null>(existing?.mood ?? null);
  const [photo, setPhoto] = useState<MediaRef | undefined>(existing?.photo);
  const [photoOk, setPhotoOk] = useState(true);
  const [photoOff, setPhotoOff] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const latest = useRef({ text, mood, photo });
  latest.current = { text, mood, photo };
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const promptId = existing?.promptId ?? promptIdFor(day);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const l = latest.current;
    const cur = live(useJournal.getState().entries).find((e) => e.day === day);
    if (cur && cur.text === l.text && cur.mood === l.mood && cur.photo?.id === l.photo?.id) return;
    useJournal.getState().saveDay(day, { text: l.text, mood: l.mood, photo: l.photo, promptId });
  }, [day, promptId]);

  // Save 800 ms after the last key, on leaving and when the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') flush(); });
    return () => { sub?.remove(); flush(); };
  }, [flush]);

  useEffect(() => {
    let live_ = true;
    if (photo) mediaExists(photo).then((ok) => live_ && setPhotoOk(ok)).catch(() => live_ && setPhotoOk(false));
    else setPhotoOk(true);
    return () => { live_ = false; };
  }, [photo]);

  const onText = (s: string) => {
    const chars = Array.from(s);
    setText(chars.length > MAX_TEXT ? chars.slice(0, MAX_TEXT).join('') : s);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };
  const onMood = (m: Mood) => { setMood(m); latest.current = { ...latest.current, mood: m }; haptic.select(); flush(); };

  const addPhoto = async () => {
    const r = await pickPhotos({ feature: 'journal' });
    if (r.ok) { setPhoto(r.value[0]); latest.current = { ...latest.current, photo: r.value[0] }; setPhotoOff(false); flush(); }
    else if (r.reason === 'denied' || r.reason === 'blocked') setPhotoOff(true);
    else if (r.reason !== 'cancelled') toast("Couldn't add the photo. Try again.");
  };
  const dropPhoto = () => {
    if (photo) removeMedia(photo).catch(() => undefined);
    setPhoto(undefined);
    latest.current = { ...latest.current, photo: undefined };
    flush();
  };

  const onSave = () => { flush(); haptic.success(); toast('Saved'); };
  const del = () => {
    if (!existing) return;
    removeEntry(existing.id);
    setConfirm(false); setText(''); setMood(null); setPhoto(undefined);
    toast('Page deleted.', { action: { label: 'Undo', onPress: () => { restoreEntry(existing.id); setText(existing.text); setMood(existing.mood); setPhoto(existing.photo); } } });
  };

  const old = (label: string, d: Day): RowSpec | null => {
    const e = live(entries).find((x) => x.day === d && x.text.trim());
    return e ? { key: label, title: label, sub: excerpt(e.text), to: undefined, onPress: () => go('Journal', { day: d }) } : null;
  };
  const rows: RowSpec[] = [old('One year ago', yearAgo(day)), old('Yesterday', addDays(day, -1)), old('Last week', addDays(day, -7))].filter((r): r is RowSpec => !!r);
  const tooLong = Array.from(text).length >= MAX_TEXT;

  return (
    <>
        <Rise index={0}><Paper>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 2 }}>{promptText(promptId)}</T>
          <InkLine width={Math.min(220, Array.from(promptText(promptId)).length * 7)} play={day.length} />
          <T size={14} lh={19} color="sub" style={{ marginTop: 4, marginBottom: 8 }}>Only you see this. Promise.</T>
          <Field value={text} onChangeText={onText} multiline size={20} lh={29} placeholder="Dump it here" accessibilityLabel={promptText(promptId)} style={{ minHeight: 145 }} onBlur={flush} />
          {tooLong ? <T size={15} lh={20} w={600} accessibilityLiveRegion="polite">That is a long page. Start a new one tomorrow.</T> : null}
          {photo ? (
            photoOk ? <Image source={{ uri: uriOf(photo) }} style={{ marginTop: 12, width: '100%', aspectRatio: 4 / 3, borderRadius: 16 }} accessibilityLabel="Photo for this page" />
              : <View style={{ marginTop: 12, minHeight: 80, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><T color="sub">Photo missing</T></View>
          ) : null}
          {photo || photoOff ? null : <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>Photos stay on this phone</T>}
          <View style={{ marginTop: 14, marginBottom: 12 }}>
            <MoodSeg value={mood} onChange={onMood} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Save" onPress={onSave} style={{ flex: 1 }} />
            <Btn label={photo ? 'Change photo' : 'Add photo'} kind="s" onPress={addPhoto} />
            {photo ? <Btn label="Remove photo" kind="s" onPress={dropPhoto} /> : null}
          </View>
          {photoOff ? (
            <View style={{ marginTop: 10, gap: 8 }}>
              <Note>Photos are off for lokin</Note>
              <Btn label="Open settings" kind="s" onPress={() => Linking.openSettings().catch(() => toast('No connection, or no app to open this.'))} />
            </View>
          ) : null}
        </Paper></Rise>
        <Section title="Throwback" />
        {rows.length ? null : <Note>Your old pages show up here.</Note>}
        <Group rows={[
          ...rows,
          { key: 'm', lead: <Icon name="face" size={22} />, title: 'Vibe check', to: 'Mood' },
          { key: 'a', lead: <Icon name="list" size={22} />, title: 'All pages', onPress: () => setPagesOpen(true) },
        ]} />
      <ConfirmSheet open={confirm} title="Delete this page?" confirmLabel="Delete" danger onConfirm={del} onCancel={() => setConfirm(false)} />
      <AllPagesSheet open={pagesOpen} onClose={() => setPagesOpen(false)} />
    </>
  );
}

export default function Journal() {
  const { day: param } = useLocalSearchParams<{ day?: string }>();
  const today = useDayKey();
  const asked = isDay(param) && param <= today ? param : today;
  const [opened, setOpened] = useState<Day>(asked);
  const [confirm, setConfirm] = useState(false);
  const entries = useJournal((s) => s.entries);
  const has = live(entries).some((e) => e.day === opened);
  const newDay = !param && opened !== today;
  return (
    <Screen tab="learn" gap={16} header={
      <Header title="Journal" sub={formatDay(opened, 'long')} back={{ label: 'Brain', to: 'Cards' }}
        right={has ? <IconBtn icon="bin" label="Delete page" onPress={() => setConfirm(true)} /> : undefined} />
    }>
      {newDay ? (
        <Card>
          <T w={600}>It is a new day</T>
          <Btn label="Open today’s page" onPress={() => setOpened(today)} style={{ marginTop: 8 }} />
        </Card>
      ) : null}
      <Page key={opened} day={opened} confirm={confirm} setConfirm={setConfirm} />
    </Screen>
  );
}
