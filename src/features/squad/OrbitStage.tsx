import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';

import { initialOf } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { HERO, useTheme } from '@/theme';
import { Icon, T } from '@/ui';
import { EASE_ARRIVE, EASE_DRIVE } from '@/ui/ease';
import { Aura } from './Aura';
import type { Landing } from './light';
import { firstName } from './logic';
import { FACE, NAME_H, placeOrbit, rings, YOU, ZONES, type Orbiter, type Spot, type Zone } from './orbit';
import { Face } from './parts';
import type { Person } from './store';
import { GREEN } from './vibe';

const INK = '#17140f';
/** Read at draw time, so a new theme recolours the rings. */
export const zoneTint = (z: Zone) => (z === 'late' ? HERO.pop : z === 'soon' ? HERO.butter : GREEN);
/** The professional themes keep their hero colours pale, too pale for a thin ring. */
const PRO: Record<Zone, string> = { fresh: GREEN, soon: '#d99a2b', late: '#d6453d' };
const ringTint = (z: Zone, pro: boolean) => (pro ? PRO[z] : zoneTint(z));
const WORD: Record<Zone, string> = { fresh: 'Fresh', soon: 'Soon', late: 'Late' };
const PING = { from: { opacity: 0.8, transform: [{ scale: 0.95 }] }, to: { opacity: 0, transform: [{ scale: 1.5 }] } };
/** The invisible square around a face, so even the small ones are easy to hit. */
const HIT = 56;

/** The three rings, drawn once. */
const Rings = memo(function Rings({ w, h }: { w: number; h: number }) {
  const { theme, dark, pro } = useTheme();
  const r = rings(w, h);
  return (
    <Svg key={`${theme}${dark}`} width={w} height={h} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }}>
      {[...ZONES].reverse().map((z) => (
        <Ellipse key={z} cx={w / 2} cy={h / 2} rx={r[z].rx} ry={r[z].ry} fill={ringTint(z, pro)} fillOpacity={dark ? 0.1 : 0.16} stroke={ringTint(z, pro)} strokeOpacity={dark ? 0.5 : 0.8} strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
      ))}
    </Svg>
  );
});

/** One person. They swing out from you when the page opens, and glide to a new ring when a chat is logged. */
const Orbiting = memo(function Orbiting({ o, spot, w, h, i, on, names, bday, onPick, onHold }: {
  o: Orbiter; spot: Spot; w: number; h: number; i: number; on: boolean; names: boolean; bday: boolean; onPick: (id: string) => void; onHold: (p: Person) => void;
}) {
  const { c, pro } = useTheme();
  const reduce = useReducedMotion();
  const { p } = o.e;
  const size = FACE[o.zone];
  const r = rings(w, h)[o.zone];
  const at = useSharedValue(reduce ? spot.at : spot.at - 1.1);
  const rx = useSharedValue(reduce ? r.rx : 0);
  const ry = useSharedValue(reduce ? r.ry : 0);
  const first = useRef(true);
  useEffect(() => {
    if (reduce) { at.value = spot.at; rx.value = r.rx; ry.value = r.ry; return; }
    const go = (v: number) => (first.current ? withDelay(i * 35, withTiming(v, { duration: 700, easing: EASE_ARRIVE })) : withTiming(v, { duration: 900, easing: EASE_DRIVE }));
    // The short way round.
    const turn = Math.PI * 2;
    const to = at.value + ((((spot.at - at.value) % turn) + turn * 1.5) % turn) - Math.PI;
    at.value = go(first.current ? spot.at : to);
    rx.value = go(r.rx);
    ry.value = go(r.ry);
    first.current = false;
  }, [spot.at, r.rx, r.ry, reduce, i, at, rx, ry]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: Math.cos(at.value) * rx.value }, { translateY: Math.sin(at.value) * ry.value }] }));
  const late = o.zone === 'late';
  return (
    <Animated.View style={[{ position: 'absolute', left: w / 2 - HIT / 2, top: h / 2 - HIT / 2, width: HIT, height: HIT, zIndex: on ? 2 : 1 }, style]}>
      <Pressable testID={`orbit-${o.zone}-${p.id}`} onPress={() => onPick(p.id)} onLongPress={() => onHold(p)} delayLongPress={320} accessibilityRole="button" accessibilityState={{ selected: on }}
        accessibilityLabel={`${p.name}${late ? ', call due' : bday ? ', birthday this week' : ''}`} accessibilityHint="Shows them below. Hold for quick actions" hitSlop={{ bottom: 10 }}
        style={{ width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' }}>
        {on && !reduce ? <Animated.View key={p.id} pointerEvents="none" style={{ position: 'absolute', width: size + 8, height: size + 8, borderRadius: size, borderWidth: 2, borderColor: ringTint(o.zone, pro), opacity: 0, animationName: PING, animationDuration: '1100ms', animationIterationCount: 2, animationTimingFunction: 'ease-out' }} /> : null}
        <Animated.View style={{ borderRadius: size, borderWidth: 2.5, borderColor: on ? c.ink : ringTint(o.zone, pro), padding: 1.5, backgroundColor: c.paper, transform: [{ scale: on ? 1.12 : 1 }], transitionProperty: 'transform', transitionDuration: reduce ? '0ms' : '220ms', transitionTimingFunction: 'ease-out' }}>
          <Face p={p} size={size - 8} />
        </Animated.View>
        {bday ? (
          <View style={{ position: 'absolute', top: 0, right: 0, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.paper, backgroundColor: HERO.butter, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="gift" size={10} color={INK} sw={2.3} />
          </View>
        ) : null}
      </Pressable>
      {/* The label above already says the name, so a screen reader skips this one. */}
      {names ? (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: HIT / 2 + size / 2 + (on ? 4 : 1), left: -20, right: -20, height: NAME_H, alignItems: 'center' }}>
          <T size={11} lh={NAME_H} w={on ? 800 : 700} color="ink" center style={{ paddingHorizontal: 4, borderRadius: 7, overflow: 'hidden', backgroundColor: `${c.paper}b8` }}>{firstName(p.name)}</T>
        </View>
      ) : null}
    </Animated.View>
  );
});

/** You in the middle, your people around you. Tap a face to bring them up in the card below, hold it for quick actions. */
export function OrbitStage({ list, more, sel, height = 284, bdays, onPick, onHold }: { list: readonly Orbiter[]; more: number; sel: string | null; height?: number; /** Who has a birthday inside a week. */ bdays: ReadonlySet<string>; onPick: (id: string) => void; onHold: (p: Person) => void }) {
  const { c, pro } = useTheme();
  const { width: win, fontScale } = useWindowDimensions();
  const [w, setW] = useState(0);
  const me = useSettings((s) => s.name);
  const wide = w || Math.min(win, 720) - 32;
  // Where everyone was, so only the person you called moves.
  const held = useRef<{ w: number; h: number; spots: Map<string, Spot> } | null>(null);
  const spots = useMemo(() => {
    const was = held.current && held.current.w === wide && held.current.h === height ? held.current.spots : undefined;
    const next = placeOrbit(list, wide, height, was);
    held.current = { w: wide, h: height, spots: next };
    return next;
  }, [list, wide, height]);
  // Someone moved to the inner ring: light opens where they land, once the glide is over.
  const reduce = useReducedMotion();
  const [landing, setLanding] = useState<Landing | null>(null);
  const zones = useRef(new Map<string, Zone>());
  useEffect(() => {
    const was = zones.current;
    zones.current = new Map(list.map((o) => [o.e.p.id, o.zone]));
    const back = list.find((o) => o.zone === 'fresh' && was.has(o.e.p.id) && was.get(o.e.p.id) !== 'fresh');
    const spot = back ? spots.get(back.e.p.id) : undefined;
    if (!spot || reduce) return undefined;
    const t = setTimeout(() => setLanding((l) => ({ x: spot.x, y: spot.y, tint: ringTint('fresh', pro), key: (l?.key ?? 0) + 1 })), 760);
    return () => clearTimeout(t);
  }, [list, spots, reduce, pro]);
  const late = ringTint('late', pro);
  const soon = ringTint('soon', pro);
  const tints = useMemo(() => ({ fresh: GREEN, soon, late }), [soon, late]);
  const outer = useMemo(() => rings(wide, height).late, [wide, height]);
  return (
    <View testID="orbit" onLayout={(e) => { const n = Math.floor(e.nativeEvent.layout.width); if (n && n !== w) setW(n); }} style={{ height }}>
      <Rings w={wide} h={height} />
      <Aura w={wide} h={height} ring={outer} tints={tints} landing={landing} />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: wide / 2 - YOU / 2, top: height / 2 - YOU / 2, width: YOU, height: YOU, borderRadius: YOU / 2, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <T size={me ? 22 : 15} lh={26} w={800} title color={c.onink}>{me ? initialOf(me) : 'You'}</T>
      </View>
      {list.map((o, i) => (
        <Orbiting key={o.e.p.id} o={o} spot={spots.get(o.e.p.id)!} w={wide} h={height} i={i} on={o.e.p.id === sel} names={fontScale <= 1.3} bday={bdays.has(o.e.p.id)} onPick={onPick} onHold={onHold} />
      ))}
      <View style={{ position: 'absolute', left: 4, bottom: 0, gap: 1 }}>
        {ZONES.map((z) => (
          <View key={z} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ringTint(z, pro) }} />
            <T size={11} lh={15} w={600} color="sub">{WORD[z]}</T>
          </View>
        ))}
      </View>
      {more ? <T size={12} lh={16} w={700} color="sub" style={{ position: 'absolute', right: 4, top: 0 }}>{`+${more} more late`}</T> : null}
    </View>
  );
}
