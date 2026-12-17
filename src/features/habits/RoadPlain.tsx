import { Pressable, ScrollView, View } from 'react-native';

import { endOf } from '@/features/habits/span';
import { formatTime } from '@/lib/format';
import { useTheme } from '@/theme';
import { Card, Icon, T, useBento } from '@/ui';

import type { RoadProps, RoadStop } from './Road';

/**
 * The day as a plain timeline, for the professional themes: a line, a dot per stop, the time, the
 * name and one button. No scenery and no traveller. Phones stack it; a wide browser lays it sideways.
 */
export function RoadPlain({ stops, nowMin, onTick, onOpen, onHold, onTraveler }: RoadProps) {
  const { c } = useTheme();
  const wide = useBento();
  const done = stops.filter((s) => s.phase === 'done').length;
  // One stop carries the button: the one under way, else the first still ahead.
  const hot = stops.find((s) => s.phase === 'now') ?? stops.find((s) => s.phase === 'next');
  const head = (
    <Pressable onPress={onTraveler} accessibilityRole="button" accessibilityLabel={`Now ${formatTime(nowMin)}`} accessibilityHint="Says where your day stands."
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 6 }}>
      <T size={14} lh={20} w={600}>{`${done} of ${stops.length} done`}</T>
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.fill, overflow: 'hidden' }}>
        <View style={{ width: `${stops.length ? (100 * done) / stops.length : 0}%`, height: 4, backgroundColor: c.tint }} />
      </View>
      <T size={13} lh={18} color="sub">{`Now ${formatTime(nowMin)}`}</T>
    </Pressable>
  );
  const row = (s: RoadStop, i: number) => (
    <Stop key={s.h.id} s={s} first={i === 0} last={i === stops.length - 1} hot={s === hot} wide={wide}
      onTick={() => onTick(s.h.id)} onOpen={() => onOpen(s.h.id)} onHold={onHold ? () => onHold(s.h.id) : undefined} />
  );
  return (
    <View testID="road-plain">
    <Card pad={0} padV={8}>
      {head}
      {wide ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 8, paddingBottom: 8 }}>
          {stops.map(row)}
        </ScrollView>
      ) : (
        <View style={{ paddingBottom: 4 }}>{stops.map(row)}</View>
      )}
    </Card>
    </View>
  );
}

function Dot({ phase }: { phase: RoadStop['phase'] }) {
  const { c } = useTheme();
  const done = phase === 'done';
  const now = phase === 'now';
  return (
    <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.tint : c.card, borderWidth: done ? 0 : 2, borderColor: now ? c.tint : phase === 'missed' ? c.danger : c.line }}>
      {done ? <Icon name="check" size={13} color={c.card} sw={3} /> : now ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.tint }} /> : null}
    </View>
  );
}

function Stop({ s, first, last, hot, wide, onTick, onOpen, onHold }: { s: RoadStop; first: boolean; last: boolean; hot: boolean; wide: boolean; onTick: () => void; onOpen: () => void; onHold?: () => void }) {
  const { c } = useTheme();
  const { h, phase, days, extra } = s;
  const done = phase === 'done';
  const range = `${formatTime(h.time)} to ${formatTime(endOf(h))}`;
  const state = done ? 'Done' : phase === 'missed' ? 'Missed' : phase === 'now' ? 'Now' : phase === 'next' ? 'Next' : '';
  const label = `${h.name}, ${range}${state ? `, ${state}` : ''}, ${days} day streak`;
  const line = (on: boolean, hide: boolean) => <View style={wide ? { flex: 1, height: 2, backgroundColor: hide ? 'transparent' : on ? c.tint : c.line } : { flex: 1, width: 2, backgroundColor: hide ? 'transparent' : on ? c.tint : c.line }} />;
  const rail = (
    <View style={wide ? { flexDirection: 'row', alignItems: 'center', height: 24 } : { width: 20, alignItems: 'center', alignSelf: 'stretch' }}>
      {wide ? null : line(done || phase === 'now', first)}
      {wide ? <View style={{ width: 12 }}>{line(done || phase === 'now', first)}</View> : null}
      <Dot phase={phase} />
      {line(done, last)}
    </View>
  );
  const text = (
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}>
        <T size={16} lh={22} w={hot ? 700 : 600} color={done ? 'sub' : 'ink'} style={{ flexShrink: 1 }}>{h.name}</T>
        {phase === 'now' || phase === 'next' || phase === 'missed' ? (
          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: c.fill }}><T size={12} lh={16} w={600} color={phase === 'missed' ? 'danger' : 'sub'}>{state}</T></View>
        ) : null}
      </View>
      <T size={13} lh={18} color="sub">{range}</T>
      {extra ? <T size={13} lh={18} color="sub">{extra}</T> : null}
      <T size={13} lh={18} color="sub">{`${days} day streak`}</T>
    </View>
  );
  const tick = hot ? (
    <Pressable onPress={onTick} accessibilityRole="button" accessibilityLabel={`Mark ${h.name} done`}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', alignSelf: wide ? 'flex-start' : 'center', opacity: pressed ? 0.8 : 1 })}>
      <T size={15} lh={20} w={700} color={c.onink}>Tick it</T>
    </Pressable>
  ) : null;
  return (
    <View style={wide ? { flexGrow: 1, flexBasis: 0, minWidth: 176 } : undefined}>
      <Pressable onPress={onOpen} onLongPress={onHold} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={onHold ? 'Hold for more' : undefined}
        style={({ pressed }) => (wide
          ? { gap: 8, paddingVertical: 8, opacity: pressed ? 0.7 : 1 }
          : { minHeight: 64, flexDirection: 'row', alignItems: 'stretch', gap: 12, paddingHorizontal: 18, opacity: pressed ? 0.7 : 1 })}>
        {rail}
        <View style={wide ? { paddingHorizontal: 12, gap: 10 } : { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          {text}
          {tick}
        </View>
      </Pressable>
    </View>
  );
}
