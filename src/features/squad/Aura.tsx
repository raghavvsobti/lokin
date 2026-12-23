import { memo } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { SPECKS, type Landing } from './light';
import type { Zone } from './orbit';

export type AuraProps = { w: number; h: number; ring: { rx: number; ry: number }; tints: Record<Zone, string>; /** Someone just landed here. */ landing: Landing | null };

const RIPPLE = { from: { opacity: 0, transform: [{ scale: 0.2 }] }, '30%': { opacity: 0.55 }, to: { opacity: 0, transform: [{ scale: 1.08 }] } };
const OPEN = { from: { opacity: 0.9, transform: [{ scale: 0.4 }] }, to: { opacity: 0, transform: [{ scale: 2 }] } };
/** One flight per speck, made once. */
const FLY = SPECKS.map((s) => {
  const at = (k: number) => [{ translateX: Math.cos(s.angle) * (16 + s.reach * k) }, { translateY: Math.sin(s.angle) * (16 + s.reach * k) + 8 * k }];
  return { from: { opacity: 1, transform: at(0) }, to: { opacity: 0, transform: at(1) } };
});

/** The web and tests: the same light made of plain views. The phone draws `Aura.native` with Skia. */
export const Aura = memo(function Aura({ w, h, ring, tints, landing }: AuraProps) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <View testID="aura" pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      {(['fresh', 'soon', 'late'] as const).map((z, i) => (
        <Animated.View key={z} style={{ position: 'absolute', left: w / 2 - ring.rx, top: h / 2 - ring.ry, width: ring.rx * 2, height: ring.ry * 2, borderRadius: ring.rx, borderWidth: 5, borderColor: tints[z], opacity: 0, animationName: RIPPLE, animationDuration: '3000ms', animationDelay: `${i * 900}ms`, animationIterationCount: 2, animationTimingFunction: 'ease-out' }} />
      ))}
      {landing ? (
        <View key={landing.key} testID="landing" style={{ position: 'absolute', left: landing.x, top: landing.y }}>
          <Animated.View style={{ position: 'absolute', left: -26, top: -26, width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: landing.tint, opacity: 0, animationName: OPEN, animationDuration: '900ms', animationTimingFunction: 'ease-out' }} />
          {SPECKS.map((s, i) => (
            <Animated.View key={i} style={{ position: 'absolute', left: -s.size * 1.4, top: -s.size * 1.4, width: s.size * 2.8, height: s.size * 2.8, borderRadius: s.size * 1.4, backgroundColor: i % 3 ? landing.tint : tints.soon, opacity: 0, animationName: FLY[i], animationDuration: '900ms', animationDelay: `${Math.round(s.late * 900)}ms`, animationTimingFunction: 'ease-out' }} />
          ))}
        </View>
      ) : null}
    </View>
  );
});
