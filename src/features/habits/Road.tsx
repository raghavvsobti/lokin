import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { endOf, spanOf, type Phase } from '@/features/habits/span';
import type { Habit } from '@/features/habits/types';
import { formatTime, plural } from '@/lib/format';
import { useTheme } from '@/theme';
import { RoadBands } from './RoadBands';
import { RoadFull } from './RoadFull';
import { RoadPlain } from './RoadPlain';
import { Art, Flame, Icon, T, useBento } from '@/ui';
import type { IconName } from '@/ui/icon';

import { useStat } from '@/lib/stats';

import { BLUE_FLAME, FLAG } from './glyphs';
import { roadOf, useGrindLook, type DoneMark, type Traveler } from './look';
import { at, head, pathOf, segments, travel, type Pt } from './road';
import { pictureFor, LIT, onSky, scene as sceneOf, skyAt, skyLookOf, type Anchor } from './road-art';
import { RoadArt } from './RoadArt';
import { Glow, Mover, StopDot } from './roadParts';
import { RoadWide } from './RoadWide';
import { rangeText, spanText } from './timeline';


export { BLUE_FLAME, FLAG, FROM_ABOVE, MARK_ART, MarkGlyph, RUNNER } from './glyphs';

/** The strip the road snakes in, left of the cards. */
const COL = 102;
const LEFT = 32;
const RIGHT = 70;
/** How far below a row's top its stop sits: level with the name. */
const STOP_Y = 28;
const GATE = 34;
const FINISH = 76;
/** A row's height until it has been measured. */
const GUESS = 104;
/** The same for a done stop, which draws smaller. */
const DONE_GUESS = 72;


function Chip({ label, strong }: { label: string; strong?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, backgroundColor: strong ? c.ink : c.fill }}>
      <T size={13} lh={18} w={700} color={strong ? c.onink : 'ink'}>{label}</T>
    </View>
  );
}

/** The card beside a stop. Opens the habit. */
function StopCard({ h, i, phase, nowMin, days, extra, onOpen, onHold, onTick, onHeight }: { h: Habit; i: number; phase: Phase; nowMin: number; days: number; extra?: string; onOpen: () => void; onHold?: () => void; onTick: () => void; onHeight: (v: number) => void }) {
  const { c } = useTheme();
  const done = phase === 'done';
  const now = phase === 'now';
  const range = rangeText(h);
  const len = spanText(spanOf(h));
  const status = phase === 'missed' ? 'Missed. Still counts if you tick it.' : now ? `ends in ${spanText(endOf(h) - nowMin)}` : phase === 'next' ? `in ${spanText(h.time - nowMin)}` : null;
  const pct = Math.min(100, Math.max(0, ((nowMin - h.time) / Math.max(1, spanOf(h))) * 100));
  // The tile wears the sky of the stop's own hour, so the cards read like the strip beside them.
  const sky = skyAt(h.time);
  const pic = pictureFor(h.name);
  const tile = done ? 34 : now ? 48 : 40;
  // Cards slide in one after another the first time the road shows.
  const reduce = useReducedMotion();
  const inn = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) inn.value = withDelay(Math.min(i, 8) * 70, withSpring(1, { damping: 16, stiffness: 140 })); }, [reduce, inn, i]);
  const enter = useAnimatedStyle(() => ({ opacity: inn.value, transform: [{ translateX: (1 - inn.value) * 28 }] }));
  const label = `${h.name}, ${range}, ${len}${extra ? `, ${extra}` : ''}, ${plural(days, 'day')} streak${done ? ', done' : phase === 'missed' ? ', missed' : now ? ', now' : phase === 'next' ? ', next' : ''}`;
  return (
    <View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={{ paddingLeft: COL + 6, paddingBottom: done ? 8 : 12, minHeight: done ? DONE_GUESS : GUESS, opacity: phase === 'missed' ? 0.72 : 1 }}>
      <Animated.View style={enter}>
      <Pressable onPress={onOpen} onLongPress={onHold} accessibilityHint={onHold ? 'Hold for more' : undefined} accessibilityRole="button" accessibilityLabel={label}
        style={({ pressed }) => ({ minHeight: done ? 56 : 64, padding: done ? 9 : now ? 14 : 12, borderRadius: now ? 26 : 22, gap: now ? 10 : 6, overflow: 'hidden',
          backgroundColor: done ? c.fill : c.card, borderWidth: now ? 2.5 : 1.5, borderColor: now ? c.ink : c.line, transform: [{ scale: pressed ? 0.98 : 1 }],
          ...(now ? { boxShadow: `4px 4px 0px ${c.ink}` } : null) })}>
        {/* The card on now fills from the left as its time runs. */}
        {now ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: LIT, opacity: 0.22 }} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: tile, height: tile, borderRadius: tile * 0.34, backgroundColor: sky, borderWidth: 1.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
            {'d' in pic ? <Icon d={pic.d} size={tile * 0.56} color={onSky(sky)} sw={2} /> : <Icon name={pic.name as IconName} size={tile * 0.56} color={onSky(sky)} sw={2} />}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}>
              {now ? <Chip label="Now" strong /> : phase === 'next' ? <Chip label="Next" /> : null}
              <T size={now ? 21 : done ? 16 : 17} lh={now ? 26 : done ? 21 : 22} w={now || phase === 'next' ? 700 : 600} title={now} style={{ flexShrink: 1 }}>{h.name}</T>
            </View>
            <T size={done ? 13 : 14} lh={done ? 18 : 19} color="sub">{`${range}, ${len}`}</T>
            {extra ? <T size={done ? 13 : 14} lh={done ? 18 : 19} w={600} color="sub">{extra}</T> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Flame size={done ? 20 : 22} lit={done} />
            <T w={600} color={done ? 'ink' : 'sub'} style={{ minWidth: 20 }}>{String(days)}</T>
          </View>
        </View>
        {now ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1, minWidth: 110 }}><T size={15} lh={20} w={700}>{status}</T></View>
            <Pressable onPress={onTick} accessibilityRole="button" accessibilityLabel={`Mark ${h.name} done`}
              style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
              <T w={700} color={c.onink}>Tick it</T>
            </Pressable>
          </View>
        ) : status ? <T size={14} lh={19} color="sub">{status}</T> : null}
      </Pressable>
      </Animated.View>
    </View>
  );
}

/** `extra` is one short line under the time, like `2 of 3 steps`. */
export type RoadStop = { h: Habit; phase: Phase; days: number; extra?: string };

/**
 * The day as a road. It runs from a start gate through every stop to a finish flag. The part
 * already travelled is coloured, and a runner or a car sits where the clock is.
 */
export type RoadProps = {
  stops: readonly RoadStop[]; nowMin: number; traveler: Traveler; mark: DoneMark;
  onTick: (id: string) => void; onOpen: (id: string) => void; onHold?: (id: string) => void; onTraveler: () => void;
};

/** Wide web in the Bento layout draws the road sideways. Phones and Classic draw the one picked in Road style. */
export function Road(props: RoadProps) {
  const wide = useBento();
  const { pro } = useTheme();
  const kind = roadOf(useGrindLook((s) => s.road));
  // Professional themes show the day as a plain timeline, on every screen size.
  if (pro) return <RoadPlain {...props} />;
  if (wide) return <RoadWide {...props} />;
  return kind === 'side' ? <RoadTall {...props} /> : kind === 'bands' ? <RoadBands {...props} /> : <RoadFull {...props} />;
}

function RoadTall({ stops, nowMin, traveler, mark, onTick, onOpen, onHold, onTraveler }: RoadProps) {
  const { c } = useTheme();
  const look = skyLookOf(useGrindLook((s) => s.sky ?? null));
  const game = useStat('spark.summary');
  const [heights, setHeights] = useState<Record<string, number>>({});
  const setHeight = (id: string, v: number) => setHeights((m) => (Math.abs((m[id] ?? 0) - v) < 1 ? m : { ...m, [id]: v }));

  const geo = useMemo(() => {
    let y = GATE;
    const pts: Pt[] = [{ x: COL / 2, y: 10 }];
    stops.forEach((s, i) => {
      pts.push({ x: i % 2 === 0 ? LEFT : RIGHT, y: y + STOP_Y });
      y += heights[s.h.id] ?? (s.phase === 'done' ? DONE_GUESS : GUESS);
    });
    pts.push({ x: COL / 2, y: y + FINISH - 34 });
    const total = y + FINISH;
    // Which minute of the day each height stands for, so the sky behind matches the clock.
    const anchors: Anchor[] = stops.map((s, i) => ({ min: s.h.time, y: pts[i + 1]!.y }));
    const lastStop = stops[stops.length - 1];
    if (lastStop) anchors.push({ min: Math.max(endOf(lastStop.h), lastStop.h.time), y: total });
    return { pts, total, segs: segments(pts), scene: sceneOf(anchors, COL, total) };
  }, [stops, heights]);

  const pos = travel(stops.map((s) => s.h), nowMin);
  const seg = geo.segs[pos.k] ?? geo.segs[0]!;
  const here = at(seg, pos.t);
  const done = pathOf([...geo.segs.slice(0, pos.k), head(seg, pos.t)]);
  const all = pathOf(geo.segs);
  const allDone = stops.length > 0 && stops.every((s) => s.phase === 'done');
  const last = stops[stops.length - 1];

  return (
    <View style={{ minHeight: geo.total }}>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0 }}>
        <RoadArt width={COL} height={geo.total} all={all} done={done} scene={geo.scene} line={c.line} look={look} />
      </View>

      <View style={{ height: GATE, paddingLeft: COL + 6, justifyContent: 'center' }}>
        <T size={13} lh={18} w={700} color="sub">{stops[0] ? `Start, ${formatTime(stops[0].h.time)}` : 'Start'}</T>
      </View>
      {stops.map((s, i) => (
        <StopCard key={s.h.id} i={i} h={s.h} phase={s.phase} nowMin={nowMin} days={s.days} extra={s.extra} onTick={() => onTick(s.h.id)} onOpen={() => onOpen(s.h.id)} onHold={onHold ? () => onHold(s.h.id) : undefined} onHeight={(v) => setHeight(s.h.id, v)} />
      ))}
      <View style={{ height: FINISH, paddingLeft: COL + 6, justifyContent: 'center' }}>
        <T w={700}>{allDone ? 'Finish. Every stop done.' : 'Finish'}</T>
        {last ? <T size={14} lh={19} color="sub">{`Day ends ${formatTime(endOf(last.h))}`}</T> : null}
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: COL / 2 - 6, top: geo.total - 34 - 34 }}><Art xml={FLAG} w={34} h={40} viewBox="0 0 34 40" /></View>

      {stops.map((s, i) => <StopDot key={s.h.id} h={s.h} phase={s.phase} mark={mark} p={geo.pts[i + 1]!} onTick={() => onTick(s.h.id)} />)}

      {/* The time label hangs below the traveler and must not swallow taps meant for a stop dot under it. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: here.x - 52, top: here.y + 24, width: 104, alignItems: 'center' }}>
        <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 10, backgroundColor: c.ink, width: 104, alignItems: 'center' }}>
          <T size={12} lh={16} w={700} color={c.onink} maxFontSizeMultiplier={1.2}>{`Now ${formatTime(nowMin)}`}</T>
        </View>
      </View>
      <Pressable onPress={onTraveler} accessibilityRole="button" accessibilityLabel={`Now ${formatTime(nowMin)}`} accessibilityHint="Says where your day stands."
        style={{ position: 'absolute', left: here.x - 28, top: here.y - 28, width: 56, height: 56 }}>
        <Glow color="#ffd447" />
        <Mover kind={traveler} deg={here.deg} />
      </Pressable>
      {/* Three on-time ticks in a row today light a blue flame beside the traveler. */}
      {game?.blueFlame && !game.quiet ? (
        <View accessible accessibilityLabel="Blue flame. Three on time in a row." pointerEvents="none" style={{ position: 'absolute', left: here.x + 12, top: here.y - 34, width: 24, height: 28 }}>
          <Art xml={BLUE_FLAME} w={24} h={28} viewBox="0 0 24 28" />
        </View>
      ) : null}
    </View>
  );
}
