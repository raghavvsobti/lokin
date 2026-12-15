import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { endOf, spanOf, type Phase } from '@/features/habits/span';
import type { Habit } from '@/features/habits/types';
import { formatTime, plural } from '@/lib/format';
import { useTheme } from '@/theme';
import { Art, Flame, Icon, T } from '@/ui';
import type { IconName } from '@/ui/icon';

import { useStat } from '@/lib/stats';

import { useGrindLook, type DoneMark, type Traveler } from './look';
import { at, head, pathOf, segments, travel, type Pt } from './road';
import { pictureFor, LIT, onSky, scene as sceneOf, skyAt, skyLookOf, type Anchor } from './road-art';
import { RoadArt } from './RoadArt';
import { rangeText, spanText } from './timeline';

/** The small blue flame that shows after three on-time ticks in a row. */
const BLUE_FLAME = '<path d="M12 2c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 2-5 3-7 .5 2 1.500 3 2.500 3C10 9 10.500 5 12 2z" fill="#3d8bff" stroke="#17140f" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 13c.6 2.500 3 3.500 3 6.500a3 3 0 0 1-6 0c0-1.500 1-2.500 1.500-3.500.5.800 1 1.200 1.500 1.200 0-1.200 0-2.500 0-4.200z" fill="#bfe0ff"/>';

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

const RUNNER = '<circle cx="36" cy="12" r="8" fill="#17140f"/><path d="M33 23 26 40l10 8-4 15" fill="none" stroke="#17140f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 40 14 46 8 60" fill="none" stroke="#17140f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 26l11 7 9-5" fill="none" stroke="#ff5c39" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M31 26 19 29l-4-9" fill="none" stroke="#ff5c39" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
// Seen from above, nose down, so it can turn with the road.
const CAR = '<rect x="3" y="9" width="6" height="12" rx="3" fill="#17140f"/><rect x="31" y="9" width="6" height="12" rx="3" fill="#17140f"/><rect x="3" y="39" width="6" height="12" rx="3" fill="#17140f"/><rect x="31" y="39" width="6" height="12" rx="3" fill="#17140f"/><rect x="6" y="3" width="28" height="54" rx="11" fill="#ff5c39" stroke="#17140f" stroke-width="3"/><path d="M11 36h18l-2 9H13z" fill="#fbf8f1" stroke="#17140f" stroke-width="2.4" stroke-linejoin="round"/><path d="M13 17h14l1 7H12z" fill="#fbf8f1" stroke="#17140f" stroke-width="2.4" stroke-linejoin="round"/><circle cx="13" cy="53" r="2" fill="#ffd447"/><circle cx="27" cy="53" r="2" fill="#ffd447"/>';
// The bought rides are drawn the same way: seen from above, nose down, so they turn with the road.
const BIKE = '<rect x="16" y="2" width="8" height="19" rx="4" fill="#17140f"/><rect x="16" y="39" width="8" height="19" rx="4" fill="#17140f"/><rect x="18.5" y="14" width="3" height="32" rx="1.5" fill="#ff5c39" stroke="#17140f" stroke-width="2"/><path d="M13 31 8 41M27 31l5 10" fill="none" stroke="#17140f" stroke-width="3.4" stroke-linecap="round"/><rect x="4" y="40" width="32" height="5" rx="2.5" fill="#17140f"/><ellipse cx="20" cy="26" rx="9" ry="7" fill="#ff5c39" stroke="#17140f" stroke-width="2.4"/><circle cx="20" cy="30" r="5.4" fill="#ffd447" stroke="#17140f" stroke-width="2.4"/>';
const AUTO = '<rect x="16" y="45" width="8" height="13" rx="3.5" fill="#17140f"/><rect x="2" y="8" width="6" height="14" rx="3" fill="#17140f"/><rect x="32" y="8" width="6" height="14" rx="3" fill="#17140f"/><path d="M8 3h24l3 31-6 14H11L5 34z" fill="#ffd447" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="7" width="20" height="23" rx="5" fill="#17140f"/><rect x="13" y="10" width="14" height="17" rx="3" fill="#ff5c39"/><path d="M12 33h16l-1.5 5h-13z" fill="#fbf8f1" stroke="#17140f" stroke-width="2.2" stroke-linejoin="round"/><circle cx="14" cy="44" r="2" fill="#fbf8f1"/><circle cx="26" cy="44" r="2" fill="#fbf8f1"/>';
const ROCKET = '<path d="M20 1c3.5 4 5 7 4 11h-8c-1-4 .5-7 4-11z" fill="#ffd447" stroke="#17140f" stroke-width="2" stroke-linejoin="round"/><path d="M10 21 2 36l8 2zM30 21l8 15-8 2z" fill="#ff5c39" stroke="#17140f" stroke-width="2.6" stroke-linejoin="round"/><path d="M10 14h20v30q0 6-10 14-10-8-10-14z" fill="#fbf8f1" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/><path d="M10 44q0 6 10 14 10-8 10-14z" fill="#ff5c39" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="28" r="5.2" fill="#92c7ff" stroke="#17140f" stroke-width="2.6"/>';
/** Rides drawn from above. The car is one of them. */
export const FROM_ABOVE: Partial<Record<Traveler, string>> = { car: CAR, bike: BIKE, auto: AUTO, rocket: ROCKET };
const STAR = '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="#ffd447" stroke="#17140f" stroke-width="1.8" stroke-linejoin="round"/>';
const HEART = '<path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z" fill="#ff5c39" stroke="#17140f" stroke-width="1.8" stroke-linejoin="round"/>';

/** The drawings of the bought marks, 24 by 24. The Spark shop shows them. */
export const MARK_ART = { star: STAR, heart: HEART } as const;

/** What a finished stop shows: the flame, a check, or a bought star or heart. */
export function MarkGlyph({ mark, size }: { mark: DoneMark; size: number }) {
  if (mark === 'flame') return <Flame size={size} lit />;
  if (mark === 'star') return <Art xml={STAR} size={size} viewBox="0 0 24 24" />;
  if (mark === 'heart') return <Art xml={HEART} size={size} viewBox="0 0 24 24" />;
  return <Icon name="check" size={size - 2} color="#17140f" sw={2.6} />;
}

const FLAG = '<path d="M8 4v32" stroke="#17140f" stroke-width="3.5" stroke-linecap="round"/><path d="M8 5h22l-5 7 5 7H8z" fill="#ff5c39" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/>';

function Chip({ label, strong }: { label: string; strong?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, backgroundColor: strong ? c.ink : c.fill }}>
      <T size={13} lh={18} w={700} color={strong ? c.onink : 'ink'}>{label}</T>
    </View>
  );
}

/** Two rings that swell and fade behind the traveler. Still when motion is reduced. */
function Glow({ color }: { color: string }) {
  const reduce = useReducedMotion();
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    a.value = withRepeat(withTiming(1, { duration: 1800 }), -1, false);
    b.value = withDelay(900, withRepeat(withTiming(1, { duration: 1800 }), -1, false));
    return () => { cancelAnimation(a); cancelAnimation(b); };
  }, [reduce, a, b]);
  const ra = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - a.value), transform: [{ scale: 0.8 + a.value * 1.5 }] }));
  const rb = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - b.value), transform: [{ scale: 0.8 + b.value * 1.5 }] }));
  const ring = { position: 'absolute' as const, left: 4, top: 4, width: 48, height: 48, borderRadius: 24, backgroundColor: color };
  return (
    <>
      <Animated.View style={[ring, reduce ? { opacity: 0.35, transform: [{ scale: 1.3 }] } : ra]} />
      {reduce ? null : <Animated.View style={[ring, rb]} />}
    </>
  );
}

/** The runner or the car, moving in place: the runner bobs and rocks, the car hums. */
function Mover({ kind, deg }: { kind: Traveler; deg: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    v.value = withRepeat(withSequence(withTiming(1, { duration: kind === 'runner' ? 260 : 90 }), withTiming(0, { duration: kind === 'runner' ? 260 : 90 })), -1, false);
    return () => cancelAnimation(v);
  }, [reduce, kind, v]);
  const run = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * v.value }, { rotate: `${-7 + 14 * v.value}deg` }] }));
  const hum = useAnimatedStyle(() => ({ transform: [{ rotate: `${deg}deg` }, { translateX: (v.value - 0.5) * 1.2 }] }));
  const above = FROM_ABOVE[kind];
  if (above) {
    return <Animated.View style={[{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }, reduce ? { transform: [{ rotate: `${deg}deg` }] } : hum]}><Art xml={above} w={28} h={42} viewBox="0 0 40 60" /></Animated.View>;
  }
  return (
    <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.card, borderWidth: 2.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={reduce ? undefined : run}><Art xml={RUNNER} w={24} h={28} viewBox="0 0 60 70" /></Animated.View>
      </View>
    </View>
  );
}

/** The button on the road for one stop. It ticks the habit, and pops when it turns done. */
function StopDot({ h, phase, mark, p, onTick }: { h: Habit; phase: Phase; mark: DoneMark; p: Pt; onTick: () => void }) {
  const { c } = useTheme();
  const done = phase === 'done';
  const now = phase === 'now';
  const reduce = useReducedMotion();
  const pop = useSharedValue(1);
  const burst = useSharedValue(1);
  const [was, setWas] = useState(done);
  useEffect(() => {
    if (done === was) return;
    setWas(done);
    if (done && !reduce) {
      pop.value = withSequence(withTiming(1.4, { duration: 130 }), withSpring(1, { damping: 9 }));
      burst.value = 0;
      burst.value = withTiming(1, { duration: 620 });
    }
  }, [done, was, pop, burst, reduce]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // A ring that flies out from the stop when it is ticked.
  const ring = useAnimatedStyle(() => ({ opacity: 1 - burst.value, transform: [{ scale: 0.6 + burst.value * 2.2 }] }));
  const size = now ? 36 : 32;
  return (
    <Pressable onPress={onTick} hitSlop={4} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${done ? 'Untick' : 'Tick'} ${h.name}`}
      style={{ position: 'absolute', left: p.x - 24, top: p.y - 24, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: '#ffd447' }, ring]} />
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center',
        borderColor: phase === 'missed' ? c.sub : c.ink, borderStyle: phase === 'missed' ? 'dashed' : 'solid',
        backgroundColor: done && mark === 'check' ? '#8fe0b0' : c.card }, st]}>
        {done ? <MarkGlyph mark={mark} size={20} /> : null}
      </Animated.View>
    </Pressable>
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
export function Road({ stops, nowMin, traveler, mark, onTick, onOpen, onHold, onTraveler }: {
  stops: readonly RoadStop[]; nowMin: number; traveler: Traveler; mark: DoneMark;
  onTick: (id: string) => void; onOpen: (id: string) => void; onHold?: (id: string) => void; onTraveler: () => void;
}) {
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
