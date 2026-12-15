import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { failLine, useDraft } from '@/features/care/media';
import { useJournal } from '@/features/journal/store';
import { MAX_TEXT, findMemory, useMemories } from '@/features/memories/store';
import { useSquad } from '@/features/squad/store';
import { haptic } from '@/lib/haptics';
import { pickPhotosSome, removeMedia, uriOf, type MediaRef } from '@/lib/media';
import { back } from '@/lib/routes';
import { dayKey, useDayKey, type Day } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Chips, ConfirmSheet, DateField, EmptyState, Field, Header, IconBtn, Labeled, Nudge, type NudgeRef, Screen, T, Toggles, toast, refuse } from '@/ui';

/** Artboard: design/screens/MemoryEdit.dc.html */

const MAX_PHOTOS = 10;
/** More people than this and a search field appears over the chips. */
const SEARCH_AT = 12;

export default function MemoryEdit() {
  const { id, person } = useLocalSearchParams<{ id?: string; person?: string }>();
  const { c } = useTheme();
  const memories = useMemories((s) => s.memories);
  const squad = useSquad((s) => s.people);
  const entries = useJournal((s) => s.entries);
  const today = useDayKey();
  const draft = useDraft();
  const existing = useMemo(() => (id ? findMemory({ memories }, id) : undefined), [memories, id]);
  const missing = !!id && !existing;

  const people = useMemo(() => squad.filter((p) => p.deletedAt === null), [squad]);
  const [text, setText] = useState(existing?.text ?? '');
  const [day, setDay] = useState<Day>(existing?.day ?? today);
  const [who, setWho] = useState<string[]>(existing?.people ?? (person && people.some((p) => p.id === person) ? [person] : []));
  const [place, setPlace] = useState(existing?.place ?? '');
  const [photos, setPhotos] = useState<MediaRef[]>(existing?.media ?? []);
  const [link, setLink] = useState(!!existing?.journalDay);
  const [find, setFind] = useState('');
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const saving = useRef(false);
  const box = useRef<NudgeRef>(null);

  const hasPage = useMemo(() => entries.some((e) => e.deletedAt === null && e.day === day), [entries, day]);

  // Each person gets a label of their own, even when two share a name.
  const labels = useMemo(() => {
    const seen = new Map<string, number>();
    return people.map((p) => {
      const n = (seen.get(p.name) ?? 0) + 1;
      seen.set(p.name, n);
      return { id: p.id, label: n > 1 ? `${p.name} ${n}` : p.name };
    });
  }, [people]);
  const shownLabels = labels.filter((l) => !find.trim() || who.includes(l.id) || l.label.toLowerCase().includes(find.trim().toLowerCase()));
  const labelOf = (pid: string) => labels.find((l) => l.id === pid)?.label ?? '';

  if (missing) {
    return (
      <Screen header={<Header title="Memory" back={{ label: 'Memories', to: 'Memories' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Memories') }} />
      </Screen>
    );
  }

  const addPhotos = async () => {
    if (photos.length >= MAX_PHOTOS) { toast(`That is ${MAX_PHOTOS} photos. Remove one first.`); return; }
    // video: pickMedia
    const r = await pickPhotosSome({ feature: 'memories', draftId: draft.draftId, max: MAX_PHOTOS - photos.length });
    if (!r.ok) {
      const line = failLine(r.reason);
      if (line) toast(line);
      return;
    }
    setPhotos((p) => [...p, ...r.value].slice(0, MAX_PHOTOS));
    if (r.failed > 0) toast(`${r.failed} could not be added.`);
  };

  const dropPhoto = (m: MediaRef) => {
    setPhotos((p) => p.filter((x) => x.id !== m.id));
    // A photo picked in this session is only in the draft, so it can go now. A saved one goes on Save.
    if (m.path.startsWith('media/tmp/')) void removeMedia(m).catch(() => undefined);
  };

  const save = async () => {
    if (saving.current) return;
    if (!text.trim()) {
      setTried(true);
      refuse(box);
      return;
    }
    saving.current = true;
    try {
      const kept = await draft.commit(photos);
      const journalDay = link && hasPage ? day : undefined;
      if (existing) {
        useMemories.getState().update(existing.id, { text, day, people: who, place, media: kept, journalDay });
        const gone = existing.media.filter((o) => !kept.some((k) => k.id === o.id));
        if (gone.length) void removeMedia(gone).catch(() => undefined);
      } else {
        useMemories.getState().add({ text, day, people: who, place, media: kept, journalDay });
      }
      haptic.success();
      toast('Memory saved.');
      back('Memories');
    } finally {
      saving.current = false;
    }
  };

  const del = () => {
    if (!existing) return;
    const gone = existing.id;
    setAsk(false);
    useMemories.getState().remove(gone);
    toast('Memory deleted.', { action: { label: 'Undo', onPress: () => useMemories.getState().restore(gone) } });
    back('Memories');
  };

  return (
    <Screen header={<Header title={existing ? 'Memory' : 'New memory'} back={{ label: 'Memories', to: 'Memories' }} />}>
      <Nudge ref={box}>
        <Card padH={20} padV={16}>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>What happened?</T>
          <Field value={text} onChangeText={(s: string) => setText(s.slice(0, MAX_TEXT))} placeholder="What happened?" multiline size={19} lh={27} accessibilityLabel="What happened?" style={{ minHeight: 81 }} />
          {tried && !text.trim() ? <T size={15} lh={20} w={700} color="danger" accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>Write a line first.</T> : null}
        </Card>
      </Nudge>
      <DateField label="Day" value={day} max={dayKey()} onChange={(d) => setDay(d > dayKey() ? dayKey() : d)} />
      {labels.length ? (
        <Labeled label="Who was there">
          {labels.length > SEARCH_AT ? (
            <Field value={find} onChangeText={setFind} placeholder="Search people" accessibilityLabel="Search people" style={{ minHeight: 44, marginBottom: 8 }} />
          ) : null}
          <Chips options={shownLabels.map((l) => l.label)} values={who.map(labelOf)} onToggle={(label) => {
            const pid = labels.find((l) => l.label === label)?.id;
            if (pid) setWho((w) => (w.includes(pid) ? w.filter((x) => x !== pid) : [...w, pid]));
          }} />
        </Labeled>
      ) : null}
      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Place</T>
        <Field value={place} onChangeText={(s: string) => setPlace(s.slice(0, 120))} placeholder="Optional" accessibilityLabel="Place" style={{ minHeight: 44 }} />
      </Card>
      <Labeled label="Photos">
        {photos.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {photos.map((m) => (
              <View key={m.id} style={{ width: 96, height: 96, borderRadius: 16, overflow: 'hidden', backgroundColor: c.fill }}>
                {m.kind === 'photo' ? <Image source={{ uri: uriOf(m) }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="Photo" /> : null}
                <View style={{ position: 'absolute', top: 0, right: 0 }}>
                  <IconBtn icon="bin" label="Remove photo" size={18} onPress={() => dropPhoto(m)} />
                </View>
              </View>
            ))}
          </View>
        ) : null}
        <Btn label="Add photos" kind="s" onPress={() => void addPhotos()} />
      </Labeled>
      {hasPage ? (
        <Labeled label="Link a journal day">
          <Toggles rows={[{ title: "Link to that day's journal page", on: link, onChange: setLink }]} />
        </Labeled>
      ) : null}
      <Btn label="Save" onPress={() => void save()} />
      {existing ? <Btn label="Delete" kind="s" onPress={() => setAsk(true)} /> : null}
      <ConfirmSheet open={ask} title="Delete this memory?" body="You can undo it for a few seconds." confirmLabel="Delete" danger onConfirm={del} onCancel={() => setAsk(false)} />
    </Screen>
  );
}
