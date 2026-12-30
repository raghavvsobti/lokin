import * as Router from 'expo-router';
import { useLocalSearchParams } from 'expo-router';
import '@/features/squad/selectors';
import '@/features/kids/selectors';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { birthdayWhen, daysUntil, dueLabel, firstName, heroPeople, lastSpokeLabel, openWhatsApp, rewrite, wishOf, wishYear } from '@/features/squad/logic';
import { openBotim } from '@/features/squad/apps';
import { callWays } from '@/features/squad/links';
import { Rise, Springy } from '@/features/squad/motion';
import { pickOrbit, zoneOf, type Zone } from '@/features/squad/orbit';
import { OrbitStage, zoneTint } from '@/features/squad/OrbitStage';
import { Face, FaceStrip } from '@/features/squad/parts';
import { buildEntries, ghostOrder, holdOrder, nameOrder, relOf, search, type Entry, type Section as ListSection } from '@/features/squad/roster';
import { BigSquad, NoHits, PlainSections, SquadSearch, type RowActions } from '@/features/squad/SquadList';
import { pingLine, pingPick, relTabs, squadLine, stripFaces, type PingPick, type RelTab } from '@/features/squad/vibe';
import { useSquad, type Birthday, type Person } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { openExactAlarmSettings, useNotifyStatus } from '@/lib/notify';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { addDays, diffDays, now, useDayKey } from '@/lib/time';
import { isOn } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { useSettings } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { Tile } from '@/features/bento/Tile';
import { Bento, Cell, useBp, colsOf } from '@/features/bento/Grid';
import { upcomingBirthdays } from '@/features/squad/NextBirthday';
import { BirthdayRail, FaceWall, GhostRail, Shortcuts, type Shortcut } from '@/features/squad/board';
import { ActionKey, type MarkKind } from '@/features/squad/keys';
import { useNumberPick } from '@/features/squad/numbers';
import { canTrack } from '@/features/squad/talk';
import { Suggestions, TrackSheet, useTrackRow } from '@/features/squad/TalkParts';
import { Btn, Card, EmptyState, Field, Group, Hero, Icon, IconBtn, Screen, Section, Sheet, T, TabHeader, toast } from '@/ui';
import { openUrl } from '@/lib/open-url';

/** Artboard: design/screens/People.dc.html (Squad tab root). */

/** Hero message edits are written to the store 400 ms after the last key. */
export const WISH_DEBOUNCE_MS = 400;

function WishCard({ p, today }: { p: Person & { birthday: Birthday }; today: string }) {
  const { updatePerson, markWished } = useSquad.getState();
  const [text, setText] = useState(() => wishOf(p));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = (v: string) => { clearTimeout(timer.current); timer.current = undefined; if (v !== wishOf(useSquad.getState().people.find((x) => x.id === p.id) ?? p)) updatePerson(p.id, { wish: v }); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const edit = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(v), WISH_DEBOUNCE_MS);
  };
  const again = () => { const v = rewrite({ ...p, wish: text }); setText(v); flush(v); };
  const hi = useHeroInk();
  return (
    <>
      {/* The wish sits in a speech bubble: it is a message, so it looks like one. Tap it to edit. */}
      <View style={{ marginTop: 12, backgroundColor: hi.chip, borderRadius: 20, borderBottomLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 10 }}>
        <T size={13} lh={18} color="sub" style={{ marginBottom: 2 }}>Message</T>
        <Field value={text} onChangeText={edit} onBlur={() => timer.current && flush(text)} multiline size={17} lh={24} accessibilityLabel="Message" style={{ minHeight: 48 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn label="Open WhatsApp" onPress={async () => { flush(text); await openWhatsApp(text, p.phone); markWished(p.id, wishYear(p.birthday, today)); }} style={{ flex: 1 }} />
        <Btn label="Rewrite" kind="s" onPress={again} />
      </View>
    </>
  );
}

/** A birthday tonight or today, with the wish ready to send. `onOpen` makes it one line: only one wish is open at a time. */
function BirthdayHero({ p, today, onOpen }: { p: Person & { birthday: Birthday }; today: string; onOpen?: () => void }) {
  const hi = useHeroInk();
  const title = `${firstName(p.name)}’s birthday`;
  const when = birthdayWhen(p.birthday, today);
  return (
    <Hero bg={HERO.rose}>
      <Pressable onPress={onOpen ?? (() => go('Person', { id: p.id }))} accessibilityRole={onOpen ? 'button' : 'link'} accessibilityLabel={`${title}, ${when}`} accessibilityHint={onOpen ? 'Opens the wish' : undefined} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: onOpen ? 48 : 60 }}>
        <View>
          <Face p={p} size={onOpen ? 44 : 56} font={onOpen ? 18 : 22} />
          <View style={{ position: 'absolute', right: -4, bottom: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: hi.ink, borderWidth: 2, borderColor: HERO.rose, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="gift" size={13} color={hi.on} sw={2.1} />
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T size={22} lh={27} w={700} title em={-0.01}>{title}</T>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: hi.soft, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 }}>
            <Icon name="clock" size={13} color={hi.ink} sw={2.1} />
            <T size={13} lh={18} w={700}>{when}</T>
          </View>
        </View>
        {onOpen ? <Icon name="go" size={18} color={hi.ink} /> : null}
      </Pressable>
      {onOpen ? null : <WishCard key={p.id} p={p} today={today} />}
    </Hero>
  );
}

function ExactNote() {
  return (
    <Card style={{ gap: 8 }}>
      <T size={15} lh={20}>Exact alarms are off. Wishes may arrive a few minutes late.</T>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn kind="s" label="Open settings" onPress={() => { useSquad.getState().seeExactNote(); void openExactAlarmSettings(); }} />
        <Btn kind="s" label="Got it" onPress={() => useSquad.getState().seeExactNote()} />
      </View>
    </Card>
  );
}

const DICE = '<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" stroke-width="2.600"/>';

/**
 * One person and the four things you can do about them, as a bar of icons: WhatsApp, Call, Botim, or
 * say you already spoke. It opens on the friend you owe a message. The colour is their ring on the orbit.
 */
function WhoToPing({ pick, zone = 'late', due = null, onNext, onSpoke }: { pick: PingPick; zone?: Zone; due?: number | null; /** Steps to the next face on the orbit. */ onNext?: () => void; onSpoke?: () => void }) {
  const hi = useHeroInk();
  const { person: p, daysLate, since } = pick;
  const n = firstName(p.name);
  const ways = callWays(p.phone);
  const late = zone === 'late';
  const line = late ? pingLine(p.name, since) : `${lastSpokeLabel(since)}.`;
  const label = late ? `Who to ping: ${p.name}. ${line}` : `${p.name}. ${line}`;
  const tag = daysLate > 0 ? `${plural(daysLate, 'day')} late` : due === 0 ? 'Today' : due !== null ? `Call ${dueLabel(due).toLowerCase()}` : null;
  const spoke = () => { weSpoke(p); onSpoke?.(); };
  const { withNumber, sheet } = useNumberPick();
  const botim = async (phone: string) => {
    const r = await openBotim(phone);
    toast(r === 'opened' ? 'Number copied. Paste it in Botim.' : 'Botim is not on this phone.');
  };
  const key = (kind: MarkKind, title: string, says: string, hint: string, run: () => void) => (
    <ActionKey key={kind} kind={kind} title={title} says={says} hint={hint} onPress={run} ink={hi.ink} on={hi.on} />
  );
  return (
    <Hero bg={zoneTint(zone)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}>
        <T size={13} lh={18} w={800} style={{ flex: 1, letterSpacing: 0.6, textTransform: 'uppercase' }}>{late ? 'Who to ping' : zone === 'soon' ? 'Coming up' : 'You two are good'}</T>
        {tag ? (
          <View style={{ backgroundColor: hi.ink, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 }}>
            <T size={13} lh={18} w={700} color={hi.on}>{tag}</T>
          </View>
        ) : null}
        {onNext ? (
          <Springy onPress={onNext} hitSlop={6} accessibilityRole="button" accessibilityLabel="Next person" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: hi.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="go" size={17} color={hi.ink} sw={2.2} />
          </Springy>
        ) : null}
      </View>
      <Rise key={p.id}>
        <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="link" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 68, marginTop: 8 }}>
          {/* Cream with an ink edge: a sticker colour can match the hero and vanish into it. */}
          <View style={{ borderRadius: 42, borderWidth: 2.5, borderColor: hi.ink, padding: 2 }}><Face p={p} size={60} font={24} bg="#fbf8f1" /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T size={26} lh={30} w={700} title em={-0.02}>{p.name}</T>
            <T size={15} lh={20}>{line}</T>
          </View>
        </Pressable>
      </Rise>
        {/* Four equal keys, each the mark of its app. At big font sizes they wrap to a second line, words whole. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 10 }}>
          {ways.length ? [
            key('whatsapp', 'WhatsApp', `WhatsApp ${n}`, 'Opens your chat', () => withNumber(p, (ph) => void openWhatsApp('', ph))),
            key('call', 'Call', `Call ${n}`, 'Uses your SIM', () => withNumber(p, dialIt)),
            key('botim', 'Botim', `Botim ${n}`, 'Opens Botim, number copied', () => withNumber(p, (ph) => void botim(ph))),
          ] : <Btn label="Add their number" onPress={() => go('PersonAdd', { id: p.id, open: 'phone' })} style={{ flexGrow: 3, flexBasis: 180 }} />}
          {key('spoke', 'We spoke', `We spoke, ${n}`, 'Logs a chat today', spoke)}
        </View>
        {sheet}
    </Hero>
  );
}

/** Friends, Family, Relatives, Work: one tap filters both lists below. Scrolls sideways at big font sizes. */
function RelTabs({ tabs, value, onChange }: { tabs: RelTab[]; value: RelTab['key']; onChange: (k: RelTab['key']) => void }) {
  const { c } = useTheme();
  const bp = useBp();
  const wide = bp !== 'phone';
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={wide ? undefined : { marginHorizontal: -16, marginTop: 4 }} contentContainerStyle={{ gap: 8, paddingHorizontal: wide ? 0 : 16 }}>
      {tabs.map((t) => {
        const sel = t.key === value;
        return (
          <Springy key={t.key} onPress={() => { if (!sel) { haptic.tap(); onChange(t.key); } }} accessibilityRole="tab" accessibilityState={{ selected: sel }} accessibilityLabel={`${t.label}, ${t.n}`}
            style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: sel ? c.ink : c.card, borderWidth: 1.5, borderColor: sel ? c.ink : c.line }}>
            <T size={15} lh={20} w={600} color={sel ? c.onink : c.ink}>{t.label}</T>
            <T size={13} lh={18} w={700} color={sel ? c.onink : c.sub}>{String(t.n)}</T>
          </Springy>
        );
      })}
    </ScrollView>
  );
}

/** Open the dialer on one number. */
function dialIt(phone: string) {
  const u = callWays(phone)[0]?.url;
  if (u) void openUrl(u).catch(() => toast('Could not open the dialer.'));
}

/** Log a call in one tap, with Undo. Shared by the hero, the row button and the quick sheet. */
function weSpoke(p: Person) {
  const id = useSquad.getState().logCall(p.id, now());
  haptic.success();
  toast(`${firstName(p.name)} is off your guilt list.`, { ms: 6000, action: { label: 'Undo', onPress: () => useSquad.getState().removeCall(id) } });
}

/** Hold a face or a row: everything you would open their page for, one tap away. */
function QuickSheet({ p, since, onClose }: { p: Person | null; since: number | null; onClose: () => void }) {
  const has = !!p && callWays(p.phone).length > 0;
  const run = (fn: () => void) => () => { onClose(); fn(); };
  const { withNumber, sheet } = useNumberPick();
  return (
    <>
    <Sheet open={p !== null} onClose={onClose} title={p?.name ?? ''}>
      {p ? (
        <>
          <T size={15} lh={20} color="sub">{lastSpokeLabel(since)}</T>
          {/* The same marks as Who to ping, so one action looks the same everywhere. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
            {has ? (
              <>
                <ActionKey kind="whatsapp" title="WhatsApp" says="WhatsApp" hint="Opens your chat" onPress={run(() => withNumber(p, (ph) => void openWhatsApp('', ph)))} />
                <ActionKey kind="call" title="Call" says="Call" hint="Uses your SIM" onPress={run(() => withNumber(p, dialIt))} />
                <ActionKey kind="botim" title="Botim" says="Botim" hint="Opens Botim, number copied" onPress={run(() => withNumber(p, (ph) => void openBotim(ph).then((r) => toast(r === 'opened' ? 'Number copied. Paste it in Botim.' : 'Botim is not on this phone.'))))} />
              </>
            ) : <Btn label="Add their number" onPress={run(() => go('PersonAdd', { id: p.id, open: 'phone' }))} style={{ flexGrow: 3, flexBasis: 180 }} />}
            <ActionKey kind="spoke" title="We spoke" says="We spoke" hint="Logs a chat today" onPress={run(() => weSpoke(p))} />
          </View>
          <Btn label="Open profile" kind="s" onPress={run(() => go('Person', { id: p.id }))} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Btn label="Merge" kind="s" onPress={run(() => go('Person', { id: p.id, manage: 'merge' }))} style={{ flexGrow: 1 }} />
            <Btn label="Delete" kind="s" onPress={run(() => go('Person', { id: p.id, manage: 'delete' }))} style={{ flexGrow: 1 }} />
          </View>
        </>
      ) : null}
    </Sheet>
    {sheet}
    </>
  );
}

const MAX_HEROES = 3;
/** Group-style lists stay plain up to this many people. Past it the lists are virtualised. */
const VIRTUAL_FROM = 30;
/** The search bar shows from this many people: with two or more there is someone to look for. */
export const SEARCH_FROM = 2;
/** On a big squad Don’t ghost them shows this many, then "Show more". Everyone is never further than this away. */
/** The face strip holds the people who need you first. The rest are in the lists below. */
const STRIP_MAX = 24;

/** Runs while the route is focused. Falls back to mount where there is no navigator. */
const useWhileFocused: (cb: () => void | (() => void)) => void =
  (Router as unknown as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

/**
 * Rows stay where they are while you work down the list: logging a call changes the row's words, not its
 * place. The order is worked out again when `keys` change (the people, the day, the tab, the search) or
 * when you come back to the tab.
 */
function useHeldOrder(order: Entry[], keys: readonly unknown[]): Entry[] {
  const ref = useRef<{ keys: readonly unknown[]; ids: string[] } | null>(null);
  const same = ref.current && ref.current.keys.length === keys.length && ref.current.keys.every((k, i) => Object.is(k, keys[i]));
  const out = holdOrder(order, same ? ref.current!.ids : undefined);
  ref.current = { keys, ids: out.map((e) => e.p.id) };
  return out;
}

export default function People() {
  const bp = useBp();
  const wide = bp !== 'phone';
  const stored = useSquad((s) => s.people);
  const calls = useSquad((s) => s.calls);
  const exactNoteSeen = useSquad((s) => s.exactNoteSeen);
  const today = useDayKey();
  // Everything below is worked out once per change of people, calls or day, never per render.
  const all = useMemo(() => live(stored), [stored]);
  const tabs = useMemo(() => relTabs(all), [all]);
  const [tab, setTab] = useState<RelTab['key']>('All');
  // A tab whose last person was removed falls back to All.
  const on = tabs.some((t) => t.key === tab) ? tab : 'All';
  const people = all;
  const hero = useMemo(() => heroPeople(all, today), [all, today]);
  const ping = useMemo(() => pingPick(all, calls, today), [all, calls, today]);
  const faces = useMemo(() => stripFaces(all, calls, today).slice(0, STRIP_MAX), [all, calls, today]);
  const subLine = useMemo(() => squadLine(all, calls, today), [all, calls, today]);
  const prevEntries = useRef<Map<string, Entry> | undefined>(undefined);
  const entries = useMemo(() => buildEntries(all, calls, today, prevEntries.current), [all, calls, today]);
  prevEntries.current = entries;
  const sharing = useStat('squad.sharingWithMe') ?? 0;
  const exact = useNotifyStatus().exact;
  const onMap = useMemo(() => all.filter((p) => p.city?.trim()).length, [all]);
  const off = useDiscover((s) => s.off);
  // Kid birthdays this week (Q-D20). Kids get no wish: the row opens their profile.
  const week = useMemo(() => ({ from: today, to: addDays(today, 7) }), [today]);
  const kidDays = useStat('kids.birthdaysIn', week) ?? [];
  const kidRows = kidDays.length && isOn(off, 'Kids') ? (
    <Group rows={kidDays.map((k) => {
      const n = diffDays(today, k.day);
      return { key: `${k.kidId}:${k.day}`, lead: <Icon name="gift" size={22} />, title: `${firstName(k.name)}’s birthday`, sub: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`, trail: k.turns ? `turns ${k.turns}` : undefined, to: 'Kids' };
    })} />
  ) : null;
  const [held, setHeld] = useState<Person | null>(null);
  // The orbit needs someone with a call gap or a logged call. Before that the row of faces says more.
  const wantOrbit = useSettings((s) => s.squadTop !== 'faces');
  const orbit = useMemo(() => pickOrbit(entries.values()), [entries]);
  const orbiting = wantOrbit && orbit.list.length > 0;
  const [picked, setPicked] = useState<string | null>(null);
  const bdays = useMemo(() => new Set(all.filter((p) => p.birthday && daysUntil(p.birthday, today) <= 7).map((p) => p.id)), [all, today]);
  const [wish, setWish] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  // Typing stays smooth: the list filters a beat behind the keys when the phone is busy.
  const q = useDeferredValue(query);
  const [epoch, setEpoch] = useState(0);
  useWhileFocused(useCallback(() => { setEpoch((n) => n + 1); }, []));
  // Stable, so memoised rows never redraw for a new callback.
  const actions = useMemo<RowActions>(() => ({ onHold: setHeld, onSpoke: weSpoke }), []);
  const pickFace = useCallback((id: string) => { haptic.tap(); setPicked(id); }, []);
  const [trackOpen, setTrackOpen] = useState(false);
  const trackRow = useTrackRow(() => setTrackOpen(true));
  const { suggest: suggestKey } = useLocalSearchParams<{ suggest?: string }>();
  const talk = <><Suggestions focus={suggestKey} /><TrackSheet open={trackOpen} onClose={() => setTrackOpen(false)} /></>;
  // The side doors: icons with a word each. What each row used to say in a sentence is its spoken label.
  const mapOn = isOn(off, 'Map');
  const doors: Shortcut[] = [
    ...(mapOn ? [{ key: 'map', icon: 'pin' as const, label: 'Map', says: `Where y’all at, ${onMap ? `${plural(onMap, 'friend')} on the map` : 'Save a city for someone to pin them'}${sharing ? `, ${sharing} sharing` : ''}`, badge: onMap ? String(onMap) : undefined, tint: HERO.sky, to: 'Map' }] : []),
    ...(isOn(off, 'ContactSwipe') ? [{ key: 'contacts', icon: 'people' as const, label: 'Contacts', says: 'Add from contacts, Swipe right to add, left to skip', tint: HERO.mint, to: 'ContactSwipe' }] : []),
    ...(trackRow ? [{ key: 'log', icon: 'list' as const, label: 'Log', says: `${trackRow.title}, ${trackRow.sub}`, tint: HERO.butter, onPress: trackRow.onPress }] : []),
    ...(isOn(off, 'Roulette') ? [{ key: 'roulette', icon: { d: DICE }, label: 'Roulette', says: 'Squad roulette, Let fate pick who to call', tint: HERO.rose, to: 'Roulette' }] : []),
  ];
  const header = <TabHeader title="Squad" sub={subLine || undefined} right={<IconBtn icon="plus" label="Add person" to="PersonAdd" />} />;
  const quick = <QuickSheet p={held} since={held ? (entries.get(held.id)?.since ?? null) : null} onClose={() => setHeld(null)} />;

  const shown = useMemo(() => relOf([...entries.values()], on), [entries, on]);
  const big = all.length > VIRTUAL_FROM;
  const searchable = all.length >= SEARCH_FROM;
  const searching = searchable && q.trim() !== '';
  const keys = [stored, today, on, q, epoch] as const;
  const ghost = useHeldOrder(useMemo(() => ghostOrder(shown), [shown]), keys);
  const everyone = useHeldOrder(useMemo(() => nameOrder(shown), [shown]), keys);
  const hits = useHeldOrder(useMemo(() => (searching ? search(shown, q) : []), [searching, shown, q]), keys);

  if (people.length === 0) {
    return (
      <Screen tab="people" header={header}>
        {kidRows}
        <EmptyState icon="heart" title="Your squad is empty." body="Add the people you would actually text back." action={{ label: 'Add someone', to: 'PersonAdd' }} />
        {talk}
        <Shortcuts items={doors.filter((d) => d.key === 'contacts' || d.key === 'log')} />
      </Screen>
    );
  }

  const heroes = (hero?.people ?? []) as (Person & { birthday: Birthday })[];
  const upcoming = upcomingBirthdays(all, today).some((x) => !heroes.slice(0, MAX_HEROES).some((h) => h.id === x.p.id));
  const everyoneTitle = on === 'All' ? 'Everyone' : tabs.find((t) => t.key === on)?.label ?? 'Everyone';

  const showExact = exact === 'denied' && !exactNoteSeen && people.some((p) => p.birthday);
  const searchBar = searchable ? <SquadSearch value={query} onChange={setQuery} n={all.length} /> : null;
  // On the orbit: the face you tapped, or the person you owe the most. Once they are called the next one steps up.
  const at = orbit.list.findIndex((o) => o.e.p.id === picked);
  const cur = orbiting ? orbit.list[Math.max(0, at)]! : null;
  const next = orbit.list.length > 1 ? () => { haptic.tap(); setPicked(orbit.list[(Math.max(0, at) + 1) % orbit.list.length]!.e.p.id); } : undefined;
  const stage = orbiting ? <OrbitStage list={orbit.list} more={orbit.more} sel={cur!.e.p.id} bdays={bdays} onPick={pickFace} onHold={setHeld} height={wide && !big ? 348 : undefined} /> : null;
  const card = cur ? <WhoToPing pick={{ person: cur.e.p, daysLate: Math.max(0, -(cur.e.due ?? 0)), since: cur.e.since }} zone={cur.zone} due={cur.e.due} onNext={next} onSpoke={() => setPicked(null)} />
    : ping ? <WhoToPing pick={ping} due={ping.daysLate ? null : 0} /> : null;
  // One wish is open. Tap another to swap.
  const openWish = heroes.some((p) => p.id === wish) ? wish : heroes[0]?.id;
  const birthdays = heroes.slice(0, MAX_HEROES).map((p) => <BirthdayHero key={p.id} p={p} today={today} onOpen={p.id === openWish ? undefined : () => { haptic.tap(); setWish(p.id); }} />);
  const relBar = tabs.length ? <RelTabs tabs={tabs} value={on} onChange={setTab} /> : null;
  const top = (
    <>
      {searchBar}
      {/* While searching, the cards step aside so the results sit right under the bar. */}
      {searching ? null : (
        <>
          {stage ?? <FaceStrip faces={faces} onHold={setHeld} />}
          {orbiting ? card : null}
          {showExact ? <ExactNote /> : null}
          {birthdays}
          {heroes.length > MAX_HEROES ? <T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T> : null}
          {orbiting ? null : card}
          {talk}
          <Shortcuts items={doors} />
          {kidRows}
          <BirthdayRail people={all} today={today} skip={heroes.slice(0, MAX_HEROES).map((h) => h.id)} />
        </>
      )}
    </>
  );

  /** The lists under the tabs: search hits, or the Don’t ghost them rail then the Everyone wall, A to Z. */
  const sections: ListSection[] = [];
  if (searching) {
    if (hits.length) sections.push({ key: 'hits', title: 'Results', kind: 'hit', data: hits });
  } else {
    if (ghost.length) {
      // One rail, however many are late, so Everyone is always close.
      sections.push({ key: 'ghost', title: 'Don’t ghost them', kind: 'ghost', data: ghost });
    }
    sections.push({ key: 'all', title: everyoneTitle, kind: 'all', data: everyone });
  }
  const noHits = searching && !hits.length ? <NoHits query={q} /> : null;

  if (wide && !big) {
    const rail = upcoming ? <BirthdayRail bleed={false} people={all} today={today} skip={heroes.slice(0, MAX_HEROES).map((h) => h.id)} /> : null;
    return (
      <Screen tab="people" header={header}>
        <Bento>
          {searchBar ? <Cell span={3}>{searchBar}</Cell> : null}
          {searching ? null : (
            <>
              {stage ? <Cell span={2}>{stage}</Cell> : <Cell span={3}><Tile pad={0} style={{ paddingHorizontal: 16, paddingVertical: 12 }}><FaceStrip faces={faces} onHold={setHeld} /></Tile></Cell>}
              {stage ? <Cell span={1}><View style={{ gap: 18 }}>{card}<Shortcuts items={doors} />{kidRows}</View></Cell> : card ? <Cell span={heroes.length ? 1 : 3}>{card}</Cell> : null}
              {showExact ? <Cell span={3}><ExactNote /></Cell> : null}
              {birthdays.length ? <Cell span={2}><View style={{ gap: 12 }}>{birthdays}{heroes.length > MAX_HEROES ? <T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T> : null}</View></Cell> : null}
              {canTrack ? <Cell span={3}><View style={{ gap: 12 }}>{talk}</View></Cell> : null}
              {!stage && (doors.length || kidRows) ? <Cell span={1}><View style={{ gap: 12 }}><Shortcuts items={doors} />{kidRows}</View></Cell> : null}
              {rail ? <Cell span={stage ? (birthdays.length ? 1 : 3) : birthdays.length ? 3 : 2}>{rail}</Cell> : null}
            </>
          )}
          {relBar ? <Cell span={3}>{relBar}</Cell> : null}
          {searching ? (
            <Cell span={3}><View style={{ gap: 12 }}>{noHits ?? <PlainSections sections={sections} actions={actions} />}</View></Cell>
          ) : (
            <>
              {ghost.length ? (
                <Cell span={3}>
                  <View style={{ gap: 12 }}>
                    <Section title="Don’t ghost them" />
                    <GhostRail list={ghost} actions={actions} bleed={false} edge={0} />
                  </View>
                </Cell>
              ) : null}
              <Cell span={3}>
                <View style={{ gap: 12 }}>
                  <Section title={everyoneTitle} />
                  <FaceWall list={everyone} actions={actions} />
                </View>
              </Cell>
            </>
          )}
        </Bento>
        {quick}
      </Screen>
    );
  }

  // Past 30 people the lists are virtualised (SQUAD-People-17): only the rows on screen mount.
  if (big) {
    return <><BigSquad header={header} top={top} bar={relBar} sections={sections} actions={actions} footer={noHits} />{quick}</>;
  }
  return (
    <Screen tab="people" header={header}>
      {top}
      {relBar}
      <PlainSections sections={sections} actions={actions} />
      {noHits}
      {quick}
    </Screen>
  );
}
