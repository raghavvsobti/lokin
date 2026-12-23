import { useEffect, useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { endOf, spanOf } from '@/features/habits/span';
import { formatTime, plural } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Art, Flame, T, useBreakpoint } from '@/ui';

import { EDGE_X, LANE, layoutFull, rideAt, WORDS_X } from './full';
import { BLUE_FLAME, FLAG } from './glyphs';
import { useGrindLook } from './look';
import type { RoadProps, RoadStop } from './Road';
import { head, pathOf, travel, type Pt } from './road';
import { inkOn, minAt, scene as sceneOf, skyAt, skyLookOf, type Anchor } from './road-art';
import { RoadArt } from './RoadArt';
import { Glow, Mover, StopDot } from './roadParts';
import { rangeText, spanText } from './timeline';

const DARK = '#17140f';
/** The words of a stop until they have been measured. */
const GUESS = { done: 47, later: 54, next: 72, missed: 68, now: 128 } as const;

/** The small label on the stop under way and the one after it. */
export function Tag({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return <View style={{ paddingHorizontal: 9, paddingVertical: 1, borderRadius: 11, backgroundColor: bg }}><T size={13} lh={18} w={700} color={fg}>{label}</T></View>;
}

/** What a stop says out loud. */
export function stopLabel(s: RoadStop): string {
  const tail = s.phase === 'done' ? ', done' : s.phase === 'missed' ? ', missed' : s.phase === 'now' ? ', now' : s.phase === 'next' ? ', next' : '';
  return `${s.h.name}, ${rangeText(s.h)}, ${spanText(spanOf(s.h))}${s.extra ? `, ${s.extra}` : ''}, ${plural(s.days, 'day')} streak${tail}`;
}

/** The words beside a stop, laid on the sky. The stop under way gets a card with its button. Opens the habit. */
function Words({ s, i, p, left, lane, sky, veil, nowMin, onOpen, onHold, onTick, onHeight }: {
  s: RoadStop; i: number; p: Pt; left: boolean; lane: { x: number; w: number }; sky: string; veil: boolean; nowMin: number;
  onOpen: () => void; onHold?: () => void; onTick: () => void; onHeight: (h: number) => void;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const inn = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) inn.value = withDelay(Math.min(i, 8) * 45, withTiming(1, { duration: 220 })); }, [reduce, inn, i]);
  const enter = useAnimatedStyle(() => ({ opacity: inn.value }));
  const now = s.phase === 'now';
  const ink = now ? c.ink : inkOn(sky);
  const side = left ? 'flex-start' as const : 'flex-end' as const;
  const align = { textAlign: left ? 'left' as const : 'right' as const };
  const room = lane.w - EDGE_X - WORDS_X - 10;
  const box = left ? { left: p.x + WORDS_X } : { left: lane.x + 10 };
  const status = s.phase === 'missed' ? 'Missed. Still counts if you tick it.' : now ? `ends in ${spanText(endOf(s.h) - nowMin)}` : s.phase === 'next' ? `in ${spanText(s.h.time - nowMin)}` : null;
  return (
    // Centred on the stop by its own height, so it sits right before and after it is measured.
    <View pointerEvents="box-none" style={{ position: 'absolute', ...box, top: p.y - 200, height: 400, width: room, justifyContent: 'center', alignItems: side }}>
      <Animated.View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={[{ maxWidth: '100%' }, now ? { width: '100%' } : null, enter]}>
        <Pressable onPress={onOpen} onLongPress={onHold} accessibilityHint={onHold ? 'Hold for more' : undefined} accessibilityRole="button" accessibilityLabel={stopLabel(s)}
          style={({ pressed }) => ({ minHeight: s.phase === 'done' ? 44 : 54, justifyContent: 'center', alignItems: now ? 'stretch' : side, paddingHorizontal: now ? 14 : 8, paddingVertical: now ? 12 : 3, borderRadius: now ? 24 : 14, gap: now ? 3 : 0,
            backgroundColor: now ? c.card : veil ? `${sky}c8` : 'transparent', transform: [{ scale: pressed ? 0.98 : 1 }],
            ...(now ? { borderWidth: 2.5, borderColor: DARK } : null) })}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7, justifyContent: now ? 'flex-start' : side }}>
            {now ? <Tag label="Now" bg={c.ink} fg={c.onink} /> : s.phase === 'next' ? <Tag label="Next" bg={ink} fg={sky} /> : null}
            <T size={now ? 21 : 17} lh={now ? 26 : 22} w={700} title={now} color={ink} style={{ flexShrink: 1, ...(now ? null : align) }}>{s.h.name}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Flame size={18} lit />
              <T size={15} lh={20} w={700} color={ink}>{String(s.days)}</T>
            </View>
          </View>
          <T size={14} lh={19} w={500} color={now ? 'sub' : ink} style={now ? undefined : align}>{`${rangeText(s.h)}, ${spanText(spanOf(s.h))}`}</T>
          {s.extra ? <T size={14} lh={19} w={600} color={now ? 'sub' : ink} style={now ? undefined : align}>{s.extra}</T> : null}
          {now ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <View style={{ flex: 1, minWidth: 90 }}><T size={15} lh={20} w={700}>{status}</T></View>
              <Pressable onPress={onTick} accessibilityRole="button" accessibilityLabel={`Mark ${s.h.name} done`}
                style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                <T w={700} color={c.onink}>Tick it</T>
              </Pressable>
            </View>
          ) : status ? <T size={14} lh={19} w={600} color={ink} style={align}>{status}</T> : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** The day as a road across the whole screen. Edge to edge on a phone, a rounded panel on anything wider. */
export function RoadFull({ stops, nowMin, traveler, mark, onTick, onOpen, onHold, onTraveler }: RoadProps) {
  const look = skyLookOf(useGrindLook((s) => s.sky ?? null));
  const game = useStat('spark.summary');
  const win = useWindowDimensions().width;
  const phone = useBreakpoint() === 'phone';
  const [box, setBox] = useState(0);
  const width = box || Math.min(win, 760);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const setHeight = (id: string, v: number) => setHeights((m) => (Math.abs((m[id] ?? 0) - v) < 1 ? m : { ...m, [id]: v }));
  const pos = travel(stops.map((s) => s.h), nowMin);

  const { geo, scene, anchors } = useMemo(() => {
    const g = layoutFull(stops.map((s) => heights[s.h.id] ?? GUESS[s.phase]), width, pos.k);
    const a: Anchor[] = stops.map((s, i) => ({ min: s.h.time, y: g.pts[i + 1]!.y }));
    const last = stops[stops.length - 1];
    if (last) a.push({ min: Math.max(endOf(last.h), last.h.time), y: g.total });
    const sc = sceneOf(a, width, g.total, true);
    // No star behind the words: a dot beside a letter reads as a full stop.
    const inWords = (d: { x: number; y: number }) => Math.abs(d.y - g.finish.y - 42) < 30 && Math.abs(d.x - g.finish.x) < 100
      || stops.some((s, i) => { const p = g.pts[i + 1]!; return Math.abs(d.y - p.y) < (heights[s.h.id] ?? GUESS[s.phase]) / 2 + 6 && (i % 2 === 0 ? d.x > p.x : d.x < p.x); });
    return { geo: g, anchors: a, scene: { ...sc, stars: sc.stars.filter((d) => !inWords(d)) } };
  }, [stops, heights, width, pos.k]);

  const { t, here } = rideAt(geo, pos.k, pos.t);
  const all = pathOf(geo.segs);
  const done = pathOf([...geo.segs.slice(0, pos.k), head(geo.segs[pos.k] ?? geo.segs[0]!, t)]);
  const allDone = stops.length > 0 && stops.every((s) => s.phase === 'done');
  const last = stops[stops.length - 1];
  const w = Math.min(width, LANE);
  const lane = { x: (width - w) / 2, w };
  const skyY = (y: number) => skyAt(minAt(anchors, y));
  const foot = skyY(geo.finish.y + 40);
  const footInk = inkOn(foot);

  return (
    <View testID="road-full" onLayout={(e) => { const v = Math.round(e.nativeEvent.layout.width); if (v > 0 && v !== box) setBox(v); }}
      style={{ height: geo.total, marginHorizontal: phone ? -16 : 0, borderRadius: 28, overflow: 'hidden', backgroundColor: skyY(0) }}>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0 }}>
        <RoadArt full width={width} height={geo.total} all={all} done={done} scene={scene} line="transparent" look={look} />
      </View>

      {stops.map((s, i) => (
        <Words key={s.h.id} s={s} i={i} p={geo.pts[i + 1]!} left={i % 2 === 0} lane={lane} sky={skyY(geo.pts[i + 1]!.y)} veil={!!look} nowMin={nowMin}
          onTick={() => onTick(s.h.id)} onOpen={() => onOpen(s.h.id)} onHold={onHold ? () => onHold(s.h.id) : undefined} onHeight={(v) => setHeight(s.h.id, v)} />
      ))}

      <View pointerEvents="none" style={{ position: 'absolute', left: geo.finish.x - 7, top: geo.finish.y - 34 }}><Art xml={FLAG} w={34} h={40} viewBox="0 0 34 40" /></View>
      <View style={{ position: 'absolute', left: 16, right: 16, top: geo.finish.y + 22, alignItems: 'center' }}>
        <View style={{ alignItems: 'center', paddingHorizontal: 10, borderRadius: 14, backgroundColor: look ? `${foot}c8` : 'transparent' }}>
          <T w={700} color={footInk} center>{allDone ? 'Finish. Every stop done.' : 'Finish'}</T>
          {last ? <T size={14} lh={19} color={footInk} center>{`Day ends ${formatTime(endOf(last.h))}`}</T> : null}
        </View>
      </View>

      {stops.map((s, i) => <StopDot key={s.h.id} big h={s.h} phase={s.phase} mark={mark} p={geo.pts[i + 1]!} onTick={() => onTick(s.h.id)} />)}

      <View pointerEvents="none" style={{ position: 'absolute', left: here.x - 52, top: here.y + 23, width: 104, alignItems: 'center' }}>
        <View style={{ width: 104, borderRadius: 10, paddingVertical: 1, backgroundColor: DARK, alignItems: 'center' }}>
          <T size={12} lh={16} w={700} color="#fbf8f1" maxFontSizeMultiplier={1.2}>{`Now ${formatTime(nowMin)}`}</T>
        </View>
      </View>
      <Pressable onPress={onTraveler} accessibilityRole="button" accessibilityLabel={`Now ${formatTime(nowMin)}`} accessibilityHint="Says where your day stands."
        style={{ position: 'absolute', left: here.x - 28, top: here.y - 28, width: 56, height: 56 }}>
        <Glow color="#ffd447" />
        <Mover kind={traveler} deg={here.deg} />
      </Pressable>
      {game?.blueFlame && !game.quiet ? (
        <View accessible accessibilityLabel="Blue flame. Three on time in a row." pointerEvents="none" style={{ position: 'absolute', left: here.x + 16, top: here.y - 38, width: 24, height: 28 }}>
          <Art xml={BLUE_FLAME} w={24} h={28} viewBox="0 0 24 28" />
        </View>
      ) : null}
    </View>
  );
}
