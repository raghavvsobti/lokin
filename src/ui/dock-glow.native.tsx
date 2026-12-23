import { BlurMask, Canvas, Group, LinearGradient, RoundedRect, vec } from '@shopify/react-native-skia';
import { View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';

import { shade } from './color';
import { HERO } from '@/theme';
import type { GlowProps } from './dock-glow';
import { Pill } from './dock-pill';

export type { GlowProps };

/** Room around the bar so the glow is not clipped. */
const BLEED = 14;
const R = 26;

/**
 * Native dock highlight, drawn with Skia on the UI thread: a soft tomato glow,
 * a tomato body with a slight top-to-bottom gradient, and a thin shine along
 * the top. It stretches between `tail` and `lead`, like liquid.
 *
 * A plain pill sits under the canvas. Android sometimes hands a canvas a fresh surface (back from
 * another app, a screen shown again) and nothing repaints it until a value moves, which left the
 * chosen tab with dark words on a dark bar. The plain pill is a view, so the tab always has its ground.
 */
export function DockGlow({ lead, tail, cell, pad, height }: GlowProps) {
  const x = useDerivedValue(() => BLEED + pad + Math.min(lead.value, tail.value) * cell);
  const w = useDerivedValue(() => cell + Math.abs(lead.value - tail.value) * cell);
  const shineX = useDerivedValue(() => x.value + 10);
  const shineW = useDerivedValue(() => Math.max(0, w.value - 20));
  const h = height - pad * 2;
  const y = BLEED + pad;
  if (!cell) return null;
  return (
    <>
    <Pill lead={lead} tail={tail} cell={cell} pad={pad} height={height} />
    <View testID="dock-pill" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none"
      style={{ position: 'absolute', top: -BLEED, left: -BLEED, right: -BLEED, bottom: -BLEED }}>
      <Canvas style={{ flex: 1 }}>
        <RoundedRect x={x} y={y + 4} width={w} height={h} r={R} color={HERO.pop} opacity={0.45}>
          <BlurMask blur={12} style="normal" />
        </RoundedRect>
        <RoundedRect x={x} y={y} width={w} height={h} r={R}>
          <LinearGradient start={vec(0, y)} end={vec(0, y + h)} colors={[shade(HERO.pop, 0.22), HERO.pop]} />
        </RoundedRect>
        <Group opacity={0.55}>
          <RoundedRect x={shineX} y={y + 2} width={shineW} height={h * 0.45} r={R - 4}>
            <LinearGradient start={vec(0, y + 2)} end={vec(0, y + h * 0.45)} colors={['rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']} />
          </RoundedRect>
        </Group>
      </Canvas>
    </View>
    </>
  );
}
