import { useMemo, useRef } from 'react';
import { PanResponder, Pressable, View } from 'react-native';

import { addDays, daysInMonth, parseDay, startOfWeek, weekday, type Day } from '@/lib/time';
import { useLocalePrefs } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Card, T } from '@/ui';
import { firstWeekday, spokenDay, weekdayLetters } from './format';

const pad = (n: number) => String(n).padStart(2, '0');

/** Every day cell of a month grid, first weekday first. A null is an empty cell. */
export function monthCells(first: Day, weekStart = firstWeekday()): (Day | null)[] {
  const { y, m } = parseDay(first);
  const lead = (weekday(first) - weekStart + 7) % 7;
  const n = daysInMonth(y, m);
  const cells: (Day | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: n }, (_, i) => `${y}-${pad(m)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return cells;
}

/**
 * Month grid. Canvas: card padding 10 8, weekday row 13/22, day cells with a 30 circle and a 5 dot
 * under it (44 high so every day is a touch target). Today is filled, the picked day has a ring,
 * a dot marks a day with something on it. Swipe left or right changes month.
 */
export function MonthGrid({ month, today, counts, selected, onPick, onSwipe }: {
  /** First day of the month shown, `YYYY-MM-01`. */
  month: Day;
  today: Day;
  /** Items on each day. A day with at least one gets a dot. */
  counts?: Readonly<Record<Day, number>>;
  selected?: Day | null;
  onPick?: (day: Day) => void;
  onSwipe?: (dir: 1 | -1) => void;
}) {
  const { c } = useTheme();
  useLocalePrefs();
  const swipe = useRef(onSwipe);
  swipe.current = onSwipe;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 50) swipe.current?.(g.dx < 0 ? 1 : -1);
        },
      }),
    [],
  );
  const cells = monthCells(month);
  const weeks: (Day | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const letters = weekdayLetters();

  return (
    <Card padH={8} padV={10}>
      <View {...pan.panHandlers} accessibilityRole="grid" accessibilityLabel="Month">
        <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {letters.map((h, i) => (
            <T key={i} size={13} lh={22} color="sub" center style={{ flex: 1 }}>{h}</T>
          ))}
        </View>
        {weeks.map((w, wi) => (
          <View key={wi} style={{ flexDirection: 'row' }}>
            {w.map((d, di) => {
              if (!d) return <View key={di} style={{ flex: 1, height: 44 }} />;
              const isToday = d === today;
              const picked = d === selected;
              const n = counts?.[d] ?? 0;
              const label = n ? `${spokenDay(d)}, ${n} ${n === 1 ? 'item' : 'items'}` : spokenDay(d);
              return (
                <Pressable key={di} testID={isToday ? 'today-cell' : undefined} onPress={() => onPick?.(d)} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: picked }}
                  style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? c.ink : 'transparent', borderWidth: picked && !isToday ? 2 : 0, borderColor: c.ink }}>
                    <T w={isToday || picked ? 600 : 400} lh={22} color={isToday ? c.onink : c.ink}>{String(Number(d.slice(8)))}</T>
                  </View>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: n ? c.tint : 'transparent' }} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Wrapping choice chips used inside an expanded row (Repeat, Remind me) and on Fast. */
export function Choice<V extends string>({ options, value, onPick }: { options: readonly V[]; value: V; onPick: (v: V) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} onPress={() => onPick(o)} accessibilityRole="radio" accessibilityState={{ selected: on }}
            style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, justifyContent: 'center' }}>
            <T size={15} w={600} color={on ? c.onink : c.ink}>{o}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The week around a day, for tests and callers that want it. */
export const weekOf = (d: Day): Day[] => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(d, firstWeekday()), i));
