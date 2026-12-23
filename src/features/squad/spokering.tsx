import { memo, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';
import { ringColor } from './vibe';

export type SpokeRingProps = { size: number; frac: number; stroke?: number; children?: ReactNode };

/** The part of a circle from the top, clockwise. `frac` is over 0 and under 1. */
export function arcOf(size: number, stroke: number, frac: number): string {
  const mid = size / 2;
  const r = (size - stroke) / 2;
  const a = frac * Math.PI * 2 - Math.PI / 2;
  return `M${mid} ${mid - r}A${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${(mid + Math.cos(a) * r).toFixed(2)} ${(mid + Math.sin(a) * r).toFixed(2)}`;
}

/**
 * How long since you spoke, as a ring around the face: it fills and turns from green to tomato as the
 * gap runs out. A page holds a hundred of these, so it is drawn once and never moves. A bare ring and
 * a full ring are a plain border. (Each used to be its own Skia canvas, and scrolling paid for it.)
 */
export const SpokeRing = memo(function SpokeRing({ size, frac, stroke = 3, children }: SpokeRingProps) {
  const { c } = useTheme();
  const part = frac > 0.02 && frac < 0.98;
  return (
    <View testID="spoke-ring" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: part ? 0 : stroke, borderColor: frac > 0.02 ? ringColor(frac) : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      {part ? (
        <Svg pointerEvents="none" width={size} height={size} style={{ position: 'absolute', top: 0, left: 0 }}>
          <Circle cx={size / 2} cy={size / 2} r={(size - stroke) / 2} fill="none" stroke={c.fill} strokeWidth={stroke} />
          <Path d={arcOf(size, stroke, frac)} fill="none" stroke={ringColor(frac)} strokeWidth={stroke} strokeLinecap="round" />
        </Svg>
      ) : null}
      {children}
    </View>
  );
});
