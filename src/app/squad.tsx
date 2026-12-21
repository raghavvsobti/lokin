import * as Router from 'expo-router';
import { useLocalSearchParams } from 'expo-router';
import '@/features/squad/selectors';
import '@/features/kids/selectors';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { birthdayWhen, firstName, heroPeople, lastSpokeLabel, openWhatsApp, rewrite, wishOf, wishYear } from '@/features/squad/logic';
import { openBotim } from '@/features/squad/apps';
import { callWays } from '@/features/squad/links';
import { Rise, Springy, useCountUp } from '@/features/squad/motion';
import { Face, FaceStrip, PersonRows } from '@/features/squad/parts';
import { buildEntries, ghostOrder, holdOrder, lettered, nameOrder, relOf, search, type Entry, type Section as ListSection } from '@/features/squad/roster';
import { BigSquad, NoHits, PlainSections, rowSpec, SquadSearch, type RowActions } from '@/features/squad/SquadList';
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
import { useStat } from '@/lib/stats';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { StatTile, Tile } from '@/features/bento/Tile';
import { Bento, Cell, useBp, colsOf } from '@/features/bento/Grid';
import { NextBirthday, upcomingBirthdays } from '@/features/squad/NextBirthday';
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
  return (
    <>
      <T size={13} lh={18} color="sub" style={{ marginTop: 14, marginBottom: 4 }}>Message</T>
      <Field value={text} onChangeText={edit} onBlur={() => timer.current && flush(text)} multiline size={17} lh={24} accessibilityLabel="Message" style={{ minHeight: 72 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Btn label="Open WhatsApp" onPress={async () => { flush(text); await openWhatsApp(text, p.phone); markWished(p.id, wishYear(p.birthday, today)); }} style={{ flex: 1 }} />
        <Btn label="Rewrite" kind="s" onPress={again} />
      </View>
    </>
  );
}

function BirthdayHero({ p, today }: { p: Person & { birthday: Birthday }; today: string }) {
  const title = `${firstName(p.name)}’s birthday`;
  return (
    <Hero bg={HERO.rose}>
      <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="link" accessibilityLabel={`${title}, ${birthdayWhen(p.birthday, today)}`} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48 }}>
        <Face p={p} size={48} font={19} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={20} lh={25} w={600}>{title}</T>
          <T size={15} lh={20} color="sub">{birthdayWhen(p.birthday, today)}</T>
        </View>
      </Pressable>
      <WishCard key={p.id} p={p} today={today} />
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

/** The friend you owe a message, with WhatsApp, Call and Botim one tap away. */
function WhoToPing({ pick }: { pick: PingPick }) {
  const hi = useHeroInk();
  const { person: p, daysLate, since } = pick;
  const late = useCountUp(daysLate);
  const n = firstName(p.name);
  const ways = callWays(p.phone);
  const label = `Who to ping: ${p.name}. ${pingLine(p.name, since)}`;
  const spoke = () => weSpoke(p);
  const botim = async () => {
    const r = await openBotim(p.phone ?? '');
    toast(r === 'opened' ? 'Number copied. Paste it in Botim.' : 'Botim is not on this phone.');
  };
  const chip = (title: string, hint: string, run: () => void) => (
    <Springy key={title} onPress={run} accessibilityRole="button" accessibilityLabel={`${title} ${n}`} accessibilityHint={hint}
      style={{ flexGrow: 1, flexBasis: 'auto', minHeight: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
      <T w={600} lh={20} center>{title}</T>
    </Springy>
  );
  return (
    <Rise>
      <Hero bg={HERO.pop}>
        <T size={15} lh={20} w={700}>Who to ping</T>
        <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="link" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 64, marginTop: 8 }}>
          {/* Cream with an ink edge: a sticker colour can match the hero and vanish into it. */}
          <View style={{ borderRadius: 36, borderWidth: 2.5, borderColor: hi.ink }}><Face p={p} size={64} font={26} bg="#fbf8f1" /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={26} lh={30} w={700} title em={-0.02}>{p.name}</T>
            <T size={15} lh={20}>{pingLine(p.name, since)}</T>
          </View>
          {daysLate > 0 ? (
            <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`${plural(daysLate, 'day')} late`}>
              <T size={34} lh={38} w={800} title>{late}</T>
              <T size={12} lh={16} w={600}>days late</T>
            </View>
          ) : null}
        </Pressable>
        {/* Buttons keep their words whole. At big font sizes they wrap to a second line. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          {ways.length ? [
            chip('WhatsApp', 'Opens your chat', () => void openWhatsApp('', p.phone)),
            chip('Call', 'Uses your SIM', () => void openUrl(ways[0]!.url!).catch(() => toast('Could not open the dialer.'))),
            chip('Botim', 'Opens Botim, number copied', () => void botim()),
          ] : <Btn label="Add their number" onPress={() => go('PersonAdd', { id: p.id, open: 'phone' })} style={{ flex: 1 }} />}
        </View>
        <Pressable onPress={spoke} accessibilityRole="button" accessibilityLabel={`We spoke, ${n}`} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
          <T size={15} lh={20} w={600} style={{ textDecorationLine: 'underline' }}>Already talked? Log it</T>
        </Pressable>
      </Hero>
    </Rise>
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
  return (
    <Sheet open={p !== null} onClose={onClose} title={p?.name ?? ''}>
      {p ? (
        <>
          <T size={15} lh={20} color="sub">{lastSpokeLabel(since)}</T>
          {has ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Btn label="WhatsApp" onPress={run(() => void openWhatsApp('', p.phone))} style={{ flexGrow: 1 }} />
              <Btn label="Call" kind="s" onPress={run(() => { const u = callWays(p.phone)[0]?.url; if (u) void openUrl(u).catch(() => toast('Could not open the dialer.')); })} style={{ flexGrow: 1 }} />
              <Btn label="Botim" kind="s" onPress={run(() => void openBotim(p.phone ?? '').then((r) => toast(r === 'opened' ? 'Number copied. Paste it in Botim.' : 'Botim is not on this phone.')))} style={{ flexGrow: 1 }} />
            </View>
          ) : <Btn label="Add their number" onPress={run(() => go('PersonAdd', { id: p.id, open: 'phone' }))} />}
          <Btn label="We spoke" kind="s" onPress={run(() => weSpoke(p))} />
          <Btn label="Open profile" kind="s" onPress={run(() => go('Person', { id: p.id }))} />
        </>
      ) : null}
    </Sheet>
  );
}

const MAX_HEROES = 3;
/** Group-style lists stay plain up to this many people. Past it the lists are virtualised. */
const VIRTUAL_FROM = 30;
/** The search bar shows from this many people: with two or more there is someone to look for. */
export const SEARCH_FROM = 2;
/** On a big squad Don’t ghost them shows this many, then "Show more". Everyone is never further than this away. */
export const GHOST_PEEK = 8;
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
  const mapRow = !isOn(off, 'Map') ? null : <Group rows={[{ lead: <Icon name="pin" size={22} />, title: 'Where y’all at', sub: onMap ? `${plural(onMap, 'friend')} on the map` : 'Save a city for someone to pin them', trail: sharing ? `${sharing} sharing` : undefined, to: 'Map' }]} />;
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
  const [query, setQuery] = useState('');
  // Typing stays smooth: the list filters a beat behind the keys when the phone is busy.
  const q = useDeferredValue(query);
  const [ghostOpen, setGhostOpen] = useState(false);
  const [epoch, setEpoch] = useState(0);
  useWhileFocused(useCallback(() => { setEpoch((n) => n + 1); }, []));
  // Stable, so memoised rows never redraw for a new callback.
  const actions = useMemo<RowActions>(() => ({ onHold: setHeld, onSpoke: weSpoke }), []);
  const fromContactsRow = isOn(off, 'ContactSwipe') ? { lead: <Icon name="people" size={22} />, title: 'Add from contacts', sub: 'Swipe right to add, left to skip', to: 'ContactSwipe' } : null;
  const rouletteRow = isOn(off, 'Roulette') ? { lead: <Icon name="call" size={22} />, title: 'Squad roulette', sub: 'Let fate pick who to call', to: 'Roulette' } : null;
  const [trackOpen, setTrackOpen] = useState(false);
  const trackRow = useTrackRow(() => setTrackOpen(true));
  const { suggest: suggestKey } = useLocalSearchParams<{ suggest?: string }>();
  const talk = <><Suggestions focus={suggestKey} /><TrackSheet open={trackOpen} onClose={() => setTrackOpen(false)} /></>;
  const toolRows = [fromContactsRow, trackRow, rouletteRow].filter((r): r is NonNullable<typeof r> => r !== null);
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
        {[fromContactsRow, trackRow].some(Boolean) ? <Group rows={[fromContactsRow, trackRow].filter((r): r is NonNullable<typeof r> => r !== null)} /> : null}
      </Screen>
    );
  }

  const heroes = (hero?.people ?? []) as (Person & { birthday: Birthday })[];
  const upcoming = upcomingBirthdays(all, today).some((x) => !heroes.slice(0, MAX_HEROES).some((h) => h.id === x.p.id));
  const everyoneTitle = on === 'All' ? 'Everyone' : tabs.find((t) => t.key === on)?.label ?? 'Everyone';

  const showExact = exact === 'denied' && !exactNoteSeen && people.some((p) => p.birthday);
  const searchBar = searchable ? <SquadSearch value={query} onChange={setQuery} n={all.length} /> : null;
  const top = (
    <>
      {/* While searching, the cards above step aside so the results sit right under the bar. */}
      {searching ? null : (
        <>
          <FaceStrip faces={faces} onHold={setHeld} />
          {showExact ? <ExactNote /> : null}
          {heroes.slice(0, MAX_HEROES).map((p) => <BirthdayHero key={p.id} p={p} today={today} />)}
          {heroes.length > MAX_HEROES ? <T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T> : null}
          {ping ? <WhoToPing pick={ping} /> : null}
          {talk}
          {mapRow}
          {kidRows}
          {toolRows.length ? <Group rows={toolRows} /> : null}
          <NextBirthday people={all} today={today} skip={heroes.slice(0, MAX_HEROES).map((h) => h.id)} />
        </>
      )}
      {searchBar}
      {tabs.length ? <RelTabs tabs={tabs} value={on} onChange={setTab} /> : null}
    </>
  );

  /** The lists under the tabs: search hits, or Don’t ghost them then Everyone (A to Z headings on a big squad). */
  const sections: ListSection[] = [];
  if (searching) {
    if (hits.length) sections.push({ key: 'hits', title: 'Results', kind: 'hit', data: hits });
  } else {
    if (ghost.length) {
      const peek = big && ghost.length > GHOST_PEEK + 2;
      const data = peek && !ghostOpen ? ghost.slice(0, GHOST_PEEK) : ghost;
      sections.push({ key: 'ghost', title: 'Don’t ghost them', kind: 'ghost', data, ...(peek ? { more: { hidden: ghost.length - GHOST_PEEK, open: ghostOpen } } : {}) });
    }
    if (big) sections.push(...lettered(everyone, everyoneTitle));
    else sections.push({ key: 'all', title: everyoneTitle, kind: 'all', data: everyone });
  }
  const noHits = searching && !hits.length ? <NoHits query={q} /> : null;
  const toggleMore = () => setGhostOpen((v) => !v);

  if (wide && !big) {
    const due = ghost.filter((x) => x.due! <= 0).length;
    const stats = [{ n: String(all.length), of: all.length === 1 ? 'person' : 'people' }, ...(ghost.length ? [{ n: String(due), of: 'to call now' }] : []), ...(onMap && mapRow ? [{ n: String(onMap), of: 'on the map' }] : [])];
    const cols = ghost.length || bp !== 'wide' ? 2 : 3;
    const everyoneRows = everyone.map((e) => rowSpec(e, 'all', actions));
    const split = Array.from({ length: cols }, (_, k) => everyoneRows.filter((_, i) => i % cols === k)).filter((g) => g.length);
    const extras = [mapRow, kidRows, toolRows.length ? <Group rows={toolRows} /> : null, upcoming ? <NextBirthday people={all} today={today} skip={heroes.slice(0, MAX_HEROES).map((h) => h.id)} /> : null].filter(Boolean);
    return (
      <Screen tab="people" header={header}>
        <Bento>
          <Cell span={3}><Tile pad={0} style={{ paddingHorizontal: 16, paddingVertical: 12 }}><FaceStrip faces={faces} onHold={setHeld} /></Tile></Cell>
          {showExact ? <Cell span={3}><ExactNote /></Cell> : null}
          {heroes.slice(0, MAX_HEROES).map((p, i) => <Cell key={p.id} span={i === 0 ? 2 : 1}><BirthdayHero p={p} today={today} /></Cell>)}
          {heroes.length > MAX_HEROES ? <Cell span={3}><T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T></Cell> : null}
          {ping ? <Cell span={heroes.length ? 1 : 2}><WhoToPing pick={ping} /></Cell> : null}
          {canTrack ? <Cell span={3}><View style={{ gap: 12 }}>{talk}</View></Cell> : null}
          <Cell span={1}><StatTile label="Your squad" bg={HERO.sky} stats={stats} /></Cell>
          {extras.map((e, i) => <Cell key={i} span={1}>{e}</Cell>)}
          {searchBar ? <Cell span={3}>{searchBar}</Cell> : null}
          {tabs.length ? <Cell span={3}><RelTabs tabs={tabs} value={on} onChange={setTab} /></Cell> : null}
          {searching ? (
            <Cell span={3}><View style={{ gap: 12 }}>{noHits ?? <PlainSections sections={sections} actions={actions} onMore={toggleMore} />}</View></Cell>
          ) : (
            <>
              {ghost.length ? (
                <Cell span={1}>
                  <View style={{ gap: 12 }}>
                    <Section title="Don’t ghost them" />
                    <PersonRows rows={ghost.map((e) => rowSpec(e, 'ghost', actions))} />
                  </View>
                </Cell>
              ) : null}
              <Cell span={ghost.length ? 2 : 3}>
                <View style={{ gap: 12 }}>
                  <Section title={everyoneTitle} />
                  <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
                    {split.map((g, i) => <View key={i} style={{ flex: 1, minWidth: 0 }}><PersonRows rows={g} /></View>)}
                  </View>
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
    return <><BigSquad header={header} top={top} sections={sections} actions={actions} onMore={toggleMore} footer={noHits} />{quick}</>;
  }
  return (
    <Screen tab="people" header={header}>
      {top}
      <PlainSections sections={sections} actions={actions} onMore={toggleMore} />
      {noHits}
      {quick}
    </Screen>
  );
}
