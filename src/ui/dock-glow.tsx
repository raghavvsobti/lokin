import type { SharedValue } from 'react-native-reanimated';

import { Pill } from './dock-pill';

/** Geometry shared by the web and native dock highlight. */
export type GlowProps = {
  /** Leading and trailing edge of the highlight, in tab units. They spring at different speeds, so the pill stretches as it travels. */
  lead: SharedValue<number>;
  tail: SharedValue<number>;
  /** Width of one tab cell, the bar's inner padding and its height. */
  cell: number;
  pad: number;
  height: number;
};

/** Web and test highlight: the plain pill. Native lays a Skia glow over it (dock-glow.native.tsx). */
export function DockGlow(p: GlowProps) {
  return <Pill {...p} testID="dock-pill" />;
}
