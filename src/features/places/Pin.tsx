import { useEffect, type ReactNode } from 'react';
import { HERO } from '@/theme';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { Face } from '@/features/squad/parts';
import { T } from '@/ui';

import type { FriendPin } from './LiveMap';

const CREAM = '#fbf8f1';
const INK = '#17140f';
/** Bubble, pointer and name label. The pointer tip sits `TIP` px below the middle of the marker. */
export const BUBBLE = 56;
const POINTER = 8;
const LABEL = 20;
/** How far to push a marker up so the pointer tip lands on its spot (marker is anchored at its centre). */
export const TIP_LIFT = (BUBBLE + POINTER + LABEL) / 2 - (BUBBLE + POINTER);

/** A bubble with a white ring and a small pointer, springing in after `delay` ms. Snap Map style. */
function Bubble({ children, name, delay, selected, onPress, label, tone, count = 1 }: { children: ReactNode; name: string; delay: number; selected?: boolean; onPress?: () => void; label: string; tone?: string; count?: number }) {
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
        style={{ width: BUBBLE, height: BUBBLE, borderRadius: BUBBLE / 2, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', borderWidth: selected ? 3 : 0, borderColor: tone ?? INK, elevation: 5, shadowColor: INK, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
        {children}
      </Pressable>
      {count > 1 ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: -4, left: '50%', marginLeft: BUBBLE / 2 - 18, minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: HERO.pop, borderWidth: 2, borderColor: CREAM, alignItems: 'center', justifyContent: 'center' }}>
          <T size={12} lh={16} w={700} color={INK}>{count}</T>
        </View>
      ) : null}
      <View style={{ minHeight: LABEL, maxWidth: 160, paddingHorizontal: 7, borderRadius: LABEL / 2, backgroundColor: INK, justifyContent: 'center', marginTop: POINTER }}>
        <T size={12} lh={16} w={700} color={CREAM} center>{name}</T>
      </View>
    </Animated.View>
  );
}

/** A friend on the map: their face in a ringed bubble, first name under it. People in one place share one bubble, with a count. */
export function FriendBubble({ f, selected, onPress }: { f: FriendPin; selected: boolean; onPress: () => void }) {
  const many = f.ids.length > 1;
  return (
    <Bubble name={f.label} delay={f.delay} selected={selected} onPress={onPress} count={f.ids.length}
      label={many ? `${f.label}, saved in ${f.city}` : `${f.name}, saved in ${f.city}`}>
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
