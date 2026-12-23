import { View } from 'react-native';

import { DECKS, LESSON_COUNT, lessonFor, lessonOf, progress } from '@/features/library/logic';
import { useLibrary } from '@/features/library/store';
import { Rise, Springy } from '@/features/fx/motion';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Group, Header, Hero, Screen, Section, T, Track } from '@/ui';

/** Artboard: design/screens/Decks.dc.html. The shelf of ready-made decks. */

const GROUPS = ['Soul', 'Mind', 'People', 'Money'] as const;

export default function Decks() {
  const { c } = useTheme();
  const today = useDayKey();
  const read = useLibrary((s) => s.read);
  const kept = useLibrary((s) => s.kept);
  const daily = lessonFor(today);
  const open = (deck: string, n: number) => go('Lesson', { deck, n: String(n) });

  return (
    <Screen tab="learn" header={<Header title="The shelf" sub={`${DECKS.length} decks. ${LESSON_COUNT} lessons. Two minutes each.`} back={{ label: 'Brain', to: 'Cards' }} />}>
      <Rise index={0}>
        <Hero bg={HERO[daily.deck.tone]} pad={20}>
          <T size={14} lh={19} color="sub">{`Lesson of the day. ${daily.deck.name}`}</T>
          <T size={26} lh={31} w={800} title em={-0.02} style={{ marginTop: 4 }}>{daily.q}</T>
          <View style={{ marginTop: 14 }}><Btn label={read.includes(daily.id) ? 'Read it again' : 'Read it'} onPress={() => open(daily.deck.key, daily.n)} /></View>
        </Hero>
      </Rise>
      {GROUPS.map((g, gi) => (
        <View key={g} style={{ gap: 16 }}>
          <Section title={g} />
          <View style={{ gap: 10 }}>
            {DECKS.filter((d) => d.group === g).map((d, i) => {
              const p = progress(d, read);
              return (
                <Rise key={d.key} index={1 + gi + i}>
                  <Springy onPress={() => open(d.key, p.next)} accessibilityRole="button" accessibilityLabel={`${d.name}, ${p.done} of ${p.total} read`} to={0.98}>
                    <Hero bg={HERO[d.tone]} pad={16}>
                      <T size={21} lh={26} w={800} title em={-0.01}>{d.name}</T>
                      <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>{d.by}</T>
                      <View style={{ marginTop: 12 }}><Track pct={(p.done / p.total) * 100} color="#17140f" h={6} /></View>
                      <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>{p.done === p.total ? 'All read. Start over any time.' : `${p.done} of ${p.total} read`}</T>
                    </Hero>
                  </Springy>
                </Rise>
              );
            })}
          </View>
        </View>
      ))}
      <Section title="Kept" />
      {kept.length ? (
        <Group rows={kept.flatMap((id) => { const l = lessonOf(id); return l ? [{ key: id, title: l.t, sub: l.deck.name, onPress: () => open(l.deck.key, l.n) }] : []; })} />
      ) : <T size={15} lh={20} style={{ color: c.sub, marginHorizontal: 4 }}>Tap the heart on a lesson and it stays here.</T>}
      <T size={13} lh={18} color="sub" style={{ marginHorizontal: 4 }}>{'Ideas in Betterish’s own words, with the source named.'}</T>
    </Screen>
  );
}
