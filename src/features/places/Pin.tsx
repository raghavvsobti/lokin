import { useEffect, type ReactNode } from 'react';
import { HERO } from '@/theme';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { Face } from '@/features/squad/parts';
import { T } from '@/ui';

import type { FriendPin } from './LiveMap';
import { BUNCH_MAX, bunchFace, bunchRadius, bunchReach, honeycomb, TAP_MAX } from './where';

const CREAM = '#fbf8f1';
const INK = '#17140f';
/** Bubble, pointer and name label. The pointer tip sits `TIP` px below the middle of the marker. */
export const BUBBLE = 56;
const POINTER = 8;
const LABEL = 20;
/** How far to push a marker up so the pointer tip lands on its spot (marker is anchored at its centre). */
export const TIP_LIFT = (BUBBLE + POINTER + LABEL) / 2 - (BUBBLE + POINTER);
/** The same for a bunch of `n` faces, which is taller. */
export function tipLift(n: number): number {
  if (n <= 1) return TIP_LIFT;
  const { up, down } = bunchReach(n);
  return (LABEL - POINTER - up - down) / 2;
}

/** A bubble with a white ring and a small pointer, springing in after `delay` ms. Snap Map style. */
function Bubble({ children, name, delay, selected, onPress, label, tone, guess }: { children: ReactNode; name: string; delay: number; selected?: boolean; onPress?: () => void; label: string; tone?: string; guess?: boolean }) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(reduce ? 1 : 0);
  const sel = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    if (!reduce) pop.value = withDelay(delay, withSpring(1, { damping: 9, stiffness: 180, mass: 0.8 }));
  }, [delay, reduce, pop]);
  useEffect(() => {
    sel.value = reduce ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, { damping: 12, stiffness: 260 });
  }, [selected, reduce, sel]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 2), transform: [{ scale: pop.value * (1 + 0.14 * sel.value) }] }));
  return (
    <Animated.View style={[{ alignItems: 'center', height: BUBBLE + POINTER + LABEL, minWidth: BUBBLE }, st]}>
      {/* The pointer: a square turned 45 degrees, painted first so the bubble covers its top half. */}
      <View style={{ position: 'absolute', top: BUBBLE - 6, width: 12, height: 12, backgroundColor: selected ? (tone ?? INK) : CREAM, transform: [{ rotate: '45deg' }] }} />
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected }} hitSlop={4}
        style={{ width: BUBBLE, height: BUBBLE, borderRadius: BUBBLE / 2, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', borderWidth: selected ? 3 : guess ? 2 : 0, borderStyle: guess && !selected ? 'dashed' : 'solid', borderColor: tone ?? INK, elevation: 5, shadowColor: INK, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
        {children}
      </Pressable>
      <View style={{ minHeight: LABEL, maxWidth: 160, paddingHorizontal: 7, borderRadius: LABEL / 2, backgroundColor: INK, justifyContent: 'center', marginTop: POINTER }}>
        <T size={12} lh={16} w={700} color={CREAM} center>{name}</T>
      </View>
    </Animated.View>
  );
}

/** Everyone in one spot, packed like honeycomb so no face hides another. The name under them opens the list. */
function Bunch({ f, selectedId, onPress, onPickPerson }: { f: FriendPin; selectedId: string | null; onPress: () => void; onPickPerson: (id: string) => void }) {
  const reduce = useReducedMotion();
  const n = f.folk.length;
  const shown = Math.min(n, BUNCH_MAX);
  const s = bunchFace(shown);
  const r = bunchRadius(n);
  const { up, down } = bunchReach(n);
  const spots = honeycomb(shown);
  const over = n - BUNCH_MAX;
  const each = n <= TAP_MAX;
  const label = `${f.label}, ${n} people here`;
  return (
    <Animated.View testID={`bunch-${f.id}`} style={[{ alignItems: 'center', width: Math.max(r * 2, 120), height: up + down + POINTER + LABEL }, reduce ? null : { animationName: BLOOM, animationDuration: '420ms', animationDelay: `${f.delay}ms`, animationTimingFunction: 'ease-out', animationFillMode: 'backwards' }]}>
      <View style={{ position: 'absolute', top: up + down - 9, width: 14, height: 14, backgroundColor: CREAM, transform: [{ rotate: '45deg' }] }} />
      <Pressable onPress={onPress} accessible={!each} accessibilityRole="button" accessibilityLabel={label} style={{ width: r * 2, height: up + down }}>
        {spots.map(([x, y], i) => {
          const who = f.folk[i]!;
          const on = who.id === selectedId;
          const count = over > 0 && i === shown - 1;
          const box = { position: 'absolute', left: r + x * (s + 3) - s / 2 - 2, top: up + y * (s + 3) - s / 2 - 2, width: s + 4, height: s + 4, borderRadius: s, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 2.5 : who.guess ? 1.5 : 0, borderStyle: who.guess && !on ? 'dashed' : 'solid', borderColor: INK, zIndex: on ? 2 : 1 } as const;
          if (count) return <View key="more" style={[box, { backgroundColor: HERO.pop, borderWidth: 0 }]}><T size={11} lh={14} w={800} color={INK}>{`+${over + 1}`}</T></View>;
          const face = <Face p={who.person} size={s - 2} />;
          return each ? (
            <Pressable key={who.id} onPress={() => onPickPerson(who.id)} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={3} accessibilityLabel={`${who.name}${who.guess ? ', a guess' : ''}`} style={box}>{face}</Pressable>
          ) : <View key={who.id} style={box}>{face}</View>;
        })}
      </Pressable>
      <Pressable onPress={onPress} hitSlop={12} accessible={each} accessibilityRole="button" accessibilityLabel={label} style={{ minHeight: LABEL, maxWidth: 160, paddingHorizontal: 8, borderRadius: LABEL / 2, backgroundColor: INK, justifyContent: 'center', marginTop: POINTER }}>
        <T size={12} lh={16} w={700} color={CREAM} center>{f.label}</T>
      </Pressable>
    </Animated.View>
  );
}
const BLOOM = { from: { opacity: 0, transform: [{ scale: 0.7 }] }, '70%': { opacity: 1, transform: [{ scale: 1.06 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } };

/** A friend on the map: their face in a ringed bubble, first name under it. A dashed ring is a guess. People close together are one bunch. */
export function FriendBubble({ f, selectedId, onPick, onPickPerson }: { f: FriendPin; selectedId: string | null; onPick: (id: string) => void; onPickPerson: (id: string) => void }) {
  if (f.folk.length > 1) return <Bunch f={f} selectedId={selectedId} onPress={() => onPick(f.id)} onPickPerson={onPickPerson} />;
  const guess = f.folk[0]?.guess;
  return (
    <Bubble name={f.label} delay={f.delay} selected={selectedId === f.id} onPress={() => onPick(f.id)} guess={guess} label={guess ? `${f.name}, a guess` : `${f.name}, saved in ${f.city}`}>
      <Face p={f.person} size={BUBBLE - 8} />
    </Bubble>
  );
}

/** You: your initial in a bubble, with the pulse ring breathing out behind it. */
export function MeBubble({ initial }: { initial: string }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduce) p.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - p.value), transform: [{ scale: 0.6 + p.value * 1.4 }] }));
  return (
    <View accessibilityLabel="You" style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 64, height: 64, borderRadius: 32, backgroundColor: HERO.pop }, ring]} />
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: HERO.pop, borderWidth: 3, borderColor: CREAM, alignItems: 'center', justifyContent: 'center', elevation: 5 }}>
        <T size={18} lh={22} w={700} title color={INK}>{initial}</T>
      </View>
    </View>
  );
}

/**
 * The pin that stays in the middle of the map while the map moves under it. It lifts while
 * you drag and drops with a bounce when you let go. Its tip marks the spot.
 */
export function CenterPin({ lifted }: { lifted: boolean }) {
  const reduce = useReducedMotion();
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = reduce ? (lifted ? 1 : 0) : withSpring(lifted ? 1 : 0, lifted ? { damping: 14, stiffness: 220 } : { damping: 8, stiffness: 260, mass: 0.7 });
  }, [lifted, reduce, up]);
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: -14 * up.value }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.35 - 0.2 * up.value, transform: [{ scaleX: 1 - 0.45 * up.value }] }));
  return (
    <View testID="center-pin" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {/* The box is twice the pin height so the tip sits on the exact centre. */}
      <View style={{ height: 104, alignItems: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, pin]}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#17140f', borderWidth: 3, borderColor: '#fbf8f1', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: HERO.pop }} />
          </View>
          <View style={{ width: 3, height: 18, backgroundColor: '#17140f', borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
        </Animated.View>
        <Animated.View style={[{ width: 14, height: 5, borderRadius: 3, backgroundColor: '#17140f', marginTop: -2 }, shadow]} />
      </View>
    </View>
  );
}
