import '@/features';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Linking, PanResponder, useWindowDimensions, View } from 'react-native';

import { canListContacts, listContacts } from '@/features/squad/contacts';
import { deckOf, numbersOf, searchDeck, splitNumbers, type ContactCard } from '@/features/squad/links';
import { CALLING_CODES, firstName, fmtDM, normalizePhone } from '@/features/squad/logic';
import { RELS, useSquad, type Rel } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useLocalePrefs } from '@/lib/settings';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { go } from '@/lib/routes';
import { Btn, Card, Chips, EmptyState, Field, Header, Icon, NavBtn, Screen, T, TextBtn, toast } from '@/ui';

/** Artboard: design/screens/ContactSwipe.dc.html */

/** How far a card travels before letting go counts as a decision. */
const THROW = 110;

function Face({ name }: { name: string }) {
  return (
    <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#fbf8f1', borderWidth: 2, borderColor: ON_HERO, alignItems: 'center', justifyContent: 'center' }}>
      <T size={42} lh={48} w={800} title color={ON_HERO}>{(name.trim()[0] ?? '?').toUpperCase()}</T>
    </View>
  );
}

function Stamp({ text, color, opacity, side }: { text: string; color: string; opacity: Animated.AnimatedInterpolation<number>; side: 'left' | 'right' }) {
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 18, [side]: 18, opacity, transform: [{ rotate: side === 'left' ? '-12deg' : '12deg' }], borderWidth: 3, borderColor: color, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 }}>
      <T size={22} lh={30} w={800} title color={color}>{text}</T>
    </Animated.View>
  );
}

function CardFace({ c, bg }: { c: ContactCard; bg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 28, borderWidth: 1.5, borderColor: ON_HERO, padding: 24, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <Face name={c.name} />
      <T size={28} lh={34} w={800} title center color={ON_HERO}>{c.name}</T>
      {c.phone ? <T size={17} lh={22} center color={ON_HERO}>{numbersOf(c).join('\n')}</T> : null}
      {c.birthday ? <T size={16} lh={21} w={600} center color={ON_HERO}>{`🎂 ${fmtDM(c.birthday)}`}</T> : null}
      {c.insta ? <T size={15} lh={20} center color={ON_HERO}>{`@${c.insta}`}</T> : null}
    </View>
  );
}

export default function ContactSwipe() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const { region } = useLocalePrefs();
  const people = useSquad((s) => s.people);
  const skips = useSquad((s) => s.contactSkips);
  const [cards, setCards] = useState<ContactCard[] | 'denied' | null>(null);
  const [rel, setRel] = useState<Rel>('Friend');
  const [added, setAdded] = useState(0);
  const [q, setQ] = useState('');
  const [last, setLast] = useState<{ id: string; name: string } | null>(null);
  const pos = useRef(new Animated.ValueXY()).current;

  const load = () => { setCards(null); listContacts().then(setCards, () => setCards([])); };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const deck = useMemo(() => (Array.isArray(cards) ? deckOf(cards, people, skips ?? []) : []), [cards, people, skips]);
  const shown = useMemo(() => searchDeck(deck, q), [deck, q]);
  const top = shown[0];

  const act = (card: ContactCard, dir: 1 | -1) => {
    const s = useSquad.getState();
    if (dir === 1) {
      const id = s.addPerson({
        name: card.name, rel, contactId: card.id, ...(card.ids ? { contactIds: card.ids } : {}), insta: card.insta,
        ...splitNumbers(numbersOf(card).map((n) => normalizePhone(n, CALLING_CODES[region]))),
        birthday: card.birthday,
      });
      haptic.success();
      setAdded((n) => n + 1);
      setLast({ id, name: firstName(card.name) });
      toast(`${firstName(card.name)} joined your squad.`, { action: { label: 'Undo', onPress: () => { useSquad.getState().deletePerson(id); setAdded((n) => Math.max(0, n - 1)); setLast((l) => (l?.id === id ? null : l)); } } });
    } else {
      const ids = [card.id, ...(card.ids ?? [])];
      ids.forEach(s.skipContact);
      haptic.tap();
      toast(`Skipped ${firstName(card.name)}.`, { action: { label: 'Undo', onPress: () => ids.forEach((x) => useSquad.getState().unskipContact(x)) } });
    }
  };

  // The handlers below outlive renders, so they read the card on top through a ref.
  const topRef = useRef<ContactCard | undefined>(top);
  topRef.current = top;
  const busy = useRef(false);
  const decide = (dir: 1 | -1) => {
    const card = topRef.current;
    if (!card || busy.current) return;
    busy.current = true;
    Animated.timing(pos, { toValue: { x: dir * width * 1.4, y: 40 }, duration: 220, useNativeDriver: false }).start(() => {
      act(card, dir);
      pos.setValue({ x: 0, y: 0 });
      busy.current = false;
    });
  };
  const decideRef = useRef(decide);
  decideRef.current = decide;

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_e, g) => pos.setValue({ x: g.dx, y: g.dy * 0.3 }),
    onPanResponderRelease: (_e, g) => {
      if (g.dx > THROW || g.vx > 0.8) decideRef.current(1);
      else if (g.dx < -THROW || g.vx < -0.8) decideRef.current(-1);
      else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
    },
    onPanResponderTerminate: () => Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start(),
  })).current;

  const rotate = pos.x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-14deg', '0deg', '14deg'] });
  const yes = pos.x.interpolate({ inputRange: [0, THROW], outputRange: [0, 1], extrapolate: 'clamp' });
  const no = pos.x.interpolate({ inputRange: [-THROW, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const count = q.trim() ? plural(shown.length, 'match', 'matches') : `${plural(deck.length, 'person', 'people')} to go`;
  const header = <Header title="From your contacts" sub={Array.isArray(cards) && deck.length ? count : undefined} back={{ label: 'Squad', to: 'People' }} right={added ? <NavBtn label="Done" to="People" /> : undefined} />;
  const search = deck.length > 8 || q ? (
    <Card padH={16} padV={4}>
      <Field value={q} onChangeText={setQ} placeholder="Find someone" accessibilityLabel="Find someone" autoCorrect={false} returnKeyType="search" />
    </Card>
  ) : null;

  if (!canListContacts) {
    return <Screen header={header}><EmptyState icon="people" title="Your contacts open on the phone." body="In the phone app, swipe right on people to add them to your squad and left to skip." /></Screen>;
  }
  if (cards === 'denied') {
    return (
      <Screen header={header}>
        <EmptyState icon="people" title="Betterish can't see your contacts." body="Allow Contacts for Betterish in your phone settings, then come back. They stay on this phone." action={{ label: 'Open settings', onPress: () => { void Linking.openSettings(); } }} />
        <Btn label="Try again" kind="s" onPress={load} />
      </Screen>
    );
  }
  if (cards === null) {
    return <Screen header={header}><T color="sub" center style={{ marginTop: 40 }}>Opening your contacts…</T></Screen>;
  }
  if (!top && q.trim() && deck.length) {
    return (
      <Screen header={header} gap={16}>
        {search}
        <EmptyState icon="people" title={`No one called "${q.trim()}" in your contacts.`} body="Check the spelling, or clear the search to keep swiping." />
        <Btn label="Clear search" kind="s" onPress={() => setQ('')} />
      </Screen>
    );
  }
  if (!top) {
    return (
      <Screen header={header}>
        <EmptyState icon="heart" title="That's everyone." body={added ? `${plural(added, 'person', 'people')} joined your squad. New contacts show up here next time.` : 'Everyone in your phone is either in your squad or skipped.'} action={{ label: 'See your squad', to: 'People' }} />
      </Screen>
    );
  }

  const next = shown[1];
  return (
    <Screen header={header} gap={16}>
      {search}
      <T size={15} lh={20} color="sub">Swipe right to add, left to skip. Your contacts stay on this phone.</T>
      <View style={{ minHeight: 340 }}>
        {next ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 10, transform: [{ scale: 0.95 }], opacity: 0.7 }}>
            <CardFace c={next} bg={HERO.sky} />
          </View>
        ) : null}
        <Animated.View key={top.id} {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={`${top.name}. Swipe right to add, left to skip`}
          accessibilityActions={[{ name: 'increment', label: 'Add to squad' }, { name: 'decrement', label: 'Skip' }]}
          onAccessibilityAction={(e) => decide(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          style={{ transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }}>
          <CardFace c={top} bg={HERO.butter} />
          <Stamp text="ADD" color="#1f8a4c" opacity={yes} side="left" />
          <Stamp text="SKIP" color={c.danger} opacity={no} side="right" />
        </Animated.View>
      </View>
      <Card padH={16} padV={12}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 8 }}>Adds them as</T>
        <Chips single options={RELS} values={[rel]} onToggle={(v) => setRel(v)} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Btn label="Skip" kind="s" onPress={() => decide(-1)} style={{ flex: 1 }} />
        <Btn label="Add to squad" onPress={() => decide(1)} style={{ flex: 1 }} />
      </View>
      {last ? <TextBtn label={`Open ${last.name}`} onPress={() => go('Person', { id: last.id })} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <Icon name="lock" size={16} color={c.sub} />
        <T size={13} lh={18} color="sub">Only people you add are saved. Nothing leaves your phone.</T>
      </View>
    </Screen>
  );
}
