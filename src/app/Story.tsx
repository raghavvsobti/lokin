import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Share, View, useWindowDimensions } from 'react-native';

import { firstName, openWhatsApp } from '@/features/squad/logic';
import { useSquad } from '@/features/squad/store';
import { useJournal } from '@/features/journal/store';
import { useMemories } from '@/features/memories/store';
import { coverOf, excerpt, namesOf, shareText, whenPlace } from '@/features/stories/logic';
import { LinkChip } from '@/features/stories/parts';
import { findStory, useStories } from '@/features/stories/store';
import { formatDay, plural } from '@/lib/format';
import { uriOf } from '@/lib/media';
import { back, go } from '@/lib/routes';
import { Btn, EmptyState, Header, MediaStrip, MediaView, Screen, Section, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Story.dc.html */

export default function Story() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { width } = useWindowDimensions();
  const stories = useStories((s) => s.stories);
  const squad = useSquad((s) => s.people);
  const memories = useMemories((s) => s.memories);
  const entries = useJournal((s) => s.entries);
  const [sheet, setSheet] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const story = useMemo(() => findStory({ stories }, id), [stories, id]);

  useEffect(() => {
    let live = true;
    Sharing.isAvailableAsync().then((ok) => { if (live) setCanShare(ok); }).catch(() => { if (live) setCanShare(false); });
    return () => { live = false; };
  }, []);

  const people = useMemo(() => squad.filter((p) => p.deletedAt === null), [squad]);
  const named = useMemo(() => people.map((p) => ({ id: p.id, name: p.name })), [people]);
  const linked = useMemo(() => (story ? story.memoryIds.flatMap((mid) => memories.filter((m) => m.id === mid && m.deletedAt === null)) : []), [story, memories]);
  const days = useMemo(() => (story ? story.journalDays.filter((d) => entries.some((e) => e.deletedAt === null && e.day === d)) : []), [story, entries]);

  if (!story) {
    return (
      <Screen header={<Header title="Story" back={{ label: 'Stories', to: 'Stories' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Stories') }} />
      </Screen>
    );
  }

  const names = namesOf(story, named);
  const text = shareText(story, names);
  const cover = coverOf(story);
  const phoned = people.filter((p) => story.people.includes(p.id) && !!p.phone?.trim());
  const coverPhoto = cover && cover.kind === 'photo' ? cover : story.media.find((m) => m.kind === 'photo');
  const side = Math.max(72, Math.min(width - 32, 480));
  const meta = whenPlace(story);

  const shareTextOut = async () => {
    setSheet(false);
    try { await Share.share({ message: text }); } catch { toast("Couldn't share. Try again."); }
  };
  const shareFile = async () => {
    const item = coverPhoto;
    setSheet(false);
    if (!item) return;
    try { await Sharing.shareAsync(uriOf(item), { mimeType: item.mime, dialogTitle: story.title }); } catch { toast("Couldn't share. Try again."); }
  };

  return (
    <Screen header={<Header title="Story" back={{ label: 'Stories', to: 'Stories' }} />} gap={16}>
      {cover ? <View style={{ alignItems: 'center' }}><MediaView media={cover} list={story.media} size={side} /></View> : null}
      <T size={30} lh={36} w={800} title>{story.title}</T>
      {meta ? <T size={15} lh={20} w={600} color="sub">{meta}</T> : null}
      {names.length ? <T size={15} lh={20} color="sub">{`with ${names.join(', ')}`}</T> : null}
      {story.tags.length ? <T size={15} lh={20} color="sub">{story.tags.join(' · ')}</T> : null}
      {story.body.split(/\n{2,}/).map((para, i) => <T key={i} size={18} lh={29} selectable>{para}</T>)}
      {story.media.length ? <MediaStrip items={story.media} /> : null}
      {linked.length ? (
        <>
          <Section title={`Made from ${plural(linked.length, 'memory', 'memories')}`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {linked.map((m) => <LinkChip key={m.id} label={`${formatDay(m.day, 'short')} · ${excerpt(m.text, 40)}`} onPress={() => go('MemoryEdit', { id: m.id })} />)}
          </View>
        </>
      ) : null}
      {days.length ? (
        <>
          <Section title="Journal days" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {days.map((d) => <LinkChip key={d} label={formatDay(d, 'long')} onPress={() => go('Journal', { day: d })} />)}
          </View>
        </>
      ) : null}
      <View style={{ gap: 10 }}>
        <Btn label="Share" onPress={() => setSheet(true)} />
        <Btn label="Edit" kind="s" onPress={() => go('StoryEdit', { id: story.id })} />
      </View>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Share this story">
        <Btn label="Share as text" onPress={() => void shareTextOut()} />
        {phoned.map((p) => <Btn key={p.id} label={`Send to ${firstName(p.name)}`} kind="s" onPress={() => { setSheet(false); void openWhatsApp(text, p.phone); }} />)}
        {coverPhoto && canShare ? <Btn label="Share the cover photo" kind="s" onPress={() => void shareFile()} /> : null}
        <Btn label="Cancel" kind="s" onPress={() => setSheet(false)} />
      </Sheet>
    </Screen>
  );
}
