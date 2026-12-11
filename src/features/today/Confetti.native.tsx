import { Canvas, Group, Rect } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { burst, CONFETTI_COLORS, pieceAt, SPAN, type Piece } from './confetti';
import type { ConfettiProps } from './Confetti';

export type { ConfettiProps };

const COUNT = 32;

function Bit({ p, t, ox, oy }: { p: Piece; t: SharedValue<number>; ox: number; oy: number }) {
  const at = useDerivedValue(() => pieceAt(p, t.value, ox, oy));
  const transform = useDerivedValue(() => [{ translateX: at.value.x }, { translateY: at.value.y }, { rotate: at.value.rot }]);
  const opacity = useDerivedValue(() => at.value.opacity);
  return (
    <Group transform={transform} opacity={opacity}>
      <Rect x={-p.size / 2} y={-p.size / 3} width={p.size} height={(p.size * 2) / 3} color={CONFETTI_COLORS[p.color]} />
    </Group>
  );
}

/** A short burst from `origin` over the whole screen. Does nothing when the phone asks for less motion. */
export function Confetti({ burstKey, origin }: ConfettiProps) {
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const t = useSharedValue(SPAN);
  const pieces = useMemo(() => burst(burstKey, COUNT), [burstKey]);
  useEffect(() => {
    if (burstKey === 0 || reduce) return;
    t.value = 0;
    t.value = withTiming(SPAN, { duration: SPAN * 1000, easing: Easing.linear });
  }, [burstKey, reduce, t]);

  if (burstKey === 0 || reduce) return null;
  return (
    <Canvas testID="confetti" pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { width, height }]}>
      {pieces.map((p, i) => <Bit key={`${burstKey}-${i}`} p={p} t={t} ox={origin.x} oy={origin.y} />)}
    </Canvas>
  );
}
