import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { filterByTag, searchStories, sortStories, tagsInUse } from '@/features/stories/logic';
import { StoryCard } from '@/features/stories/parts';
import { liveStories, useStories } from '@/features/stories/store';
import { firstName } from '@/features/squad/logic';
import { useSquad } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { Btn, Card, Chips, EmptyState, Field, Header, Screen, T, TextBtn } from '@/ui';

/** Artboard: design/screens/Stories.dc.html */

const ALL = 'All';

export default function Stories() {
  const { person } = useLocalSearchParams<{ person?: string }>();
  const all = useStories((s) => s.stories);
  const people = useSquad((s) => s.people);
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string>(ALL);
  const [who, setWho] = useState<string | undefined>(person || undefined);

  const live = useMemo(() => sortStories(liveStories({ stories: all })), [all]);
  const named = useMemo(() => people.filter((p) => p.deletedAt === null).map((p) => ({ id: p.id, name: p.name })), [people]);
  const tags = useMemo(() => tagsInUse(live), [live]);
  const picked = tags.includes(tag) ? tag : ALL;
  const shown = useMemo(
    () => searchStories(filterByTag(who ? live.filter((s) => s.people.includes(who)) : live, picked === ALL ? null : picked), q, named),
    [live, who, picked, q, named],
  );
  const whoName = who ? named.find((p) => p.id === who)?.name : undefined;

  return (
    <Screen header={<Header title="Stories" sub={live.length ? plural(live.length, 'story', 'stories') + ' you keep telling' : 'Your stories, in your words.'} back={{ label: 'Brain', to: 'Cards' }} />}>
      {live.length === 0 ? (
        <EmptyState icon="pen" title="Write the first one. The trip, the fight, the day it all changed." />
      ) : (
        <>
          <Card padH={16} padV={4}>
            <Field value={q} onChangeText={setQ} placeholder="Search stories" accessibilityLabel="Search stories" style={{ minHeight: 44 }} />
          </Card>
          {tags.length ? <Chips single options={[ALL, ...tags]} values={[picked]} onToggle={setTag} /> : null}
          {who ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <T color="sub" style={{ flexShrink: 1 }}>{whoName ? `With ${firstName(whoName)}` : 'With one person'}</T>
              <TextBtn label="Show all" onPress={() => setWho(undefined)} />
            </View>
          ) : null}
          {shown.length === 0 ? <T color="sub">{`Nothing matches. ${plural(live.length, 'story', 'stories')} kept.`}</T> : null}
          {shown.map((s) => <StoryCard key={s.id} story={s} people={named} onPress={() => go('Story', { id: s.id })} />)}
        </>
      )}
      <View style={{ gap: 10 }}>
        <Btn label="Write a story" onPress={() => go('StoryEdit', who ? { person: who } : undefined)} />
        <Btn label="From memories" kind="s" onPress={() => go('StoryEdit', { from: 'memories' })} />
      </View>
    </Screen>
  );
}
