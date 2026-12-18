import { useLocalSearchParams } from 'expo-router';
import '@/features/squad/selectors';
import '@/features/kids/selectors';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, View } from 'react-native';

import { birthdayWhen, daysSinceCall, daysUntil, dueIn, dueLabel, firstName, fmtDM, heroPeople, lastSpokeLabel, openWhatsApp, rewrite, wishOf, wishYear } from '@/features/squad/logic';
import { openBotim } from '@/features/squad/apps';
import { callWays } from '@/features/squad/links';
import { Rise, Springy, useCountUp } from '@/features/squad/motion';
import { Face, FaceStrip, PersonRow, PersonRows, RingFace } from '@/features/squad/parts';
import { bdayChip, pingLine, pingPick, relTabs, spokeFrac, squadLine, stripFaces, type PingPick, type RelTab } from '@/features/squad/vibe';
import { useSquad, type Birthday, type Person } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { openExactAlarmSettings, useNotifyStatus } from '@/lib/notify';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, diffDays, now, useDayKey } from '@/lib/time';
import { isOn } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { useStat } from '@/lib/stats';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { StatTile, Tile } from '@/features/bento/Tile';
import { Bento, Cell, useBp, colsOf } from '@/features/bento/Grid';
import { canTrack } from '@/features/squad/talk';
import { Suggestions, TrackSheet, useTrackRow } from '@/features/squad/TalkParts';
import { Btn, Card, EmptyState, Field, Group, Hero, Icon, IconBtn, Screen, Section, Sheet, T, TabHeader, toast } from '@/ui';

/** Artboard: design/screens/People.dc.html (Squad tab root). */

/** Hero message edits are written to the store 400 ms after the last key. */
export const WISH_DEBOUNCE_MS = 400;

const everyText = (n: number) => (n === 1 ? 'Every day' : `Every ${plural(n, 'day')}`);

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
            chip('Call', 'Uses your SIM', () => void Linking.openURL(ways[0]!.url!)),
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
              <Btn label="Call" kind="s" onPress={run(() => { const u = callWays(p.phone)[0]?.url; if (u) void Linking.openURL(u); })} style={{ flexGrow: 1 }} />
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
/** Group-style lists stay plain up to this many rows. */
const VIRTUAL_FROM = 30;

export default function People() {
  const bp = useBp();
  const wide = bp !== 'phone';
  const store = useSquad((s) => s);
  const today = useDayKey();
  const all = live(store.people);
  const tabs = relTabs(all);
  const [tab, setTab] = useState<RelTab['key']>('All');
  // A tab whose last person was removed falls back to All.
  const on = tabs.some((t) => t.key === tab) ? tab : 'All';
  const people = all;
  const shown = on === 'All' ? all : all.filter((p) => p.rel === on);
  const hero = heroPeople(people, today);
  const ping = pingPick(people, store.calls, today);
  const sharing = useStat('squad.sharingWithMe') ?? 0;
  const exact = useNotifyStatus().exact;
  const onMap = all.filter((p) => p.city?.trim()).length;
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
  const fromContactsRow = isOn(off, 'ContactSwipe') ? { lead: <Icon name="people" size={22} />, title: 'Add from contacts', sub: 'Swipe right to add, left to skip', to: 'ContactSwipe' } : null;
  const rouletteRow = isOn(off, 'Roulette') ? { lead: <Icon name="call" size={22} />, title: 'Squad roulette', sub: 'Let fate pick who to call', to: 'Roulette' } : null;
  const [trackOpen, setTrackOpen] = useState(false);
  const trackRow = useTrackRow(() => setTrackOpen(true));
  const { suggest: suggestKey } = useLocalSearchParams<{ suggest?: string }>();
  const talk = <><Suggestions focus={suggestKey} /><TrackSheet open={trackOpen} onClose={() => setTrackOpen(false)} /></>;
  const toolRows = [fromContactsRow, trackRow, rouletteRow].filter((r): r is NonNullable<typeof r> => r !== null);
  const header = <TabHeader title="Squad" sub={squadLine(all, store.calls, today) || undefined} right={<IconBtn icon="plus" label="Add person" to="PersonAdd" />} />;
  const quick = <QuickSheet p={held} since={held ? daysSinceCall(store.calls, held.id, today) : null} onClose={() => setHeld(null)} />;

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
  const next = hero ? null : people
    .filter((p): p is Person & { birthday: Birthday } => !!p.birthday)
    .map((p) => ({ p, n: daysUntil(p.birthday, today) }))
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name))[0];
  /** The ring needs a call gap or a logged call. Without either there is nothing to measure. */
  const ringOf = (p: Person) => {
    const since = daysSinceCall(store.calls, p.id, today);
    return p.everyDays || since != null ? spokeFrac(since, p.everyDays) : undefined;
  };
  const ghost = shown
    .map((p) => ({ p, n: dueIn(p, store.calls, p.id, today) }))
    .filter((x): x is { p: Person; n: number } => x.n != null)
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name));
  const everyone = [...shown].sort((a, b) => a.name.localeCompare(b.name));

  const showExact = exact === 'denied' && !store.exactNoteSeen && people.some((p) => p.birthday);
  const top = (
    <>
      <FaceStrip faces={stripFaces(all, store.calls, today)} onHold={setHeld} />
      {showExact ? <ExactNote /> : null}
      {heroes.slice(0, MAX_HEROES).map((p) => <BirthdayHero key={p.id} p={p} today={today} />)}
      {heroes.length > MAX_HEROES ? <T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T> : null}
      {ping ? <WhoToPing pick={ping} /> : null}
      {talk}
      {mapRow}
      {kidRows}
      {toolRows.length ? <Group rows={toolRows} /> : null}
      {next ? (
        <Group rows={[{ lead: <Icon name="gift" size={22} />, title: 'Next birthday', sub: `${next.p.name}, ${fmtDM(next.p.birthday)}`, trail: `in ${plural(next.n, 'day')}`, onPress: () => go('Person', { id: next.p.id }) }]} />
      ) : null}
      {tabs.length ? <RelTabs tabs={tabs} value={on} onChange={setTab} /> : null}
      {ghost.length ? <Section title="Don’t ghost them" /> : null}
      {ghost.length ? (
        <PersonRows rows={ghost.map(({ p, n }) => {
          const sub = everyText(p.everyDays!);
          // Says what is due, not just when: "Call today", not "Today".
          const trail = n < 0 ? dueLabel(n) : `Call ${dueLabel(n).toLowerCase()}`;
          return { p, sub, trail, frac: ringOf(p), chip: p.birthday ? bdayChip(p.birthday, today) : null, label: `${p.name}, ${sub.toLowerCase()}, ${trail.toLowerCase()}`, onLongPress: () => setHeld(p), action: { icon: 'check' as const, label: `Log a chat with ${firstName(p.name)}`, onPress: () => weSpoke(p) } };
        })} />
      ) : null}
      <Section title={on === 'All' ? 'Everyone' : tabs.find((t) => t.key === on)?.label ?? 'Everyone'} />
    </>
  );
  const everyoneRows = everyone.map((p) => ({ p, sub: p.rel, frac: ringOf(p), chip: p.birthday ? bdayChip(p.birthday, today) : null, label: `${p.name}, ${p.rel}`, onLongPress: () => setHeld(p) }));

  if (wide && everyone.length <= VIRTUAL_FROM) {
    const due = ghost.filter((x) => x.n <= 0).length;
    const stats = [{ n: String(all.length), of: all.length === 1 ? 'person' : 'people' }, ...(ghost.length ? [{ n: String(due), of: 'to call now' }] : []), ...(onMap && mapRow ? [{ n: String(onMap), of: 'on the map' }] : [])];
    const cols = ghost.length || bp !== 'wide' ? 2 : 3;
    const split = Array.from({ length: cols }, (_, k) => everyoneRows.filter((_, i) => i % cols === k)).filter((g) => g.length);
    const sectionTitle = on === 'All' ? 'Everyone' : tabs.find((t) => t.key === on)?.label ?? 'Everyone';
    const extras = [mapRow, kidRows, toolRows.length ? <Group rows={toolRows} /> : null, next ? <Group rows={[{ lead: <Icon name="gift" size={22} />, title: 'Next birthday', sub: `${next.p.name}, ${fmtDM(next.p.birthday)}`, trail: `in ${plural(next.n, 'day')}`, onPress: () => go('Person', { id: next.p.id }) }]} /> : null].filter(Boolean);
    return (
      <Screen tab="people" header={header}>
        <Bento>
          <Cell span={3}><Tile pad={0} style={{ paddingHorizontal: 16, paddingVertical: 12 }}><FaceStrip faces={stripFaces(all, store.calls, today)} onHold={setHeld} /></Tile></Cell>
          {showExact ? <Cell span={3}><ExactNote /></Cell> : null}
          {heroes.slice(0, MAX_HEROES).map((p, i) => <Cell key={p.id} span={i === 0 ? 2 : 1}><BirthdayHero p={p} today={today} /></Cell>)}
          {heroes.length > MAX_HEROES ? <Cell span={3}><T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T></Cell> : null}
          {ping ? <Cell span={heroes.length ? 1 : 2}><WhoToPing pick={ping} /></Cell> : null}
          {canTrack ? <Cell span={3}><View style={{ gap: 12 }}>{talk}</View></Cell> : null}
          <Cell span={1}><StatTile label="Your squad" bg={HERO.sky} stats={stats} /></Cell>
          {extras.map((e, i) => <Cell key={i} span={1}>{e}</Cell>)}
          {tabs.length ? <Cell span={3}><RelTabs tabs={tabs} value={on} onChange={setTab} /></Cell> : null}
          {ghost.length ? (
            <Cell span={1}>
              <View style={{ gap: 12 }}>
                <Section title="Don’t ghost them" />
                <PersonRows rows={ghost.map(({ p, n }) => {
                  const sub = everyText(p.everyDays!);
                  const trail = n < 0 ? dueLabel(n) : `Call ${dueLabel(n).toLowerCase()}`;
                  return { p, sub, trail, frac: ringOf(p), chip: p.birthday ? bdayChip(p.birthday, today) : null, label: `${p.name}, ${sub.toLowerCase()}, ${trail.toLowerCase()}`, onLongPress: () => setHeld(p), action: { icon: 'check' as const, label: `Log a chat with ${firstName(p.name)}`, onPress: () => weSpoke(p) } };
                })} />
              </View>
            </Cell>
          ) : null}
          <Cell span={ghost.length ? 2 : 3}>
            <View style={{ gap: 12 }}>
              <Section title={sectionTitle} />
              <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
                {split.map((g, i) => <View key={i} style={{ flex: 1, minWidth: 0 }}><PersonRows rows={g} /></View>)}
              </View>
            </View>
          </Cell>
        </Bento>
        {quick}
      </Screen>
    );
  }

  // Past 30 people the Everyone list is virtualised (SQUAD-People-17).
  if (everyone.length > VIRTUAL_FROM) {
    return <><BigSquad header={header} top={top} rows={everyoneRows} />{quick}</>;
  }
  return (
    <Screen tab="people" header={header}>
      {top}
      <PersonRows rows={everyoneRows} />
      {quick}
    </Screen>
  );
}

/** Everyone as a `FlatList`: the card look is drawn per row, so only the rows on screen mount. */
function BigSquad({ header, top, rows }: { header: React.ReactElement; top: React.ReactElement; rows: React.ComponentProps<typeof PersonRow>['row'][] }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Screen tab="people" header={header} scroll={false} gap={0} style={{ paddingHorizontal: 0, paddingBottom: 0 }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.p.id}
        initialNumToRender={8}
        windowSize={5}
        maxToRenderPerBatch={8}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<View style={{ gap: 16, paddingHorizontal: 16, paddingBottom: 16 }}>{top}</View>}
        renderItem={({ item, index }) => (
          <View style={{ marginHorizontal: 16, paddingHorizontal: 16, backgroundColor: c.card, borderTopLeftRadius: index === 0 ? 22 : 0, borderTopRightRadius: index === 0 ? 22 : 0, borderBottomLeftRadius: index === rows.length - 1 ? 22 : 0, borderBottomRightRadius: index === rows.length - 1 ? 22 : 0, paddingTop: index === 0 ? 2 : 0, paddingBottom: index === rows.length - 1 ? 2 : 0 }}>
            <PersonRow row={item} first={index === 0} index={index} />
          </View>
        )}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 112 + insets.bottom }}
        style={{ flex: 1 }}
      />
    </Screen>
  );
}
