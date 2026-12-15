import { useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';

import { groupByMonth, metaLine, searchMemories } from '@/features/memories/logic';
import { liveMemories, useMemories } from '@/features/memories/store';
import { Thumbs } from '@/features/memories/parts';
import { firstName } from '@/features/squad/logic';
import { useSquad } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { Btn, Card, EmptyState, Field, Header, Screen, Section, T, TextBtn } from '@/ui';

/** Artboard: design/screens/Memories.dc.html */

export default function Memories() {
  const { person } = useLocalSearchParams<{ person?: string }>();
  const all = useMemories((s) => s.memories);
  const people = useSquad((s) => s.people);
  const [q, setQ] = useState('');
  const [who, setWho] = useState<string | undefined>(person || undefined);

  const live = useMemo(() => liveMemories({ memories: all }), [all]);
  const named = useMemo(() => people.filter((p) => p.deletedAt === null).map((p) => ({ id: p.id, name: p.name })), [people]);
  const shown = useMemo(() => searchMemories(who ? live.filter((m) => m.people.includes(who)) : live, q, named), [live, who, q, named]);
  const groups = useMemo(() => groupByMonth(shown), [shown]);
  const whoName = who ? named.find((p) => p.id === who)?.name : undefined;

  return (
    <Screen header={<Header title="Memories" sub={`${live.length} kept`} back={{ label: 'Brain', to: 'Cards' }} />}>
      {live.length === 0 ? (
        <EmptyState icon="heart" title="Save the first one. A line is enough." action={{ label: 'Save a memory', to: 'MemoryEdit' }} />
      ) : (
        <>
          <Btn label="Save a memory" onPress={() => go('MemoryEdit', who ? { person: who } : undefined)} />
          <Card padH={16} padV={4}>
            <Field value={q} onChangeText={setQ} placeholder="Search memories" accessibilityLabel="Search memories" style={{ minHeight: 44 }} />
          </Card>
          {who ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <T color="sub" style={{ flexShrink: 1 }}>{whoName ? `With ${firstName(whoName)}` : 'With one person'}</T>
              <TextBtn label="Show all" onPress={() => setWho(undefined)} />
            </View>
          ) : null}
          {groups.length === 0 ? <T color="sub">{`Nothing matches. ${plural(live.length, 'memory', 'memories')} kept.`}</T> : null}
          {groups.map((g) => (
            <Fragment key={g.key}>
              <Section title={g.title} />
              {g.items.map((m) => {
                const meta = metaLine(m, named);
                return (
                  <Card key={m.id} onPress={() => go('MemoryEdit', { id: m.id })} accessibilityLabel={`${m.text}. ${meta}`} style={{ gap: 8 }}>
                    <T lh={23}>{m.text}</T>
                    <T size={14} lh={19} color="sub">{meta}</T>
                    <Thumbs media={m.media} />
                  </Card>
                );
              })}
            </Fragment>
          ))}
        </>
      )}
    </Screen>
  );
}
