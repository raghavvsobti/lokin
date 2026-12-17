import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { ON_HERO, useTheme } from '@/theme';
import { T } from '@/ui';

/** A bento tile for wide web. Plain: card colour, faint border. With `bg`: a colour tile with a 2px ink border. */
export function Tile({ bg, pad = 20, gap = 12, children, style }: { bg?: string; pad?: number; gap?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, pro } = useTheme();
  return (
    <View style={[{ flex: 1, borderRadius: pro ? 18 : 28, padding: pad, gap, backgroundColor: pro ? c.card : bg ?? c.card, borderWidth: pro ? 1 : bg ? 2 : 1.5, borderColor: pro ? c.line : bg ? '#17140f' : c.line }, style]}>{children}</View>
  );
}

/** A summary tile: a short label, then rows of a big Gabarito number and its caption. Colour tiles use dark text. */
export function StatTile({ label, bg, stats, row }: { label: string; bg?: string; stats: { n: string; of: string }[]; row?: boolean }) {
  const { pro } = useTheme();
  const ink = bg && !pro ? ON_HERO : 'ink';
  const sub = bg && !pro ? ON_HERO : 'sub';
  return (
    <Tile bg={bg} style={{ justifyContent: 'center' }}>
      <T size={15} lh={20} w={700} color={ink}>{label}</T>
      <View style={row ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: 32, rowGap: 8 } : { gap: 12 }}>
      {stats.map((s) => (
        <View key={s.of} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <T size={40} lh={44} w={800} title em={-0.02} color={ink}>{s.n}</T>
          <T size={15} lh={20} w={600} color={sub} style={{ flexShrink: 1 }}>{s.of}</T>
        </View>
      ))}
      </View>
    </Tile>
  );
}
