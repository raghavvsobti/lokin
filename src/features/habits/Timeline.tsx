import { Pressable, View } from 'react-native';

import { endOf, spanOf, type Phase } from '@/features/habits/span';
import type { Habit } from '@/features/habits/types';
import { formatTime, plural } from '@/lib/format';
import { useTheme } from '@/theme';
import { Flame, Icon, T, Track } from '@/ui';

import { rangeText, spanText } from './timeline';

const DOT = 28;

/** The vertical line and its dot. `first` and `last` trim the line to the dot. */
function Rail({ children, first, last, lit }: { children?: React.ReactNode; first: boolean; last: boolean; lit: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: DOT, alignSelf: 'stretch', alignItems: 'center' }}>
      <View style={{ position: 'absolute', left: DOT / 2 - 1, top: first ? 22 : 0, bottom: last ? undefined : 0, height: last ? 22 : undefined, width: 2, backgroundColor: lit ? c.tint : c.line }} />
      {children}
    </View>
  );
}

function Chip({ label, strong }: { label: string; strong?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, backgroundColor: strong ? c.ink : c.fill }}>
      <T size={13} lh={18} w={700} color={strong ? c.onink : 'ink'}>{label}</T>
    </View>
  );
}

/** One habit on today's line. The dot ticks it, the rest opens it. */
export function TimelineRow({ h, phase, nowMin, days, first, last, onTick, onOpen }: {
  h: Habit; phase: Phase; nowMin: number; days: number; first: boolean; last: boolean; onTick: () => void; onOpen: () => void;
}) {
  const { c } = useTheme();
  const done = phase === 'done';
  const now = phase === 'now';
  const range = rangeText(h);
  const len = spanText(spanOf(h));
  const status = phase === 'missed' ? 'Missed. Still counts if you tick it.' : now ? `ends in ${spanText(endOf(h) - nowMin)}` : phase === 'next' ? `in ${spanText(h.time - nowMin)}` : null;
  const pct = ((nowMin - h.time) / Math.max(1, spanOf(h))) * 100;
  const label = `${h.name}, ${range}, ${len}, ${plural(days, 'day')} streak${phase === 'done' ? ', done' : phase === 'missed' ? ', missed' : now ? ', now' : phase === 'next' ? ', next' : ''}`;
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'stretch', opacity: phase === 'missed' ? 0.65 : 1 }}>
      <Rail first={first} last={last} lit={done}>
        <Pressable onPress={onTick} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${done ? 'Untick' : 'Tick'} ${h.name}`}
          style={{ width: 44, height: 44, marginTop: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: now ? 30 : 26, height: now ? 30 : 26, borderRadius: 15, borderWidth: 2, borderColor: done || now || phase === 'next' ? c.tint : c.sub, backgroundColor: done ? c.tint : c.card, alignItems: 'center', justifyContent: 'center' }}>
            {done ? <Icon name="check" size={18} color="#17140f" sw={2.4} /> : null}
          </View>
        </Pressable>
      </Rail>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={label}
        style={{ flex: 1, minWidth: 44, minHeight: 56, marginBottom: 8, padding: now ? 12 : 8, paddingLeft: now ? 12 : 4, borderRadius: 20, backgroundColor: now ? c.card : 'transparent', borderWidth: now ? 2 : 0, borderColor: c.tint, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}>
              {now ? <Chip label="Now" strong /> : phase === 'next' ? <Chip label="Next" /> : null}
              <T size={now ? 19 : 17} lh={now ? 24 : 22} w={now || phase === 'next' ? 700 : 600} style={{ flexShrink: 1 }}>{h.name}</T>
            </View>
            <T size={14} lh={19} color="sub">{`${range}, ${len}`}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Flame size={24} lit={done} />
            <T w={600} color={done ? 'ink' : 'sub'} style={{ minWidth: 22 }}>{String(days)}</T>
          </View>
        </View>
        {now ? <Track pct={pct} color={c.tint} h={6} /> : null}
        {status ? <T size={14} lh={19} w={now ? 600 : 400} color={now ? 'ink' : 'sub'}>{status}</T> : null}
      </Pressable>
    </View>
  );
}

/** The line between what is gone and what is coming. */
export function NowMarker({ nowMin, first, last }: { nowMin: number; first: boolean; last: boolean }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`Now ${formatTime(nowMin)}`} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 32 }}>
      <Rail first={first} last={last} lit={false}>
        <View style={{ position: 'absolute', top: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: c.danger }} />
      </Rail>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
        <T size={14} lh={19} w={700} color="danger">{`Now ${formatTime(nowMin)}`}</T>
        <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: c.danger, opacity: 0.5 }} />
      </View>
    </View>
  );
}
