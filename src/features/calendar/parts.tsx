import { useMemo, useRef } from 'react';
import { PanResponder, Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { Card, T } from '@/ui';
import { daysInMonth, iso, todayIso } from './dates';

const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Month grid, Monday first. Canvas: card padding 10 8, weekday row 13/22,
 * day cells 40 high with a 30 circle and a 5 dot under it.
 * Swipe left or right to change month. Pass `onPick` to use it as a date picker.
 */
export function MonthGrid({ year, month, dots, selected, onPick, onSwipe }: {
  year: number;
  month: number;
  /** Days ('YYYY-MM-DD') that get a dot. */
  dots?: Set<string>;
  /** Circled day. Defaults to today. */
  selected?: string;
  onPick?: (day: string) => void;
  onSwipe?: (dir: 1 | -1) => void;
}) {
  const { c } = useTheme();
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
  const circled = selected ?? todayIso();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const n = daysInMonth(year, month);
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: n }, (_, i) => iso(new Date(year, month, i + 1)))];
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <Card padH={8} padV={10}>
      <View {...pan.panHandlers}>
        <View style={{ flexDirection: 'row' }}>
          {HEAD.map((h, i) => (
            <T key={i} size={13} lh={22} color="sub" center style={{ flex: 1 }}>{h}</T>
          ))}
        </View>
        {weeks.map((w, wi) => (
          <View key={wi} style={{ flexDirection: 'row' }}>
            {w.map((d, di) => {
              if (!d) return <View key={di} style={{ flex: 1, height: 40 }} />;
              const on = d === circled;
              const day = Number(d.slice(8));
              const inner = (
                <>
                  <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : 'transparent' }}>
                    <T w={on ? 600 : 400} lh={22} color={on ? c.onink : c.ink}>{String(day)}</T>
                  </View>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: dots?.has(d) ? c.tint : 'transparent' }} />
                </>
              );
              const st = { flex: 1, height: onPick ? 44 : 40, alignItems: 'center', justifyContent: 'center', gap: 2 } as const;
              return onPick ? (
                <Pressable key={di} onPress={() => onPick(d)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Day ${day}`} style={st}>{inner}</Pressable>
              ) : (
                <View key={di} style={st}>{inner}</View>
              );
            })}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Wrapping choice chips used inside an expanded row (Repeat, Remind me, Time). */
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
