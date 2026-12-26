import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { addTodo, removeTodo } from '@/features/tasks/actions';
import { haptic } from '@/lib/haptics';
import { back, go } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { HERO, useHeroInk, useTheme } from '@/theme';
import type { HeroSet } from '@/theme/themes';
import { Btn, Flame, Icon, type IconName, Screen, shareOut, T, toast } from '@/ui';
import { useFocused } from '@/ui/focus';

import { addToCards } from './actions';
import { CARDS_A_DAY, lessonsOf } from './logic';
import { useLibrary } from './store';
import type { DeckDef, Lesson } from './types';

/** How long a lesson stays on screen before it counts as read. A quick flick past does not. */
export const READ_MS = 1500;
const TONES: readonly (keyof HeroSet)[] = ['butter', 'sky', 'rose', 'mint', 'sand', 'pop'];
/** Each post has its own colour, starting with the book's. */
const toneAt = (deck: DeckDef, n: number) => TONES[(TONES.indexOf(deck.tone) + n) % TONES.length]!;
const stepOf = (d: string) => d.replace(/^Spot it: /, '');

/** One round key under a lesson, with its name. */
function Key({ mark, label, says, on, onPress }: { mark: IconName | '♥' | 'flick'; label: string; says: string; on?: boolean; onPress: () => void }) {
  const hi = useHeroInk();
  return (
    <Pressable onPress={() => { haptic.tap(); onPress(); }} accessibilityRole={on === undefined ? 'button' : 'switch'} accessibilityState={on === undefined ? undefined : { checked: on }} accessibilityLabel={says}
      style={({ pressed }) => ({ flexGrow: 1, flexBasis: 64, minHeight: 72, alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? hi.ink : hi.chip }}>
        {mark === '♥' ? <T size={22} lh={26} color={on ? hi.on : hi.ink}>{on ? '♥' : '♡'}</T> : mark === 'flick' ? <Flame size={24} /> : <Icon name={mark} size={22} color={hi.ink} />}
      </View>
      <T size={13} lh={17} w={600} center color={hi.ink}>{label}</T>
    </Pressable>
  );
}

/** A post fills the page. Its text scrolls inside only when it is taller than the page (large fonts, small phones). */
function Post({ h, bg, children, foot }: { h: number; bg: string; children: React.ReactNode; foot: React.ReactNode }) {
  const [box, setBox] = useState(0);
  const [tall, setTall] = useState(0);
  return (
    <View style={{ height: h, backgroundColor: bg, paddingHorizontal: 24, paddingBottom: 12 }}>
      <ScrollView style={{ flex: 1 }} nestedScrollEnabled scrollEnabled={tall > box + 1} showsVerticalScrollIndicator={false}
        onLayout={(e) => setBox(e.nativeEvent.layout.height)} onContentSizeChange={(_w, t) => setTall(t)}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 12, gap: 16 }}>
        {children}
      </ScrollView>
      {foot}
    </View>
  );
}

const LessonPost = memo(function LessonPost({ l, h, bg, kept }: { l: Lesson; h: number; bg: string; kept: boolean }) {
  const hi = useHeroInk();
  const spot = l.d.startsWith('Spot it: ');
  const tryIt = () => {
    const id = addTodo({ title: l.d.replace(/^Spot it: /, 'Watch for: '), due: dayKey(), project: l.deck.name });
    toast('Added to today’s tasks.', { action: { label: 'Undo', onPress: () => removeTodo(id) } });
  };
  return (
    <Post h={h} bg={bg} foot={(
      <View style={{ flexDirection: 'row', gap: 4, paddingTop: 8 }}>
        <Key mark="♥" label={kept ? 'Kept' : 'Keep'} says="Keep this lesson" on={kept} onPress={() => useLibrary.getState().toggleKept(l.id)} />
        <Key mark="plus" label="Do today" says="Add to today’s tasks" onPress={tryIt} />
        <Key mark="flick" label="Ask Flick" says="Talk it through with Flick" onPress={() => go('Ai', { ask: `I just read this lesson from ${l.deck.name}: "${l.t}" ${l.l} How does it apply to my week?` })} />
        <Key mark="send" label="Share" says="Share this lesson" onPress={() => { void shareOut(`${l.q}\n\n${l.t}\n${l.l}\n\n${l.deck.name}, ${l.deck.by}`).catch(() => undefined); }} />
      </View>
    )}>
      <T size={17} lh={24} w={600} color={hi.sub}>{l.q}</T>
      {/* A small screen gets a smaller title, so the lesson under it still shows. */}
      <T size={h < 480 ? 30 : 40} lh={h < 480 ? 34 : 43} w={800} title em={-0.025} color={hi.ink} accessibilityRole="header">{l.t}</T>
      <T size={18} lh={27} color={hi.ink}>{l.l}</T>
      <View style={{ borderRadius: 22, backgroundColor: hi.chip, padding: 16 }}>
        <T size={14} lh={19} color={hi.sub}>{spot ? 'Spot it' : 'Try it today'}</T>
        <T size={17} lh={24} w={600} color={hi.ink} style={{ marginTop: 2 }}>{stepOf(l.d)}</T>
      </View>
    </Post>
  );
});

/** The last post: the book ends, and the cards begin. */
export function EndPost({ deck, total, h, bg, again }: { deck: DeckDef; total: number; h: number; bg: string; again: () => void }) {
  const hi = useHeroInk();
  const carded = useLibrary((s) => s.carded.includes(deck.key));
  return (
    <Post h={h} bg={bg} foot={null}>
      <T size={40} lh={43} w={800} title em={-0.025} color={hi.ink} accessibilityRole="header">{`That is all ${total}.`}</T>
      <T size={18} lh={27} color={hi.ink}>Now see what stuck. Each card asks, you answer, then you check.</T>
      <Btn label="Learn with cards" onPress={() => go('Lesson', { deck: deck.key, cards: '1' })} />
      <Btn kind="s" label={carded ? 'In your flash cards' : 'Add this deck to flash cards'} onPress={() => {
        const made = addToCards(deck);
        toast(made ? `${made} cards added. ${CARDS_A_DAY} come up each day.` : 'Already in your cards.');
      }} />
      <Btn kind="s" label="Read again" onPress={again} />
      {deck.note ? <T size={13} lh={18} color={hi.sub}>{deck.note}</T> : null}
    </Post>
  );
}

/** A whole book as a reel: every lesson is one full page, swipe up for the next. It ends, unlike the other kind. */
export function LessonReel({ deck, start }: { deck: DeckDef; start: number }) {
  const { c, pro } = useTheme();
  const hi = useHeroInk();
  const focused = useFocused();
  const list = useMemo(() => lessonsOf(deck), [deck]);
  const pages = useMemo<(Lesson | null)[]>(() => [...list, null], [list]);
  const [h, setH] = useState(0);
  const [n, setN] = useState(start);
  const kept = useLibrary((s) => s.kept);
  const ref = useRef<FlatList<Lesson | null>>(null);
  const bgAt = useCallback((i: number) => (pro ? c.paper : HERO[toneAt(deck, i)]), [pro, c.paper, deck]);
  const at = list[n];

  // Read means it stayed on screen for a moment.
  useEffect(() => {
    if (!at || !h) return undefined;
    const t = setTimeout(() => useLibrary.getState().markRead(at.id), READ_MS);
    return () => clearTimeout(t);
  }, [at, h]);

  // The page changed size (rotation, a folded phone opened): stay on the same lesson.
  const nRef = useRef(n);
  useEffect(() => { nRef.current = n; }, [n]);
  useEffect(() => { if (h) ref.current?.scrollToOffset({ offset: nRef.current * h, animated: false }); }, [h]);

  const jump = (i: number, animated = true) => ref.current?.scrollToOffset({ offset: i * h, animated });

  return (
    <Screen scroll={false} fab={false} bg={bgAt(n)} gap={0} style={{ paddingTop: 0, paddingHorizontal: 0 }}>
      {pro || !focused ? null : <StatusBar style="dark" />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8 }}>
        <Pressable onPress={() => back('Decks')} accessibilityRole="link" accessibilityLabel="Back to The shelf" style={{ width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={26} color={hi.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T size={18} lh={23} w={800} title color={hi.ink}>{deck.name}</T>
          <T size={14} lh={19} color={hi.sub}>{at ? `Lesson ${n + 1} of ${list.length}` : 'All lessons'}</T>
        </View>
        <Pressable onPress={() => { haptic.tap(); go('Lesson', { deck: deck.key, cards: '1' }); }} accessibilityRole="button" accessibilityLabel="Learn with cards"
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: hi.chip }}>
          <T size={15} lh={20} w={700} color={hi.ink}>Cards</T>
        </Pressable>
      </View>
      <View accessible={false} style={{ flexDirection: 'row', gap: 3, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 }}>
        {list.map((l, i) => <View key={l.id} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= n ? hi.ink : hi.line }} />)}
      </View>
      <View testID="lesson-reel" style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => { const next = Math.floor(e.nativeEvent.layout.height); if (next > 0 && next !== h) setH(next); }}>
        {h ? (
          <FlatList ref={ref} testID="lesson-pages" style={{ height: h, flexGrow: 0 }} data={pages} extraData={kept} keyExtractor={(l) => l?.id ?? 'end'} pagingEnabled showsVerticalScrollIndicator={false}
            getItemLayout={(_d, index) => ({ length: h, offset: h * index, index })} initialScrollIndex={start} initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3}
            scrollEventThrottle={32} onScroll={(e) => {
              const next = Math.max(0, Math.min(pages.length - 1, Math.round(e.nativeEvent.contentOffset.y / h)));
              if (next !== nRef.current) { nRef.current = next; setN(next); }
            }}
            renderItem={({ item, index }) => (item
              ? <LessonPost l={item} h={h} bg={bgAt(index)} kept={kept.includes(item.id)} />
              : <EndPost deck={deck} total={list.length} h={h} bg={bgAt(index)} again={() => jump(0, false)} />)} />
        ) : null}
      </View>
      {at ? (
        <Pressable onPress={() => { haptic.tap(); jump(n + 1); }} accessibilityRole="button" accessibilityLabel={n + 1 < list.length ? 'Next lesson' : 'Finish the book'}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <T size={14} lh={19} w={600} color={hi.sub}>{n + 1 < list.length ? 'Swipe up for the next lesson' : 'Swipe up to finish'}</T>
        </Pressable>
      ) : null}
    </Screen>
  );
}
