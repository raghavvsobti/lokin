import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { go } from '@/lib/routes';
import { Group, Header, IconBtn, Note, Screen, T, type RowSpec } from '@/ui';
import { MONTHS, timeLabel, todayIso } from '@/features/calendar/dates';
import { MonthGrid } from '@/features/calendar/parts';
import { eventDaysInMonth, fastDaysInMonth, fastSub, useCalendar, type CalEvent } from '@/features/calendar/store';
import { syncFastReminders } from '@/features/calendar/sync';

/** Artboard: design/screens/Calendar.dc.html */

type Item = { day: string; order: number; row: RowSpec };

function eventSub(e: CalEvent) {
  if (e.kind === 'Flight') return e.attach === 'Ticket' ? 'Ticket in your vault' : 'Flight';
  if (e.kind === 'Day off') return 'Office habit rests';
  return e.repeat === 'Never' ? undefined : e.repeat;
}

function DayNum({ day }: { day: string }) {
  return (
    <View style={{ width: 34 }}>
      <T size={22} lh={28} w={600} style={{ fontVariant: ['tabular-nums'] }}>{String(Number(day.slice(8)))}</T>
    </View>
  );
}

export default function Calendar() {
  const events = useCalendar((s) => s.events);
  const fasts = useCalendar((s) => s.fasts);
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });

  useEffect(() => {
    syncFastReminders().catch(() => {});
  }, [fasts]);

  const shift = (dir: 1 | -1) => setYm((p) => {
    const d = new Date(p.y, p.m + dir, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const items = useMemo(() => {
    const out: Item[] = [];
    for (const e of events) {
      for (const day of eventDaysInMonth(e, ym.y, ym.m)) {
        const to = e.kind === 'Flight' && e.attach === 'Ticket' ? 'Vault' : undefined;
        out.push({
          day,
          order: e.time ?? -1,
          row: { key: `${e.id}${day}`, lead: <DayNum day={day} />, title: e.title, sub: eventSub(e), trail: e.time != null ? timeLabel(e.time) : undefined, to },
        });
      }
    }
    for (const r of fasts) {
      for (const f of fastDaysInMonth(r, ym.y, ym.m)) {
        out.push({
          day: f.date,
          order: -2,
          row: {
            key: `${r.id}${f.date}`,
            lead: <DayNum day={f.date} />,
            title: r.name,
            sub: fastSub(r),
            trail: f.confirmed ? undefined : 'Confirm',
            to: 'Fast',
            onPress: () => go('Fast', { id: r.id, raw: f.raw }),
          },
        });
      }
    }
    return out.sort((a, b) => (a.day === b.day ? a.order - b.order : a.day < b.day ? -1 : 1));
  }, [events, fasts, ym]);

  const dots = useMemo(() => new Set(items.map((i) => i.day)), [items]);
  const thisMonth = ym.y === now.getFullYear() && ym.m === now.getMonth();
  const today = todayIso();
  // In the current month the list starts today; other months show every day.
  const shown = thisMonth ? items.filter((i) => i.day >= today) : items;

  return (
    <Screen tab="today" gap={16}
      header={<Header title={MONTHS[ym.m]} sub={ym.y !== now.getFullYear() ? String(ym.y) : undefined} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="Add event" to="EventAdd" />} />}>
      <MonthGrid year={ym.y} month={ym.m} dots={dots} selected={thisMonth ? today : ''} onSwipe={shift} />
      {shown.length ? <Group rows={shown.map((i) => i.row)} /> : <Note>Nothing planned this month. Swipe the month to look around.</Note>}
    </Screen>
  );
}
