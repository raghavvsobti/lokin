import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { endOf, spanOf } from '@/features/habits/span';
import { formatTime, plural } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Art, Flame, T, useBreakpoint } from '@/ui';
import { EASE_ARRIVE, EASE_DRIVE } from '@/ui/ease';

import { along, EDGE_X, LANE, planFull, rideAt, trackOf, WORDS_X, type Row } from './full';
import { FullArt } from './FullArt';
import { BLUE_FLAME } from './glyphs';
import { useGrindLook, type Traveler } from './look';
import type { RoadProps, RoadStop } from './Road';
import { pathOf, travel, type Pt, type Seg } from './road';
import { contrast, EDGE, FULL_W, inkOn, LIT, minAt, skyAt, skyLookOf } from './road-art';
import { FinishFlag, Glow, LiveCtx, Mover, POP, StopDot } from './roadParts';
import { rangeText, spanText, statusText } from './timeline';
import { useFront, useZone } from './useFront';

const DARK = '#17140f';
const CREAM = '#fbf8f1';
/** The words of a stop until they have been measured. */
const GUESS = { done: 47, later: 54, next: 72, missed: 68, now: 128 } as const;

/** The small label on the stop under way and the one after it. */
export function Tag({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return <View style={{ paddingHorizontal: 9, paddingVertical: 1, borderRadius: 11, backgroundColor: bg }}><T size={13} lh={18} w={700} color={fg}>{label}</T></View>;
}

/** The other ink: what reads on a label filled with `ink`. */
export const inkBack = (ink: string): string => (contrast(ink, CREAM) > contrast(ink, DARK) ? CREAM : DARK);

/** What a stop says out loud. */
export function stopLabel(s: RoadStop): string {
  const tail = s.phase === 'done' ? ', done' : s.phase === 'missed' ? ', missed' : s.phase === 'now' ? ', now' : s.phase === 'next' ? ', next' : '';
  return `${s.h.name}, ${rangeText(s.h)}, ${spanText(spanOf(s.h))}${s.extra ? `, ${s.extra}` : ''}, ${plural(s.days, 'day')} streak${tail}`;
}

/** The small lines under a stop. The countdown and the steps share one line. A missed stop has a full sentence, so its steps get their own. */
export const underLines = (status: string | null, s: RoadStop): string[] => (s.phase === 'next' ? [[status, s.extra].filter(Boolean).join('. ')] : [status, s.extra].filter((x): x is string => !!x));

type Acts = Pick<RoadProps, 'stops' | 'onTick' | 'onOpen' | 'onHold' | 'onTraveler'>;
type WordsProps = {
  s: RoadStop; x: number; y: number; left: boolean; laneX: number; laneW: number; sky: string; veil: boolean; nowMin: number; front: SharedValue<number>; hold: boolean;
  acts: { tick: (id: string) => void; open: (id: string) => void; hold: (id: string) => void }; onHeight: (id: string, h: number) => void;
};
/** Two stops that would draw the same. The page hands over fresh objects on every render, so compare what is in them. */
const sameStop = (a: RoadStop, b: RoadStop) => a.h === b.h && a.phase === b.phase && a.days === b.days && a.extra === b.extra;
const sameWords = (a: WordsProps, b: WordsProps) => sameStop(a.s, b.s) && a.x === b.x && a.y === b.y && a.left === b.left && a.laneX === b.laneX && a.laneW === b.laneW && a.sky === b.sky && a.veil === b.veil && a.hold === b.hold
  // The minute matters only to a stop that counts it.
  && (a.nowMin === b.nowMin || (a.s.phase !== 'now' && a.s.phase !== 'next'));

/** The words beside a stop, laid on the sky. The stop under way gets a card with its button. Opens the habit. They slide out from the stop when the screen reaches them. */
const Words = memo(function Words({ s, x, y, left, laneX, laneW, sky, veil, nowMin, front, hold, acts, onHeight }: WordsProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const id = s.h.id;
  const inn = useSharedValue(reduce ? 1 : 0);
  useAnimatedReaction(() => front.value > y, (now, was) => { if (now && !was && inn.value < 1) inn.value = withTiming(1, { duration: 340, easing: EASE_ARRIVE }); }, [front, y]);
  const enter = useAnimatedStyle(() => ({ opacity: inn.value, transform: [{ translateX: (1 - inn.value) * (left ? -18 : 18) }] }));
  const now = s.phase === 'now';
  const ink = now ? c.ink : inkOn(sky);
  const side = left ? 'flex-start' as const : 'flex-end' as const;
  const align = { textAlign: left ? 'left' as const : 'right' as const };
  const room = laneW - EDGE_X - WORDS_X - 10;
  const box = left ? { left: x + WORDS_X } : { left: laneX + 10 };
  const status = statusText(s.h, s.phase, nowMin);
  const under = underLines(status, s);
  return (
    // Centred on the stop by its own height, so it sits right before and after it is measured.
    <View pointerEvents="box-none" style={{ position: 'absolute', ...box, top: y - 200, height: 400, width: room, justifyContent: 'center', alignItems: side }}>
      <Animated.View onLayout={(e) => onHeight(id, e.nativeEvent.layout.height)} style={[{ maxWidth: '100%' }, now ? { width: '100%' } : null, enter]}>
        <Pressable onPress={() => acts.open(id)} onLongPress={hold ? () => acts.hold(id) : undefined} accessibilityHint={hold ? 'Hold for more' : undefined} accessibilityRole="button" accessibilityLabel={stopLabel(s)}
          style={({ pressed }) => ({ minHeight: s.phase === 'done' ? 44 : 54, justifyContent: 'center', alignItems: now ? 'stretch' : side, paddingHorizontal: now ? 14 : 8, paddingVertical: now ? 12 : 3, borderRadius: now ? 24 : 14, gap: now ? 3 : 0,
            backgroundColor: now ? c.card : veil ? `${sky}c8` : 'transparent', transform: [{ scale: pressed ? 0.97 : 1 }],
            ...(now ? { borderWidth: 2.5, borderColor: DARK } : null) })}>
          {/* A corner of the card points at its stop. */}
          {now ? <View pointerEvents="none" style={{ position: 'absolute', top: '50%', marginTop: -7, width: 14, height: 14, backgroundColor: c.card, borderColor: DARK, transform: [{ rotate: '45deg' }], ...(left ? { left: -9, borderLeftWidth: 2.5, borderBottomWidth: 2.5, borderBottomLeftRadius: 3 } : { right: -9, borderRightWidth: 2.5, borderTopWidth: 2.5, borderTopRightRadius: 3 }) }} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7, justifyContent: now ? 'flex-start' : side }}>
            {now ? <Tag label="Now" bg={c.ink} fg={c.onink} /> : s.phase === 'next' ? <Tag label="Next" bg={ink} fg={inkBack(ink)} /> : null}
            <T size={now ? 21 : 17} lh={now ? 26 : 22} w={700} title={now} color={ink} style={{ flexShrink: 1, ...(now ? null : align) }}>{s.h.name}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Flame size={18} lit />
              <T size={15} lh={20} w={700} color={ink}>{String(s.days)}</T>
            </View>
          </View>
          <T size={14} lh={19} w={500} color={now ? 'sub' : ink} style={now ? undefined : align}>{`${rangeText(s.h)}, ${spanText(spanOf(s.h))}`}</T>
          {now && s.extra ? <T size={14} lh={19} w={600} color="sub">{s.extra}</T> : null}
          {now ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <View style={{ flex: 1, minWidth: 90 }}><T size={15} lh={20} w={700}>{status}</T></View>
              <Pressable onPress={() => acts.tick(id)} accessibilityRole="button" accessibilityLabel={`Mark ${s.h.name} done`}
                style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                <T w={700} color={c.onink}>Tick it</T>
              </Pressable>
            </View>
          ) : under.map((line) => <T key={line} size={14} lh={19} w={600} color={ink} style={align}>{line}</T>)}
        </Pressable>
      </Animated.View>
    </View>
  );
}, sameWords);

const Lit = Animated.createAnimatedComponent(Path);

/**
 * The bend the traveler is on. When the screen first shows it, the traveler drives in from the stop
 * before and the road lights up behind it. The lit part is its own small picture, so only this one
 * bend is drawn while it moves. Tap the traveler and it hops.
 */
function Ride({ seg, k, t, width, traveler, nowMin, night, blue, front, top: at0, onPress }: { seg: Seg; k: number; t: number; width: number; traveler: Traveler; nowMin: number; night: boolean; blue: boolean; front: SharedValue<number>; top: SharedValue<number>; onPress: () => void }) {
  const reduce = useReducedMotion();
  const live = useZone(at0, seg.a.y, seg.b.y);
  const track = useMemo(() => trackOf(seg, 0.08, t), [seg, t]);
  const v = useSharedValue(reduce ? 1 : 0);
  const hop = useSharedValue(0);
  const end = { x: track.x[track.x.length - 1]!, y: track.y[track.y.length - 1]! };
  useAnimatedReaction(() => front.value > end.y, (now, was) => { if (now && !was && v.value === 0) v.value = withDelay(160, withTiming(1, { duration: 1150, easing: EASE_DRIVE })); }, [front, end.y]);
  // The clock crossed into the next bend: drive there too.
  const [on, setOn] = useState(k);
  useEffect(() => {
    if (on === k) return;
    setOn(k);
    if (!reduce) { v.value = 0; v.value = withTiming(1, { duration: 1150, easing: EASE_DRIVE }); }
  }, [on, k, reduce, v]);
  const { x, y, deg, run, len } = track;
  const go = useAnimatedStyle(() => ({ transform: [{ translateX: along(x, v.value) - end.x }, { translateY: along(y, v.value) - end.y }] }));
  const turn = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.value }, { rotate: `${traveler === 'flick' || traveler === 'runner' ? 0 : along(deg, v.value)}deg` }, { scale: 1 + hop.value / 90 }] }));
  const lit = useAnimatedProps(() => ({ strokeDashoffset: len - along(run, v.value) }));
  const top = seg.a.y - 20;
  const h = Math.ceil(seg.b.y - top + 20);
  const d = pathOf([seg]);
  const clock = `Now ${formatTime(nowMin)}`;
  const press = () => { if (!reduce) hop.value = withSequence(withTiming(16, { duration: 130 }), withSpring(0, POP)); onPress(); };
  return (
    <>
      <Svg pointerEvents="none" width={width} height={h} viewBox={`0 ${top} ${width} ${h}`} style={{ position: 'absolute', left: 0, top }}>
        <Lit d={d} stroke={LIT} strokeWidth={FULL_W + 1} strokeDasharray={[len, len + 40]} animatedProps={lit} fill="none" />
        <Lit d={d} stroke="#ff9d3d" strokeWidth={4} strokeDasharray={[len, len + 40]} animatedProps={lit} fill="none" />
        <Path d={d} stroke={EDGE} strokeOpacity={0.8} strokeWidth={2} strokeDasharray="4 9" strokeLinecap="round" fill="none" />
      </Svg>
      <LiveCtx.Provider value={live}>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: end.x - 52, top: end.y - 28, width: 104, height: 70, alignItems: 'center' }, go]}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 24, top: 0, width: 56, height: 56 }}><Glow color="#fff0c2" /></View>
        <View pointerEvents="none" style={{ position: 'absolute', top: 51, width: 104, borderRadius: 10, paddingVertical: 1, backgroundColor: DARK, alignItems: 'center' }}>
          <T size={12} lh={16} w={700} color={CREAM} maxFontSizeMultiplier={1.2}>{clock}</T>
        </View>
        <Pressable onPress={press} accessibilityRole="button" accessibilityLabel={clock} accessibilityHint="Says where your day stands." style={{ width: 56, height: 56 }}>
          <Animated.View style={turn}><Mover kind={traveler} deg={0} lights={night} /></Animated.View>
        </Pressable>
        {blue ? (
          <View accessible accessibilityLabel="Blue flame. Three on time in a row." pointerEvents="none" style={{ position: 'absolute', left: 68, top: -10, width: 24, height: 28 }}>
            <Art xml={BLUE_FLAME} w={24} h={28} viewBox="0 0 24 28" />
          </View>
        ) : null}
      </Animated.View>
      </LiveCtx.Provider>
    </>
  );
}

/** A light that runs down the road from a stop you ticked to the next one. */
function Pulse({ seg }: { seg: Seg }) {
  const track = useMemo(() => trackOf(seg, 0, 1), [seg]);
  const v = useSharedValue(0);
  useEffect(() => { v.value = withDelay(140, withTiming(1, { duration: 720, easing: EASE_DRIVE })); }, [v]);
  const { x, y } = track;
  const st = useAnimatedStyle(() => ({ opacity: v.value <= 0 || v.value >= 1 ? 0 : Math.min(1, 6 * v.value, 6 * (1 - v.value)), transform: [{ translateX: along(x, v.value) }, { translateY: along(y, v.value) }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -15, top: -15, width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff6c966', alignItems: 'center', justifyContent: 'center' }, st]}>
      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#ffffff' }} />
    </Animated.View>
  );
}

/** The day as a road across the whole screen. Edge to edge on a phone, a rounded panel on anything wider. */
export function RoadFull(props: RoadProps) {
  const { stops, nowMin, traveler, mark } = props;
  const reduce = useReducedMotion();
  const look = skyLookOf(useGrindLook((s) => s.sky ?? null));
  const game = useStat('spark.summary');
  const win = useWindowDimensions().width;
  const phone = useBreakpoint() === 'phone';
  const [box, setBox] = useState(0);
  const width = box || Math.min(win, 760);
  const pos = travel(stops.map((s) => s.h), nowMin);

  // Every stop reports its height as it is laid out. They land together, so the road is worked out once and not once per stop.
  const [heights, setHeights] = useState<Record<string, number>>({});
  const waiting = useRef<Record<string, number>>({});
  const frame = useRef(0);
  const onHeight = useCallback((id: string, h: number) => {
    waiting.current[id] = Math.round(h);
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const got = waiting.current;
      waiting.current = {};
      setHeights((m) => (Object.keys(got).some((k) => m[k] !== got[k]) ? { ...m, ...got } : m));
    });
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // The page passes new functions on every render. The stops hold on to these, so a stop that did not change is not drawn again.
  const latest = useRef<Acts>(props);
  useEffect(() => { latest.current = props; });
  const [pulse, setPulse] = useState<{ i: number; n: number } | null>(null);
  const acts = useMemo(() => ({
    tick: (id: string) => {
      const i = latest.current.stops.findIndex((s) => s.h.id === id);
      if (i >= 0 && latest.current.stops[i]!.phase !== 'done' && !reduce) setPulse((p) => ({ i, n: (p?.n ?? 0) + 1 }));
      latest.current.onTick(id);
    },
    open: (id: string) => latest.current.onOpen(id),
    hold: (id: string) => latest.current.onHold?.(id),
  }), [reduce]);

  // The picture depends on times and heights only. As text it stays the same from render to render.
  const key = JSON.stringify(stops.map((s): Row => [s.h.time, endOf(s.h), heights[s.h.id] ?? GUESS[s.phase]]));
  const { geo, anchors, scene, all, dashes } = useMemo(() => planFull(JSON.parse(key) as Row[], width, pos.k), [key, width, pos.k]);
  const { ref, front, onLaid, top: at0 } = useFront(geo.total);

  const night = useZone(at0, geo.finish.y - 40, geo.total);
  const { t } = rideAt(geo, pos.k, pos.t);
  const done = useMemo(() => pathOf(geo.segs.slice(0, pos.k)), [geo, pos.k]);
  const allDone = stops.length > 0 && stops.every((s) => s.phase === 'done');
  const last = stops[stops.length - 1];
  const w = Math.min(width, LANE);
  const laneX = (width - w) / 2;
  const skyY = (y: number) => skyAt(minAt(anchors, y));
  const foot = skyY(geo.finish.y + 40);
  const footInk = inkOn(foot);
  const rideSeg = geo.segs[pos.k] ?? geo.segs[0]!;

  return (
    <View ref={ref} testID="road-full" onLayout={(e) => { const v = Math.round(e.nativeEvent.layout.width); if (v > 0 && v !== box) setBox(v); onLaid(); }}
      style={{ height: geo.total, marginHorizontal: phone ? -16 : 0, borderRadius: 28, overflow: 'hidden', backgroundColor: skyY(geo.total) }}>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0 }}>
        <FullArt width={width} height={geo.total} all={all} done={done} dashes={dashes} finish={geo.finish} scene={scene} look={look} top={at0} />
      </View>

      {pulse && geo.segs[pulse.i + 1] ? <Pulse key={pulse.n} seg={geo.segs[pulse.i + 1]!} /> : null}

      {stops.map((s, i) => {
        const p: Pt = geo.pts[i + 1]!;
        return <Words key={s.h.id} s={s} x={p.x} y={p.y} left={i % 2 === 0} laneX={laneX} laneW={w} sky={skyY(p.y)} veil={!!look} nowMin={nowMin} front={front} hold={!!props.onHold} acts={acts} onHeight={onHeight} />;
      })}

      {/* The flag stands on the kerb, beside the chequered line. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: geo.finish.x + FULL_W / 2 + 6 - 8, top: geo.finish.y - 32 }}><LiveCtx.Provider value={night}><FinishFlag /></LiveCtx.Provider></View>
      <View style={{ position: 'absolute', left: 16, right: 16, top: geo.finish.y + 22, alignItems: 'center' }}>
        <View style={{ alignItems: 'center', paddingHorizontal: 10, borderRadius: 14, backgroundColor: look ? `${foot}c8` : 'transparent' }}>
          <T w={700} color={footInk} center>{allDone ? 'Finish. Every stop done.' : 'Finish'}</T>
          {last ? <T size={14} lh={19} color={footInk} center>{`Day ends ${formatTime(endOf(last.h))}`}</T> : null}
        </View>
      </View>

      <Ride seg={rideSeg} k={pos.k} t={t} width={width} traveler={traveler} nowMin={nowMin} night={contrast(skyAt(nowMin), CREAM) > 4.5} blue={!!game?.blueFlame && !game.quiet} front={front} top={at0} onPress={() => latest.current.onTraveler()} />
      {stops.map((s, i) => <StopDot key={s.h.id} big h={s.h} phase={s.phase} mark={mark} p={geo.pts[i + 1]!} front={front} onTick={() => acts.tick(s.h.id)} />)}
    </View>
  );
}
