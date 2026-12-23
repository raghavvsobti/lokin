import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { BASE, GRID, moodLabel, swOf, type Shape } from './art';
import type { Mood } from './mood';
import { useLook } from './useLook';

export type MascotProps = {
  mood: Mood;
  /** Width and height in dp. */
  size?: number;
  /** Draw the round mood colour behind the flame, as on the design. */
  disc?: boolean;
  style?: StyleProp<ViewStyle>;
};

function Piece({ s, k }: { s: Shape; k: number }) {
  return (
    <Path d={s.d} fill={s.fill ?? 'none'} stroke={s.stroke} strokeWidth={s.sw === undefined ? undefined : swOf(s.sw, k)} strokeLinecap="round" strokeLinejoin="round" />
  );
}

/**
 * The flame character on web and in tests: flat SVG, still. Native draws the same shapes with Skia
 * and an idle animation (Mascot.native.tsx). Use it anywhere the flame has a feeling.
 */
export function Mascot({ mood, size = 48, disc = false, style }: MascotProps) {
  const look = useLook(mood);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={moodLabel(mood)} testID={`mascot-${mood}`} style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`}>
        {disc ? <Circle cx={GRID / 2} cy={GRID / 2} r={GRID / 2} fill={look.disc} /> : null}
        <G transform={`translate(${BASE.x} ${BASE.y}) scale(${look.k}) translate(${-BASE.x} ${-BASE.y})`}>
          {look.shapes.map((s, i) => <Piece key={i} s={s} k={look.k} />)}
        </G>
        {look.zs.map((s, i) => <Piece key={`z${i}`} s={s} k={1} />)}
      </Svg>
    </View>
  );
}
