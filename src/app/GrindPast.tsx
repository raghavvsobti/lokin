import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useGrindLook } from '@/features/habits/look';
import { MarkGlyph } from '@/features/habits/Road';
import { useStat } from '@/lib/stats';
import { isOpen, NO_LOOKS } from '@/features/spark/items';
import { pastDays, type PastDay } from '@/features/habits/past';
import { stepCount, useStops } from '@/features/habits/stops';
import { useHabits } from '@/features/habits/store';
import { useToday } from '@/features/today/store';
import { formatDay, plural } from '@/lib/format';
import { useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, EmptyState, Flame, Header, Icon, Note, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/GrindPast.dc.html */

const PAGE = 14;

function DayCard({ d, open, onToggle }: { d: PastDay; open: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const owned = useStat('spark.owned') ?? NO_LOOKS;
  const pickedMark = useGrindLook((s) => s.mark);
  const mark = isOpen(owned, pickedMark) ? pickedMark : 'flame';
  const stops = useStops();
  const lit = d.state === 'lit';
  const line = d.state === 'rest' ? `Rest day${d.mode !== 'Normal' ? `, ${d.mode}` : ''}` : `${d.done} of ${d.total} done`;
  return (
    <Card style={{ gap: 10 }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${formatDay(d.day, 'long')}, ${line}`} style={{ minHeight: 48, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Flame size={26} lit={lit} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={700}>{formatDay(d.day, 'long')}</T>
            <T size={14} lh={19} color="sub">{line}</T>
          </View>
          <T size={14} lh={19} w={600} color="tint">{open ? 'Hide' : 'Show'}</T>
        </View>
        {/* The day's road in small: one dot per stop, in time order. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
          {d.stops.map((s, i) => (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {i > 0 ? <View style={{ width: 12, height: 4, borderRadius: 2, backgroundColor: s.done ? c.tint : c.line }} /> : null}
              <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: s.done ? c.ink : c.sub, borderStyle: s.done ? 'solid' : 'dashed', backgroundColor: s.done && mark === 'check' ? '#8fe0b0' : c.card, alignItems: 'center', justifyContent: 'center' }}>
                {s.done ? <MarkGlyph mark={mark} size={14} /> : null}
              </View>
            </View>
          ))}
        </View>
        {d.total ? <Track pct={(d.done / d.total) * 100} h={6} /> : null}
      </Pressable>
      {open ? (
        <View style={{ gap: 2 }}>
          {d.stops.map((s) => {
            const n = stepCount(stops, s.id, d.day);
            return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }}>
                <View style={{ width: 22, alignItems: 'center' }}>{s.done ? <Icon name="check" size={18} color={c.ink} sw={2.4} /> : <View style={{ width: 10, height: 2, backgroundColor: c.sub }} />}</View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T color={s.done ? 'ink' : 'sub'}>{s.name}</T>
                  {n.total ? <T size={14} lh={19} color="sub">{`${n.done} of ${plural(n.total, 'step')}`}</T> : null}
                </View>
                <T size={14} lh={19} color="sub">{s.done ? 'Done' : 'Missed'}</T>
              </View>
            );
          })}
          {d.stops.length === 0 ? <T color="sub">Nothing was planned.</T> : null}
        </View>
      ) : null}
    </Card>
  );
}

export default function GrindPast() {
  const habits = useHabits((s) => s.habits);
  const archived = useHabits((s) => s.archived);
  const ticks = useHabits((s) => s.ticks);
  const skips = useHabits((s) => s.skips);
  const snapshots = useHabits((s) => s.snapshots);
  const target = useHabits((s) => s.target);
  const boughtFreezes = useHabits((s) => s.boughtFreezes);
  const modes = useToday((s) => s.modeDays);
  const today = useDayKey();
  const [count, setCount] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const days = useMemo(() => pastDays({ habits, ticks, skips, snapshots, target, boughtFreezes }, [...habits, ...archived], modes, today, count), [habits, archived, ticks, skips, snapshots, target, boughtFreezes, modes, today, count]);
  const lit = days.filter((d) => d.state === 'lit').length;

  return (
    <Screen tab="today" header={<Header title="Past days" sub={days.length ? `${lit} of the last ${days.length} lit` : 'Your grind, day by day'} back={{ label: 'The grind', to: 'Routine' }} />}>
      {days.length === 0 ? (
        <Card><EmptyState icon="today" title="No past days yet. Come back tomorrow." /></Card>
      ) : (
        <>
          {days.map((d) => <DayCard key={d.day} d={d} open={open === d.day} onToggle={() => setOpen(open === d.day ? null : d.day)} />)}
          {days.length === count ? <Btn kind="s" label="Show older days" onPress={() => setCount(count + PAGE)} /> : null}
          <Note>Each dot is a stop, in the order of your day.</Note>
        </>
      )}
    </Screen>
  );
}
