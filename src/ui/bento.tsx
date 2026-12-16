import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useWide } from './screen';

/**
 * Bento layout for wide web screens (the approved "A · Bento" design). On a phone or a narrow
 * window it is a plain column with the screen's usual gap, so phone layouts stay as they are.
 * On wide web it is a wrapping row of tiles: each `BentoCell` takes 1, 2 or 3 columns of 3.
 */
export function BentoGrid({ children, gap = 16, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  const wide = useWide();
  if (!wide) return <View style={[{ gap }, style]}>{children}</View>;
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'stretch' }, style]}>{children}</View>;
}

/** One tile slot in a `BentoGrid`. `span` is out of 3 columns on wide web; ignored on a phone. */
export function BentoCell({ span = 1, children, style }: { span?: 1 | 2 | 3; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const wide = useWide();
  if (!wide) return <View style={style}>{children}</View>;
  // flex-basis by share of 3, minus the gaps it does not cover. flexGrow lets a short last row fill.
  const basis = `${(span / 3) * 100 - (span === 3 ? 0 : 2)}%` as const;
  return <View style={[{ flexGrow: 1, flexShrink: 1, flexBasis: basis, minWidth: span === 1 ? 260 : 420 }, style]}>{children}</View>;
}
