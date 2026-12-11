import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { EASE_OUT } from './ease';

/** A tick that draws itself (path trim from 0 to 1 over 220 ms). Reduce motion shows it whole. */
export function Tick({ size, color }: { size: number; color: string }) {
  const reduce = useReducedMotion();
  const end = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    end.value = reduce ? 1 : withTiming(1, { duration: 220, easing: EASE_OUT });
  }, [reduce, end]);
  const path = useMemo(
    () => Skia.Path.MakeFromSVGString(`M ${size * 0.2} ${size * 0.54} L ${size * 0.42} ${size * 0.76} L ${size * 0.82} ${size * 0.28}`) ?? Skia.Path.Make(),
    [size],
  );
  return (
    <Canvas pointerEvents="none" style={{ width: size, height: size }}>
      <Path path={path} style="stroke" strokeWidth={2.4} strokeCap="round" strokeJoin="round" color={color} start={0} end={end} />
    </Canvas>
  );
}
