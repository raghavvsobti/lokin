import '@/features/cards/selectors';
import '@/features/words/selectors';
import '@/features/journal/selectors';
import '@/features/goals/selectors';
import '@/features/reading/selectors';
import '@/features/recap/selectors';
import '@/features/zen/selectors';
import '@/features/manifest/selectors';
import '@/features/grow/selectors';
import '@/features/screentime/selectors';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { Image, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { plural } from '@/lib/format';
import { uriOf } from '@/lib/media';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { Rise, Springy } from '@/features/fx/motion';
import { skillsLine } from '@/features/grow/logic';
import { useStat } from '@/lib/stats';
import { diffDays, useDayKey } from '@/lib/time';
import { AllCardsSheet } from '@/features/cards/AllCardsSheet';
import { GradeBtn, Strong } from '@/features/cards/parts';
import { useCardSession } from '@/features/cards/session';
import { dueText, GRADE_LABEL, GRADES, inLabel, nextInterval, type Grade } from '@/features/cards/srs';
import { dueCards, useCards, type FlashCard } from '@/features/cards/store';
import { isOn } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { DECKS, lessonFor } from '@/features/library/logic';
import { useLibrary } from '@/features/library/store';
import { useMemories } from '@/features/memories/store';
import { useStories } from '@/features/stories/store';
import { hm } from '@/features/screentime/store';
import { HERO } from '@/theme';
import { StatTile } from '@/features/bento/Tile';
import { Bento, Cell, useBp, colsOf } from '@/features/bento/Grid';
import { Btn, Group, Hero, Icon, IconBtn, Pills, Screen, Section, Sheet, T, TabHeader, toast, type IconName } from '@/ui';

/** Artboard: design/screens/Cards.dc.html (Brain tab root) */

const lead = (n: IconName) => <Icon name={n} size={22} />;
const ALL = 'All decks';

function FlashHero({ today, hidden }: { today: string; hidden: readonly string[] }) {
  const allCards = useCards((s) => s.cards);
  const cards = useMemo(() => (hidden.length ? allCards.filter((c) => !hidden.includes(c.deckId)) : allCards), [allCards, hidden]);
  const decks = useCards((s) => s.decks);
  const reviews = useCards((s) => s.reviews);
  const filterId = useCards((s) => s.filterDeckId);
  const { grade, undoGrade, removeCard, restoreCard } = useCards.getState();
  const requeue = useCardSession((s) => s.requeue);
  const [back, setBack] = useState(false);
  const [menu, setMenu] = useState<FlashCard | null>(null);
  const [listOpen, setListOpen] = useState(false);

  useEffect(() => useCardSession.getState().open(today), [today]);

  const deckId = filterId && !hidden.includes(filterId) && decks.some((d) => d.id === filterId && d.deletedAt === null) ? filterId : null;
  const { card, due, doneCount } = useMemo(() => {
    const dueNow = dueCards(cards, today, deckId);
    const byId = new Map(cards.map((c) => [c.id, c]));
    const again = requeue.map((id) => byId.get(id)).filter((c): c is FlashCard => !!c && c.deletedAt === null && (deckId === null || c.deckId === deckId) && !dueNow.some((d) => d.id === c.id));
    const done = new Set(reviews.filter((r) => r.deletedAt === null && r.day === today && (deckId === null || byId.get(r.cardId)?.deckId === deckId)).map((r) => r.cardId));
    return { card: dueNow[0] ?? again[0], due: dueNow.length, doneCount: done.size };
  }, [cards, reviews, requeue, today, deckId]);

  const all = live(cards).filter((c) => deckId === null || c.deckId === deckId);
  const deckName = card ? decks.find((d) => d.id === card.deckId)?.name ?? 'Cards' : 'Cards';
  const total = doneCount + due;
  const n = Math.min(doneCount + 1, Math.max(total, 1));
  const next = all.map((c) => c.dueDay).sort()[0];
  const tomorrow = all.filter((c) => c.dueDay === next && diffDays(today, next!) <= 1).length;

  const onGrade = (g: Grade) => {
    if (!card) return;
    const row = grade(card.id, g);
    if (!row) return;
    haptic[g === 'forgot' ? 'warning' : 'success']();
    if (g === 'forgot') useCardSession.getState().later(card.id);
    else useCardSession.getState().clear(card.id);
    setBack(false);
    toast(`Graded ${GRADE_LABEL[g]}.`, { action: { label: 'Undo', onPress: () => {
      undoGrade(row.id);
      if (g === 'forgot') useCardSession.getState().clear(card.id);
    } } });
  };

  const del = (c: FlashCard) => {
    removeCard(c.id);
    setMenu(null);
    toast('Card deleted.', { action: { label: 'Undo', onPress: () => restoreCard(c.id) } });
  };

  return (
    <>
      {!all.length ? (
        <Hero bg={HERO.pop} pad={0} style={{ borderRadius: 28, paddingVertical: 20, paddingHorizontal: 24, gap: 12 }}>
          <T size={26} lh={32} w={700} title em={-0.02}>Deck is empty</T>
          <T size={15} lh={20} color="sub">Make a card and it lives here</T>
          <Btn label="Make a card" onPress={() => go('CardAdd')} />
        </Hero>
      ) : !card ? (
        <Hero bg={HERO.pop} pad={0} style={{ borderRadius: 28, paddingVertical: 20, paddingHorizontal: 24, gap: 6 }}>
          <T size={15} lh={20} color="sub">{doneCount > 0 ? `${doneCount} reviewed today` : deckId ? deckName : 'Cards'}</T>
          <T size={26} lh={32} w={700} title em={-0.02}>Nothing due. Nice.</T>
          <T size={15} lh={20} color="sub">{next ? `Next one is due ${dueText(Math.max(1, diffDays(today, next)))}${tomorrow > 1 ? `. ${tomorrow} are due tomorrow` : ''}` : 'Cards come back when they are due'}</T>
          <View style={{ marginTop: 8 }}><Btn label="Add another card" kind="s" onPress={() => go('CardAdd')} /></View>
        </Hero>
      ) : (
        <Springy onPress={() => setBack((b) => !b)} onLongPress={() => setMenu(card)} accessibilityRole="button" to={0.97}
          accessibilityLabel={back ? `Back: ${card.back}` : `Card, front: ${card.front}. Double tap to reveal.`}
          accessibilityHint="Long press for edit and delete" tilt={back ? '0.8deg' : '-1.2deg'}>
          <Hero bg={HERO.pop} pad={0} style={{ borderRadius: 28, paddingVertical: 20, paddingHorizontal: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T size={15} lh={20} color="sub" style={{ flexShrink: 1 }}>{deckName}</T>
              <T size={15} lh={20} color="sub">{`${n} of ${Math.max(total, n)}`}</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <T size={26} lh={32} w={700} title em={-0.02} style={{ flex: 1 }}>{back ? card.back : card.front}</T>
              {card.picture || card.legacyPicture ? (
                <Image source={{ uri: card.picture ? uriOf(card.picture) : card.legacyPicture }} style={{ width: 56, height: 56, borderRadius: 14 }} accessibilityLabel="Card picture" />
              ) : null}
            </View>
            <T size={15} lh={20} color="sub">{back ? 'The answer' : 'Tap to flip it'}</T>
          </Hero>
        </Springy>
      )}
      {card && !back ? <Btn label="Flip" onPress={() => setBack(true)} /> : null}
      {card && back ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {GRADES.map((g) => (
            <GradeBtn key={g} label={GRADE_LABEL[g]} sub={inLabel(nextInterval(card.interval, g))} dark={g === 'easy'} onPress={() => onGrade(g)} />
          ))}
        </View>
      ) : null}
      {all.length ? <Btn label="All cards" kind="s" onPress={() => setListOpen(true)} /> : null}
      <AllCardsSheet open={listOpen} onClose={() => setListOpen(false)} />
      <Sheet open={!!menu} onClose={() => setMenu(null)} title="This card">
        <Btn label="Edit card" onPress={() => { const id = menu?.id; setMenu(null); if (id) go('CardAdd', { id }); }} />
        <Btn label="Delete card" kind="s" onPress={() => menu && del(menu)} />
      </Sheet>
    </>
  );
}

const NONE: readonly string[] = [];

export default function Brain() {
  const today = useDayKey();
  const allDecks = useCards((s) => s.decks);
  const hidden = useStat('cards.hiddenDecks') ?? NONE;
  const decks = live(allDecks).filter((d) => !hidden.includes(d.id));
  const filterId = useCards((s) => s.filterDeckId);
  const setFilter = useCards.getState().setFilter;
  const first = useStat('words.firstToday');
  const streak = useStat('journal.streak');
  const goals = useStat('goals.activeCount');
  const page = useStat('reading.currentPage');
  const zen = useStat('zen.streak');
  const said = useStat('manifest.streak');
  const skills = useStat('grow.skillCount');
  const isNew = useStat('recap.hasNew');
  const range = useStat('recap.latestRange');
  const screen = useStat('screentime.today');
  const memories = useMemories((s) => s.memories);
  const kept = useMemo(() => live(memories).length, [memories]);
  const stories = useStories((s) => s.stories);
  const told = useMemo(() => live(stories).length, [stories]);

  const lessonsRead = useLibrary((s) => s.read.length);
  const lesson = lessonFor(today);

  const off = useDiscover((s) => s.off);
  // A place that is switched off leaves its row out. A section with no rows left leaves out too.
  const blocks = [
    { title: 'Daily pages', rows: [
      { lead: lead('learn'), title: 'The shelf', sub: lesson.q, trail: lessonsRead ? `${lessonsRead} read` : `${DECKS.length} decks`, to: 'Decks' },
      { lead: lead('learn'), title: 'Word drop', trail: first ? <Strong color="ink">{first}</Strong> : 'Set up', to: 'Words' },
      { lead: lead('pen'), title: 'Journal', trail: streak == null ? 'Start' : plural(streak, 'day'), to: 'Journal' },
      { lead: lead('heart'), title: 'Memories', trail: kept ? `${kept} kept` : 'Save one', to: 'Memories' },
      { lead: lead('pen'), title: 'Stories', trail: told ? plural(told, 'story', 'stories') : 'Write one', to: 'Stories' },
      { lead: lead('moon'), title: 'Zen mode', trail: zen == null ? 'Start' : plural(zen, 'day'), to: 'Meditate' },
      { lead: lead('flag'), title: 'Manifest it', trail: said == null ? 'Start' : `Said ${plural(said, 'day')}`, to: 'Manifest' },
    ] },
    { title: 'The long game', rows: [
      { lead: lead('flag'), title: 'Big W’s', trail: goals == null ? 'Add one' : `${goals} active`, to: 'Goals' },
      { lead: lead('learn'), title: 'Reading era', trail: page ? `Page ${page.page}` : 'Pick a book', to: 'Reading' },
      { lead: lead('grow'), title: 'Level up', trail: skillsLine(skills ?? 0), to: 'Grow' },
    ] },
    { title: 'Receipts', rows: [
      { lead: lead('clock'), title: 'Screen time', trail: screen == null ? 'Set up' : hm(screen), to: 'ScreenTime' },
      { lead: lead('chart'), title: 'The recap', trail: isNew ? 'New' : range ?? 'Soon', to: 'Report' },
    ] },
  ].map((b) => ({ ...b, rows: b.rows.filter((r) => isOn(off, r.to)) })).filter((b) => b.rows.length > 0);

  const bp = useBp();
  const wide = bp !== 'phone';
  const streaks = [
    ...(streak != null ? [{ n: String(streak), of: streak === 1 ? 'day journaling' : 'days journaling' }] : []),
    ...(zen != null ? [{ n: String(zen), of: zen === 1 ? 'day of zen' : 'days of zen' }] : []),
    ...(said != null ? [{ n: String(said), of: said === 1 ? 'day manifesting' : 'days manifesting' }] : []),
  ];
  const picked = decks.find((d) => d.id === filterId)?.name ?? ALL;

  if (wide) {
    return (
      <Screen tab="learn" header={<TabHeader title="Brain" right={<IconBtn icon="plus" label="Make a card" onPress={() => go('CardAdd')} />} />}>
        <Bento>
          {decks.length > 1 ? (
            <Cell span={3}><Pills wrap options={[ALL, ...decks.map((d) => d.name)]} value={picked} onChange={(v) => setFilter(decks.find((d) => d.name === v)?.id ?? null)} /></Cell>
          ) : null}
          <Cell span={streaks.length ? 2 : 3}><Rise index={0} style={{ gap: 12 }}><FlashHero today={today} hidden={hidden} /></Rise></Cell>
          {streaks.length ? <Cell span={1}><StatTile label="Streaks" bg={HERO.butter} stats={streaks} row={bp !== 'wide'} /></Cell> : null}
          {blocks.map((b, i) => (
            <Cell key={b.title} span={b.rows.length >= 5 ? 2 : 1}>
              <Rise index={1 + i * 2}>
                <View style={{ gap: 12 }}>
                  <Section title={b.title} />
                  {b.rows.length >= 5 ? (
                    <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
                      {[b.rows.slice(0, Math.ceil(b.rows.length / 2)), b.rows.slice(Math.ceil(b.rows.length / 2))].map((g, k) => <View key={k} style={{ flex: 1, minWidth: 0 }}><Group rows={g} /></View>)}
                    </View>
                  ) : <Group rows={b.rows} />}
                </View>
              </Rise>
            </Cell>
          ))}
        </Bento>
      </Screen>
    );
  }

  return (
    <Screen tab="learn" header={<TabHeader title="Brain" right={<IconBtn icon="plus" label="Make a card" onPress={() => go('CardAdd')} />} />}>
      {decks.length > 1 ? (
        <Pills wrap options={[ALL, ...decks.map((d) => d.name)]} value={picked} onChange={(v) => setFilter(decks.find((d) => d.name === v)?.id ?? null)} />
      ) : null}
      <Rise index={0} style={{ gap: 12 }}><FlashHero today={today} hidden={hidden} /></Rise>
      {blocks.map((b, i) => (
        <Fragment key={b.title}>
          <Rise index={1 + i * 2}><Section title={b.title} /></Rise>
          <Rise index={2 + i * 2}><Group rows={b.rows} /></Rise>
        </Fragment>
      ))}
    </Screen>
  );
}
