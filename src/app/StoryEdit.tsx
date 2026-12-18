import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { failLine, useDraft } from '@/features/care/media';
import { useJournal } from '@/features/journal/store';
import { useMemories } from '@/features/memories/store';
import { useSquad } from '@/features/squad/store';
import { DEFAULT_TAGS, deletableMedia, fromMemories, tagsInUse } from '@/features/stories/logic';
import { DayPicker, MemoryPicker } from '@/features/stories/parts';
import { findStory, useStories, type StoryWhen } from '@/features/stories/store';
import { useDiscard } from '@/features/stash/parts';
import { haptic } from '@/lib/haptics';
import { pickMediaSome, removeMedia, type MediaRef } from '@/lib/media';
import { back, path } from '@/lib/routes';
import { dayKey, type Day } from '@/lib/time';
import { Btn, Card, Chips, ConfirmSheet, DateField, EmptyState, Field, Group, Header, Labeled, MediaStrip, Nudge, type NudgeRef, Pills, Screen, T, refuse, toast } from '@/ui';
import { useSharedPhotos } from '@/features/share/useShared';

/** Artboard: design/screens/StoryEdit.dc.html */

const MAX_MEDIA = 20;
/** More people than this and a search field appears over the chips. */
const SEARCH_AT = 12;
const KINDS = ['A day', 'A stretch', 'Not sure'] as const;
type Kind = (typeof KINDS)[number];

const kindOf = (w: StoryWhen): Kind => (!w ? 'Not sure' : w.to ? 'A stretch' : 'A day');

export default function StoryEdit() {
  const { id, from, person, shared } = useLocalSearchParams<{ id?: string; from?: string; person?: string; shared?: string }>();
  const stories = useStories((s) => s.stories);
  const squad = useSquad((s) => s.people);
  const memories = useMemories((s) => s.memories);
  const entries = useJournal((s) => s.entries);
  const draft = useDraft();
  const existing = useMemo(() => (id ? findStory({ stories }, id) : undefined), [stories, id]);
  const missing = !!id && !existing;

  const people = useMemo(() => squad.filter((p) => p.deletedAt === null), [squad]);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [kind, setKind] = useState<Kind>(kindOf(existing?.when ?? null));
  const [day, setDay] = useState<Day>(existing?.when?.from ?? dayKey());
  const [end, setEnd] = useState<Day>(existing?.when?.to ?? existing?.when?.from ?? dayKey());
  const [who, setWho] = useState<string[]>(existing?.people ?? (person && people.some((p) => p.id === person) ? [person] : []));
  const [place, setPlace] = useState(existing?.place ?? '');
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [adding, setAdding] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [media, setMedia] = useState<MediaRef[]>(existing?.media ?? []);
  useSharedPhotos(shared, { feature: 'stories', draftId: draft.draftId }, (refs) => setMedia((m) => [...m, ...refs].slice(0, MAX_MEDIA)));
  const [cover, setCover] = useState<string | undefined>(existing?.cover);
  const [memoryIds, setMemoryIds] = useState<string[]>(existing?.memoryIds ?? []);
  const [journalDays, setJournalDays] = useState<Day[]>(existing?.journalDays ?? []);
  const [find, setFind] = useState('');
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const [sheet, setSheet] = useState<'memories' | 'days' | 'start' | null>(!existing && from === 'memories' ? 'start' : null);
  const saving = useRef(false);
  const saved = useRef(false);
  const boxTitle = useRef<NudgeRef>(null);
  const boxBody = useRef<NudgeRef>(null);

  const when: StoryWhen = kind === 'Not sure' ? null : kind === 'A day' ? { from: day } : { from: day, to: end };
  const snap = JSON.stringify([title, body, when, who, place, tags, media.map((m) => m.id), cover, memoryIds, journalDays]);
  const first = useRef(snap);
  const dirty = !saved.current && snap !== first.current;
  const leave = () => back('Stories');
  const discard = useDiscard(dirty, 'Discard this story?', leave);

  const liveMemories = useMemo(() => memories.filter((m) => m.deletedAt === null).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.createdAt - a.createdAt)), [memories]);
  const journalPages = useMemo(() => [...new Set(entries.filter((e) => e.deletedAt === null).map((e) => e.day))], [entries]);
  const photos = media.filter((m) => m.kind === 'photo');
  const tagChoices = useMemo(() => {
    const out: string[] = [...DEFAULT_TAGS];
    for (const t of [...tagsInUse(stories.filter((s) => s.deletedAt === null)), ...tags]) if (!out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t);
    return out;
  }, [stories, tags]);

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
      <Screen header={<Header title="Story" back={{ label: 'Stories', to: 'Stories' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Stories') }} />
      </Screen>
    );
  }

  const addMedia = async () => {
    if (media.length >= MAX_MEDIA) { toast(`That is ${MAX_MEDIA} items. Remove one first.`); return; }
    const r = await pickMediaSome({ feature: 'stories', draftId: draft.draftId, max: MAX_MEDIA - media.length });
    if (!r.ok) {
      const line = failLine(r.reason);
      if (line) toast(line);
      return;
    }
    setMedia((m) => [...m, ...r.value].slice(0, MAX_MEDIA));
    if (r.failed > 0) toast(`${r.failed} could not be added.`);
  };

  const dropMedia = (m: MediaRef) => {
    setMedia((l) => l.filter((x) => x.id !== m.id));
    if (cover === m.id) setCover(undefined);
    // A file picked in this session is only in the draft, so it can go now. A saved one goes on Save.
    if (m.path.startsWith('media/tmp/')) void removeMedia(m).catch(() => undefined);
  };

  const pickKind = (k: Kind) => {
    setKind(k);
    if (k === 'A stretch' && end < day) setEnd(day);
  };

  const addTag = () => {
    const t = newTag.trim();
    setNewTag('');
    setAdding(false);
    if (!t) return;
    const known = tagChoices.find((o) => o.toLowerCase() === t.toLowerCase()) ?? t;
    setTags((l) => (l.some((x) => x.toLowerCase() === known.toLowerCase()) ? l : [...l, known]));
  };

  /** The memories picked first: fill the story from them. */
  const startFrom = (ids: string[]) => {
    setSheet(null);
    const picked = liveMemories.filter((m) => ids.includes(m.id));
    if (!picked.length) return;
    const r = fromMemories(picked);
    setBody(r.body);
    setWho(r.people.filter((p) => people.some((x) => x.id === p)));
    if (r.when) {
      setKind(r.when.to ? 'A stretch' : 'A day');
      setDay(r.when.from);
      setEnd(r.when.to ?? r.when.from);
    }
    if (r.place) setPlace(r.place);
    setMedia(r.media);
    setMemoryIds(r.memoryIds);
    setJournalDays(r.journalDays);
  };

  const inUseElsewhere = (): MediaRef[] => [
    ...memories.flatMap((m) => m.media),
    ...stories.filter((s) => s.id !== existing?.id).flatMap((s) => s.media),
  ];

  const save = async () => {
    if (saving.current) return;
    const noTitle = !title.trim();
    const noBody = !body.trim();
    if (noTitle || noBody) {
      setTried(true);
      refuse(noTitle && boxTitle, noBody && boxBody);
      return;
    }
    saving.current = true;
    try {
      const kept = await draft.commit(media);
      const patch = { title, body, when, people: who, place, tags, media: kept, cover, memoryIds, journalDays };
      let to = existing?.id;
      if (existing) {
        useStories.getState().update(existing.id, patch);
        const gone = deletableMedia(existing.media.filter((o) => !kept.some((k) => k.id === o.id)), kept, inUseElsewhere());
        if (gone.length) void removeMedia(gone).catch(() => undefined);
      } else {
        to = useStories.getState().add(patch) ?? undefined;
      }
      saved.current = true;
      haptic.success();
      toast('Story saved.');
      if (to && !existing) router.replace({ pathname: path('Story'), params: { id: to } } as never);
      else back('Stories');
    } finally {
      saving.current = false;
    }
  };

  const del = () => {
    if (!existing) return;
    const gone = existing.id;
    setAsk(false);
    saved.current = true;
    useStories.getState().remove(gone);
    toast('Story deleted.', { action: { label: 'Undo', onPress: () => useStories.getState().restore(gone) } });
    const r = router as typeof router & { dismissTo?: (href: never) => void };
    if (r.dismissTo) r.dismissTo(path('Stories') as never);
    else back('Stories');
  };

  return (
    <Screen header={<Header title={existing ? 'Edit story' : 'New story'} back={{ label: 'Stories', to: 'Stories' }} onBack={discard.ask} />}>
      <Nudge ref={boxTitle}>
        <Card padH={20} padV={16}>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Title</T>
          <Field value={title} onChangeText={(s: string) => setTitle(s)} placeholder="The day we flew off a mountain" size={20} lh={26} accessibilityLabel="Title" style={{ minHeight: 44 }} />
          {tried && !title.trim() ? <T size={15} lh={20} w={700} color="danger" accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>Give it a title.</T> : null}
        </Card>
      </Nudge>
      <Nudge ref={boxBody}>
        <Card padH={20} padV={16}>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Story</T>
          <Field value={body} onChangeText={(s: string) => setBody(s)} placeholder="Start anywhere. Who was there, what happened, how it felt." multiline size={18} lh={28} accessibilityLabel="Story" style={{ minHeight: 220 }} />
          {tried && !body.trim() ? <T size={15} lh={20} w={700} color="danger" accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>Write the story first.</T> : null}
        </Card>
      </Nudge>
      <Labeled label="When">
        <Pills options={KINDS} value={kind} onChange={pickKind} wrap />
        {kind === 'A day' ? <View style={{ marginTop: 10 }}><DateField label="Day" value={day} max={dayKey()} onChange={(d) => setDay(d > dayKey() ? dayKey() : d)} /></View> : null}
        {kind === 'A stretch' ? (
          <View style={{ marginTop: 10, gap: 8 }}>
            <DateField label="From" value={day} max={dayKey()} onChange={(d) => { setDay(d); if (end < d) setEnd(d); }} />
            <DateField label="To" value={end} min={day} max={dayKey()} onChange={(d) => setEnd(d < day ? day : d > dayKey() ? dayKey() : d)} />
          </View>
        ) : null}
      </Labeled>
      {labels.length ? (
        <Labeled label="People">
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
        <Field value={place} onChangeText={(s: string) => setPlace(s)} placeholder="Optional" accessibilityLabel="Place" style={{ minHeight: 44 }} />
      </Card>
      <Labeled label="Tags">
        <Chips options={tagChoices} values={tags} onToggle={(t) => setTags((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]))} />
        {adding ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <Field value={newTag} onChangeText={setNewTag} placeholder="New tag" accessibilityLabel="New tag" onSubmitEditing={addTag} returnKeyType="done" autoFocus style={{ flex: 1, minHeight: 44 }} />
            <Btn label="Add tag" kind="s" onPress={addTag} style={{ minWidth: 112 }} />
          </View>
        ) : <Btn label="Add a tag" kind="s" onPress={() => setAdding(true)} style={{ marginTop: 10 }} />}
      </Labeled>
      <Labeled label="Photos and videos">
        <MediaStrip items={media} onAdd={() => void addMedia()} onRemove={dropMedia} />
      </Labeled>
      {photos.length ? (
        <Labeled label="Cover">
          <Pills wrap options={photos.map((_, i) => `Photo ${i + 1}`)} value={`Photo ${Math.max(0, photos.findIndex((p) => p.id === cover)) + 1}`} onChange={(v) => setCover(photos[Number(v.replace(/\D/g, '')) - 1]?.id)} />
        </Labeled>
      ) : null}
      <Group rows={[
        { title: 'Linked memories', trail: memoryIds.length ? `${memoryIds.length} picked` : 'None', onPress: () => setSheet('memories') },
        { title: 'Linked journal days', trail: journalDays.length ? `${journalDays.length} picked` : 'None', onPress: () => setSheet('days') },
      ]} />
      <Btn label="Save" onPress={() => void save()} />
      {existing ? <Btn label="Delete" kind="s" onPress={() => setAsk(true)} /> : null}
      <ConfirmSheet open={ask} title="Delete this story?" body="You can undo it for a few seconds." confirmLabel="Delete" danger onConfirm={del} onCancel={() => setAsk(false)} />
      <MemoryPicker open={sheet === 'start'} onClose={() => setSheet(null)} memories={liveMemories} picked={[]} doneLabel="Use these memories" onDone={startFrom} />
      <MemoryPicker open={sheet === 'memories'} onClose={() => setSheet(null)} memories={liveMemories} picked={memoryIds} onDone={(ids) => { setMemoryIds(ids); setSheet(null); }} />
      <DayPicker open={sheet === 'days'} onClose={() => setSheet(null)} days={journalPages} picked={journalDays} onDone={(d) => { setJournalDays(d); setSheet(null); }} />
      {discard.node}
    </Screen>
  );
}
