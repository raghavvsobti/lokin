import '@/features/squad/selectors';
import '@/features/kids/selectors';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { birthdayWhen, daysUntil, dueIn, dueLabel, firstName, fmtDM, heroPeople, openWhatsApp, rewrite, wishOf, wishYear } from '@/features/squad/logic';
import { Face, PersonRow, PersonRows } from '@/features/squad/parts';
import { useSquad, type Birthday, type Person } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { openExactAlarmSettings, useNotifyStatus } from '@/lib/notify';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, diffDays, useDayKey } from '@/lib/time';
import { useStat } from '@/lib/stats';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, EmptyState, Field, Group, Hero, Icon, IconBtn, Screen, Section, T, TabHeader } from '@/ui';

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
    <Hero bg={HERO.pink}>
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

const MAX_HEROES = 3;
/** Group-style lists stay plain up to this many rows. */
const VIRTUAL_FROM = 30;

export default function People() {
  const store = useSquad((s) => s);
  const today = useDayKey();
  const people = live(store.people);
  const hero = heroPeople(people, today);
  const sharing = useStat('squad.sharingWithMe') ?? 0;
  const exact = useNotifyStatus().exact;
  const mapRow = <Group rows={[{ lead: <Icon name="pin" size={22} />, title: 'Where y’all at', trail: sharing ? `${sharing} sharing` : 'Off', to: 'Map' }]} />;
  // Kid birthdays this week (Q-D20). Kids get no wish: the row opens their profile.
  const week = useMemo(() => ({ from: today, to: addDays(today, 7) }), [today]);
  const kidDays = useStat('kids.birthdaysIn', week) ?? [];
  const kidRows = kidDays.length ? (
    <Group rows={kidDays.map((k) => {
      const n = diffDays(today, k.day);
      return { key: `${k.kidId}:${k.day}`, lead: <Icon name="gift" size={22} />, title: `${firstName(k.name)}’s birthday`, sub: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`, trail: k.turns ? `turns ${k.turns}` : undefined, to: 'Kids' };
    })} />
  ) : null;
  const header = <TabHeader title="Squad" right={<IconBtn icon="plus" label="Add person" to="PersonAdd" />} />;

  if (people.length === 0) {
    return (
      <Screen tab="people" header={header}>
        {mapRow}
        {kidRows}
        <EmptyState icon="heart" title="Your squad is empty." body="Add the people you want to keep up with." action={{ label: 'Add someone', to: 'PersonAdd' }} />
      </Screen>
    );
  }

  const heroes = (hero?.people ?? []) as (Person & { birthday: Birthday })[];
  const next = hero ? null : people
    .filter((p): p is Person & { birthday: Birthday } => !!p.birthday)
    .map((p) => ({ p, n: daysUntil(p.birthday, today) }))
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name))[0];
  const ghost = people
    .map((p) => ({ p, n: dueIn(p, store.calls, p.id, today) }))
    .filter((x): x is { p: Person; n: number } => x.n != null)
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name));
  const everyone = [...people].sort((a, b) => a.name.localeCompare(b.name));

  const showExact = exact === 'denied' && !store.exactNoteSeen && people.some((p) => p.birthday);
  const top = (
    <>
      {showExact ? <ExactNote /> : null}
      {heroes.slice(0, MAX_HEROES).map((p) => <BirthdayHero key={p.id} p={p} today={today} />)}
      {heroes.length > MAX_HEROES ? <T size={15} lh={20} color="sub">{`and ${heroes.length - MAX_HEROES} more`}</T> : null}
      {mapRow}
      {kidRows}
      {next ? (
        <Group rows={[{ lead: <Icon name="gift" size={22} />, title: 'Next birthday', sub: `${next.p.name}, ${fmtDM(next.p.birthday)}`, trail: `in ${plural(next.n, 'day')}`, onPress: () => go('Person', { id: next.p.id }) }]} />
      ) : null}
      {ghost.length ? <Section title="Don’t ghost them" /> : null}
      {ghost.length ? (
        <PersonRows rows={ghost.map(({ p, n }) => {
          const sub = everyText(p.everyDays!);
          const trail = dueLabel(n);
          return { p, sub, trail, label: `${p.name}, ${sub.toLowerCase()}, ${trail.toLowerCase()}` };
        })} />
      ) : null}
      <Section title="Everyone" />
    </>
  );
  const everyoneRows = everyone.map((p) => ({ p, sub: p.rel, label: `${p.name}, ${p.rel}` }));

  // Past 30 people the Everyone list is virtualised (SQUAD-People-17).
  if (everyone.length > VIRTUAL_FROM) {
    return <BigSquad header={header} top={top} rows={everyoneRows} />;
  }
  return (
    <Screen tab="people" header={header}>
      {top}
      <PersonRows rows={everyoneRows} />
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
            <PersonRow row={item} first={index === 0} />
          </View>
        )}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 112 + insets.bottom }}
        style={{ flex: 1 }}
      />
    </Screen>
  );
}
