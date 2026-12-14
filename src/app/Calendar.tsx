import '@/features/kids/selectors';
import '@/features/squad/selectors';
import '@/features/squad/actions';
import '@/features/kids/store';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { fastDaysInMonth, fastSub, placeFor } from '@/features/calendar/fasts';
import { headingDay, monthTitle, spokenDay } from '@/features/calendar/format';
import { displayTime, occurrencesInRange } from '@/features/calendar/occur';
import { MonthGrid } from '@/features/calendar/parts';
import { liveEvents, liveFasts, useCalendar } from '@/features/calendar/store';
import { firstName } from '@/features/squad/logic';
import { possessive } from '@/lib/format';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { addMonths, parseDay, useDayKey, type Day } from '@/lib/time';
import { useLocalePrefs } from '@/lib/settings';
import { useTheme } from '@/theme';
import { EmptyState, Header, Icon, IconBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/Calendar.dc.html */

type Item = {
  key: string;
  /** The day it falls on. Null for a row that has no day (a fast that cannot be worked out). */
  day: Day | null;
  order: number;
  title: string;
  sub?: string;
  trail?: string;
  label: string;
  onPress: () => void;
};

const monthStart = (d: Day): Day => `${d.slice(0, 7)}-01`;
const monthEnd = (d: Day): Day => {
  const { y, m } = parseDay(d);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${d.slice(0, 7)}-${String(n).padStart(2, '0')}`;
};

function DayNum({ day }: { day: Day | null }) {
  return (
    <View style={{ width: 34 }}>
      {day ? <T size={22} lh={28} w={600} style={{ fontVariant: ['tabular-nums'] }}>{String(Number(day.slice(8)))}</T> : <Icon name="cal" size={22} />}
    </View>
  );
}

function ListRow({ item, index, count, withDay }: { item: Item; index: number; count: number; withDay: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={item.onPress} accessibilityRole="button" accessibilityLabel={item.label}
      style={({ pressed }) => [{
        minHeight: 50, paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card,
        borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line,
        borderTopLeftRadius: index === 0 ? 22 : 0, borderTopRightRadius: index === 0 ? 22 : 0,
        borderBottomLeftRadius: index === count - 1 ? 22 : 0, borderBottomRightRadius: index === count - 1 ? 22 : 0,
      }, pressed && { opacity: 0.6 }]}>
      {withDay ? <DayNum day={item.day} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{item.title}</T>
        {item.sub ? <T size={14} lh={19} color="sub">{item.sub}</T> : null}
      </View>
      {item.trail ? (
        <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}>
          <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{item.trail}</T>
        </View>
      ) : null}
    </Pressable>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={15} w={600}>{label}</T>
    </Pressable>
  );
}

export default function Calendar() {
  const events = useCalendar((s) => s.events);
  const fasts = useCalendar((s) => s.fasts);
  const fastDates = useCalendar((s) => s.fastDates);
  const today = useDayKey();
  useLocalePrefs();
  const [month, setMonth] = useState<Day | null>(null);
  const [selected, setSelected] = useState<Day | null>(null);
  const [earlier, setEarlier] = useState(false);
  const first = month ?? monthStart(today);
  const last = monthEnd(first);
  const range = useMemo(() => ({ from: first, to: last }), [first, last]);
  const people = useStat('squad.specialDaysIn', range) ?? [];
  const kids = useStat('kids.birthdaysIn', range) ?? [];

  const items = useMemo(() => {
    const out: Item[] = [];
    for (const e of liveEvents({ events })) {
      for (const day of occurrencesInRange(e, first, last)) {
        const dt = displayTime(e, day);
        const kindSub = e.kind === 'Flight' ? (e.vaultDocId ? 'Ticket in your vault' : 'Flight') : e.kind === 'Day off' ? 'Day off' : e.repeat === 'Never' ? undefined : e.repeat;
        const sub = [kindSub, dt?.sub].filter(Boolean).join(', ') || undefined;
        out.push({
          key: `${e.id}:${day}`, day, order: e.time ?? -1, title: e.title, sub, trail: dt?.time,
          label: [e.title, spokenDay(day), dt?.time, sub?.toLowerCase()].filter(Boolean).join(', '),
          // Vault reads `doc`. A repeating row passes its day so EventAdd's "This one" drops that date.
          onPress: () => (e.kind === 'Flight' && e.vaultDocId ? go('Vault', { doc: e.vaultDocId }) : go('EventAdd', { id: e.id, day })),
        });
      }
    }
    const place = placeFor();
    const [fy, fm] = [parseDay(first).y, parseDay(first).m];
    for (const r of liveFasts({ fasts })) {
      try {
        for (const f of fastDaysInMonth(r, fastDates, fy, fm, place)) {
          out.push({
            key: `${r.id}:${f.raw}`, day: f.date, order: -2, title: r.name, sub: fastSub(r), trail: f.confirmed ? undefined : 'Confirm',
            label: [r.name, spokenDay(f.date), f.confirmed ? 'fast day' : 'fast day, needs confirming'].join(', '),
            onPress: () => go('Fast', { id: r.id, raw: f.raw }),
          });
        }
      } catch {
        out.push({ key: `${r.id}:bad`, day: null, order: -3, title: r.name, sub: "Can't work this one out", label: `${r.name}, can't work this one out`, onPress: () => go('Fast', { id: r.id }) });
      }
    }
    for (const p of people) {
      const who = possessive(firstName(p.name));
      out.push({
        key: `${p.personId}:${p.kind}:${p.day}`, day: p.day, order: -1, title: `${who} ${p.kind}`,
        sub: p.turns != null ? `Turns ${p.turns}` : undefined,
        label: [`${who} ${p.kind}`, spokenDay(p.day), p.turns != null ? `turns ${p.turns}` : ''].filter(Boolean).join(', '),
        onPress: () => go('Person', { id: p.personId }),
      });
    }
    for (const k of kids) {
      const who = possessive(firstName(k.name));
      out.push({
        key: `${k.kidId}:kid:${k.day}`, day: k.day, order: -1, title: `${who} birthday`, sub: k.turns != null ? `Turns ${k.turns}` : undefined,
        label: [`${who} birthday`, spokenDay(k.day), k.turns != null ? `turns ${k.turns}` : ''].filter(Boolean).join(', '),
        onPress: () => go('Kids'),
      });
    }
    return out.sort((a, b) => {
      if (a.day === b.day) return a.order - b.order;
      if (a.day === null) return -1;
      if (b.day === null) return 1;
      return a.day < b.day ? -1 : 1;
    });
  }, [events, fasts, fastDates, first, last, people, kids]);

  const counts = useMemo(() => {
    const n: Record<Day, number> = {};
    for (const i of items) if (i.day) n[i.day] = (n[i.day] ?? 0) + 1;
    return n;
  }, [items]);

  const thisMonth = first === monthStart(today);
  const upcoming = thisMonth ? items.filter((i) => i.day === null || i.day >= today) : items;
  const past = thisMonth ? items.filter((i) => i.day !== null && i.day < today) : [];
  const inDay = selected ? items.filter((i) => i.day === selected) : [];
  const shown: Item[] = selected ? inDay : upcoming;

  const shift = (dir: 1 | -1) => {
    setMonth(addMonths(first, dir));
    setSelected(null);
    setEarlier(false);
  };
  const pick = (d: Day) => setSelected((s) => (s === d ? null : d));
  const add = () => go('EventAdd', selected ? { date: selected } : undefined);

  const header = (
    <Header title={monthTitle(first, today)} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="Add event" onPress={add} />} />
  );

  const top: ReactNode = (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <IconBtn icon="back" label="Previous month" onPress={() => shift(-1)} />
        {!thisMonth ? <Chip label="Today" onPress={() => { setMonth(null); setSelected(null); setEarlier(false); }} /> : <View />}
        <IconBtn icon="go" label="Next month" onPress={() => shift(1)} />
      </View>
      <MonthGrid month={first} today={today} counts={counts} selected={selected} onPick={pick} onSwipe={shift} />
      {selected ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <T size={17} lh={22} w={600} accessibilityRole="header" style={{ flex: 1 }}>{headingDay(selected)}</T>
          <Chip label="Show month" onPress={() => setSelected(null)} />
        </View>
      ) : null}
    </View>
  );

  const empty = selected
    ? <EmptyState title="Nothing on this day." action={{ label: 'Add event', onPress: add }} />
    : items.length === 0
      ? <EmptyState icon="cal" title="Nothing planned this month." action={{ label: 'Add event', onPress: add }} />
      : null;

  const foot: ReactNode = selected && inDay.length ? (
    <View style={{ marginTop: 12, alignItems: 'flex-start' }}><Chip label="Add to this day" onPress={add} /></View>
  ) : !selected && past.length ? (
    <View style={{ marginTop: 12, gap: 0 }}>
      <Chip label={`Earlier this month (${past.length})`} onPress={() => setEarlier((v) => !v)} />
      {earlier ? <View style={{ marginTop: 12 }}>{past.map((it, i) => <ListRow key={it.key} item={it} index={i} count={past.length} withDay />)}</View> : null}
    </View>
  ) : null;

  return (
    <Screen tab="today" scroll={false} gap={0} header={header}>
      <FlatList
        data={shown}
        keyExtractor={(i) => i.key}
        renderItem={({ item, index }) => <ListRow item={item} index={index} count={shown.length} withDay={!selected} />}
        ListHeaderComponent={top}
        ListEmptyComponent={empty ?? undefined}
        ListFooterComponent={foot ?? undefined}
        initialNumToRender={12}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
      />
    </Screen>
  );
}

