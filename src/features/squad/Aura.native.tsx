'use no memo';
import { Canvas, Fill, Path, Shader, Skia, usePathValue } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo } from 'react';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { rgb } from '@/features/places/globe';

import { AURA_S, AURA_SKSL, LAND_S, SPECKS, speckAt, strength } from './light';
import type { AuraProps } from './Aura';

export type { AuraProps };

const hex = (c: string): [number, number, number] => (/^#[0-9a-f]{6}$/i.test(c) ? rgb(c) : [1, 1, 1]);

/** The light behind the orbit, one Skia canvas for the whole stage. It stops by itself. */
export const Aura = memo(function Aura({ w, h, ring, tints, landing }: AuraProps) {
  const effect = useMemo(() => Skia.RuntimeEffect.Make(AURA_SKSL), []);
  const reduce = useReducedMotion();
  const t = useSharedValue(reduce ? AURA_S : 0);
  const land = useSharedValue(1);
  useEffect(() => {
    if (!reduce) t.value = withTiming(AURA_S, { duration: AURA_S * 1000, easing: Easing.linear });
  }, [reduce, t]);
  useEffect(() => {
    if (!landing || reduce) return;
    land.value = 0;
    land.value = withTiming(1, { duration: LAND_S * 1000, easing: Easing.linear });
  }, [landing, reduce, land]);

  const { x, y } = landing ?? { x: 0, y: 0 };
  const paint = useMemo(() => ({ uMid: [w / 2, h / 2], uRing: [ring.rx, ring.ry], uFresh: hex(tints.fresh), uSoon: hex(tints.soon), uLate: hex(tints.late), uHitTint: hex(landing?.tint ?? tints.fresh) }), [w, h, ring.rx, ring.ry, tints, landing?.tint]);
  const uniforms = useDerivedValue(() => ({ ...paint, uT: t.value, uPower: strength(t.value), uHit: [x, y, land.value] }));
  const specks = usePathValue((path) => {
    'worklet';
    if (land.value >= 1) return;
    for (const s of SPECKS) {
      const p = speckAt(s, land.value);
      if (p.r > 0) path.addCircle(x + p.x, y + p.y, p.r);
    }
  });
  if (!effect) return null;
  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      <Fill><Shader source={effect} uniforms={uniforms} /></Fill>
      <Path path={specks} color={tints.soon} />
    </Canvas>
  );
});
