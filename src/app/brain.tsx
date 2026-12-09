import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { buzz, dayKey, isDue } from '@/features/cards/srs';
import { Strong } from '@/features/cards/parts';
import { useCards } from '@/features/cards/store';
import { useGoals } from '@/features/goals/store';
import { streak, useJournal } from '@/features/journal/store';
import { useReading } from '@/features/reading/store';
import { useRecap } from '@/features/recap/store';
import { hm, useScreenTime } from '@/features/screentime/store';
import { useWords } from '@/features/words/store';
import { HERO } from '@/theme';
import { Btn, Group, Hero, Icon, Screen, T, TabHeader, type IconName } from '@/ui';

/** Artboard: design/screens/Cards.dc.html (Brain tab root) */

const lead = (n: IconName) => <Icon name={n} size={22} />;

function FlashHero() {
  const cards = useCards((s) => s.cards);
  const rate = useCards((s) => s.rate);
  const [back, setBack] = useState(false);
  const [done, setDone] = useState(0);
  const due = cards.filter((c) => isDue(c.due)).sort((a, b) => a.due - b.due || a.created - b.created);
  const card = due[0];

  const grade = (g: 'forgot' | 'easy') => {
    if (!card) return;
    buzz(g === 'easy' ? 'done' : 'tap');
    rate(card.id, g);
    setDone((n) => n + 1);
    setBack(false);
  };

  return (
    <>
      <Pressable onPress={() => card && setBack((b) => !b)} accessibilityRole="button" accessibilityHint={card ? (back ? 'Shows the question' : 'Shows the answer') : undefined}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Hero bg={HERO.lime} pad={0} style={{ borderRadius: 28, minHeight: 178, paddingVertical: 20, paddingHorizontal: 24, justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <T size={15} lh={20} color="sub">{card ? card.deck : 'Cards'}</T>
            {card ? <T size={15} lh={20} color="sub">{`${done + 1} of ${done + due.length}`}</T> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T size={26} lh={32} w={700} title em={-0.02} style={{ flex: 1 }}>
              {card ? (back ? card.back : card.front) : 'All caught up'}
            </T>
            {card?.picture ? <Image source={{ uri: card.picture }} style={{ width: 56, height: 56, borderRadius: 14 }} accessibilityIgnoresInvertColors /> : null}
          </View>
          <T size={15} lh={20} color="sub">{card ? (back ? 'Answer' : 'Tap to reveal') : 'Cards come back when they are due'}</T>
        </Hero>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Again" kind="s" onPress={() => grade('forgot')} disabled={!card} style={{ flex: 1 }} />
        <Btn label="Got it" onPress={() => grade('easy')} disabled={!card} style={{ flex: 1 }} />
      </View>
    </>
  );
}

export default function Brain() {
  const drop = useWords((s) => s.drops[dayKey()]);
  const entries = useJournal((s) => s.entries);
  const active = useGoals((s) => s.goals.filter((g) => g.link || g.done < g.target).length);
  const page = useReading((s) => s.books.find((b) => b.status === 'now')?.page);
  const screen = useScreenTime((s) => s.apps.reduce((a, x) => a + x.today, 0));
  const seen = useRecap((s) => s.seen);
  const days = streak(entries);

  return (
    <Screen tab="learn" header={<TabHeader title="Brain" />}>
      <FlashHero />
      <Group rows={[
        { lead: lead('learn'), title: 'Word drop', trail: drop?.[0] ? <Strong color="ink">{drop[0]}</Strong> : undefined, to: 'Words' },
        { lead: lead('pen'), title: 'Brain dump', trail: `${days} ${days === 1 ? 'day' : 'days'}`, to: 'Journal' },
        { lead: lead('flag'), title: 'Big W’s', trail: `${active} active`, to: 'Goals' },
        { lead: lead('learn'), title: 'Reading era', trail: page != null ? `Page ${page}` : 'Pick a book', to: 'Reading' },
        { lead: lead('moon'), title: 'Zen mode', trail: '9 days', to: 'Meditate' },
        { lead: lead('flag'), title: 'Manifest it', trail: 'Said 12 days', to: 'Manifest' },
        { lead: lead('grow'), title: 'Level up', trail: '3 skills', to: 'Grow' },
        { lead: lead('clock'), title: 'Screen time', trail: hm(screen), to: 'ScreenTime' },
        { lead: lead('chart'), title: 'The recap', trail: seen ? '' : 'New', to: 'Report' },
      ]} />
    </Screen>
  );
}
