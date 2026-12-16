import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useBreakpoint, useLayoutTheme } from '@/ui';

export type Bp = 'phone' | 'tablet' | 'desktop' | 'wide';

/** Bento web layout only: web window widths: under 600 phone, 600 to 959 tablet, 960 to 1199 desktop, 1200 and up wide. Native is always phone. */
export function useBp(): Bp {
  const bp = useBreakpoint();
  // Classic keeps the previous web design: the phone arrangement at every width.
  return useLayoutTheme() === 'classic' ? 'phone' : bp;
}

/** Tile columns for a breakpoint: 1 on a phone, 2 on tablet and desktop, 3 when wide. */
export const colsOf = (bp: Bp): 1 | 2 | 3 => (bp === 'phone' ? 1 : bp === 'wide' ? 3 : 2);

/** Bento grid: a plain column on a phone; a wrapping row of tiles from tablet up. */
export function Bento({ children, gap = 16 }: { children: ReactNode; gap?: number }) {
  const bp = useBp();
  if (bp === 'phone') return <View style={{ gap }}>{children}</View>;
  return <View testID="bento" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'stretch' }}>{children}</View>;
}

/** One tile slot. `span` is out of 3 columns when wide; on tablet and desktop span 1 is half and larger spans are the full row. */
export function Cell({ span = 1, children, style }: { span?: 1 | 2 | 3; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const bp = useBp();
  if (bp === 'phone') return <View style={style}>{children}</View>;
  const cols = colsOf(bp);
  const share = cols === 3 ? span / 3 : span === 1 ? 1 / 2 : 1;
  const basis = `${share * 100 - (share === 1 ? 0 : 2)}%` as const;
  return <View style={[{ flexGrow: 1, flexShrink: 1, flexBasis: basis, minWidth: share === 1 ? 0 : 260, maxWidth: '100%' }, style]}>{children}</View>;
}
