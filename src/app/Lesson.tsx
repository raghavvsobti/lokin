import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addToCards } from '@/features/library/actions';
import { CARDS_A_DAY, deckOf, DECKS, lessonsOf } from '@/features/library/logic';
import { LessonReel } from '@/features/library/Reel';
import { useLibrary } from '@/features/library/store';
import type { DeckDef } from '@/features/library/types';
import { addTodo, removeTodo } from '@/features/tasks/actions';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Enter, Group, Header, Hero, IconBtn, Screen, T, toast, shareOut } from '@/ui';

/**
 * Artboard: design/screens/Lesson.dc.html. A book opens as a reel of all its lessons. With `cards`
 * it is the part that comes after: one card at a time, the question first, then the answer.
 */

export default function LessonScreen() {
  const { deck: key, n: at, cards } = useLocalSearchParams<{ deck?: string; n?: string; cards?: string }>();
  const deck = deckOf(key) ?? DECKS[0]!;
  const start = Math.min(deck.lessons.length - 1, Math.max(0, Math.floor(Number(at)) || 0));
  return cards ? <LessonCards key={deck.key} deck={deck} start={start} /> : <LessonReel key={`${deck.key}:${start}`} deck={deck} start={start} />;
}

function LessonCards({ deck, start }: { deck: DeckDef; start: number }) {
  const { c } = useTheme();
  const list = lessonsOf(deck);
  const [n, setN] = useState(start);
  const [shown, setShown] = useState(false);
  const lesson = list[n]!;
  const kept = useLibrary((s) => s.kept.includes(lesson.id));
  const carded = useLibrary((s) => s.carded.includes(deck.key));
  const read = useLibrary((s) => s.read);
  const { markRead, toggleKept } = useLibrary.getState();

  useEffect(() => { if (shown) markRead(lesson.id); }, [shown, lesson.id, markRead]);

  const move = (to: number) => { haptic.tap(); setN(to); setShown(false); };
  const tryIt = () => {
    const id = addTodo({ title: lesson.d.replace(/^Spot it: /, 'Watch for: '), due: dayKey(), project: deck.name });
    toast('Added to today’s tasks.', { action: { label: 'Undo', onPress: () => removeTodo(id) } });
  };
  const toCards = () => {
    const made = addToCards(deck);
    toast(made ? `${made} cards added. ${CARDS_A_DAY} come up each day.` : 'Already in your cards.');
  };

  return (
    <Screen tab="learn" header={<Header title={deck.name} sub={`Card ${n + 1} of ${list.length}`} back={{ label: 'The shelf', to: 'Decks' }}
      right={<Pressable onPress={() => { haptic.tap(); toggleKept(lesson.id); }} accessibilityRole="switch" accessibilityState={{ checked: kept }} accessibilityLabel="Keep this lesson"
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: kept ? HERO.pop : c.fill, borderWidth: 1.5, borderColor: kept ? '#17140f' : c.line }}>
        <T size={20} lh={24} color={kept ? '#17140f' : 'ink'}>{kept ? '♥' : '♡'}</T>
      </Pressable>} />}>
      <View accessibilityLabel={`${list.filter((l) => read.includes(l.id)).length} of ${list.length} read`} style={{ flexDirection: 'row', gap: 4, marginHorizontal: 4 }}>
        {list.map((l, i) => <View key={l.id} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i === n ? c.ink : read.includes(l.id) ? HERO[deck.tone] : c.line }} />)}
      </View>

      <Pressable onPress={() => { haptic.tap(); setShown(true); }} disabled={shown} accessibilityRole="button" accessibilityLabel={shown ? lesson.q : `${lesson.q} Tap for the answer.`}>
        <Hero bg={HERO[deck.tone]} pad={24} style={{ borderRadius: 28 }}>
          <View style={{ minHeight: shown ? 0 : 220, justifyContent: 'center', gap: 10 }}>
            <T size={shown ? 17 : 30} lh={shown ? 23 : 36} w={shown ? 500 : 800} title={!shown} em={shown ? undefined : -0.02} color={shown ? 'sub' : 'ink'}>{lesson.q}</T>
            {shown ? <Enter index={0}><T size={30} lh={35} w={800} title em={-0.02}>{lesson.t}</T></Enter> : <T size={15} lh={20} color="sub">Think first. Then tap.</T>}
          </View>
        </Hero>
      </Pressable>

      {shown ? (
        <Enter index={1}>
          <Card><T size={18} lh={27}>{lesson.l}</T></Card>
        </Enter>
      ) : null}
      {shown ? (
        <Enter index={2}>
          <Card style={{ gap: 12 }}>
            <View>
              <T size={14} lh={19} color="sub">{lesson.d.startsWith('Spot it: ') ? 'Spot it' : 'Try it today'}</T>
              <T size={18} lh={25} w={600} style={{ marginTop: 2 }}>{lesson.d.replace(/^Spot it: /, '')}</T>
            </View>
            <Btn kind="s" label="Add to today’s tasks" onPress={tryIt} />
          </Card>
        </Enter>
      ) : null}

      {shown ? <Btn label={n + 1 < list.length ? 'Next card' : 'Back to the shelf'} onPress={() => (n + 1 < list.length ? move(n + 1) : go('Decks'))} /> : <Btn label="Show the answer" onPress={() => { haptic.tap(); setShown(true); }} />}
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        {n > 0 ? <IconBtn icon="back" label="Previous card" onPress={() => move(n - 1)} /> : null}
        <IconBtn icon="send" label="Share this lesson" onPress={() => { void shareOut(`${lesson.q}\n\n${lesson.t}\n${lesson.l}\n\n${deck.name}, ${deck.by}`).catch(() => undefined); }} />
      </View>
      <Group rows={[
        { title: 'Talk it through with Flick', sub: 'Ask how it fits your week', to: undefined, onPress: () => go('Ai', { ask: `I just read this lesson from ${deck.name}: "${lesson.t}" ${lesson.l} How does it apply to my week?` }) },
        { title: carded ? 'In your flash cards' : 'Add this deck to flash cards', sub: carded ? 'They come up on Brain' : `${list.length} cards, ${CARDS_A_DAY} new each day`, onPress: toCards },
      ]} />
      {deck.note ? <T size={13} lh={18} color="sub" style={{ marginHorizontal: 4 }}>{deck.note}</T> : null}
    </Screen>
  );
}
