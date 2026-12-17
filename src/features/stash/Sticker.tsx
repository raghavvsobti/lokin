import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Rise, Springy } from '@/features/fx/motion';
import { go } from '@/lib/routes';
import { ON_HERO, useTheme } from '@/theme';
import { useBp } from '@/features/bento/Grid';
import { Icon, T, type IconName } from '@/ui';

export type Sticker = { key: string; icon: IconName | ReactNode; title: string; sub?: string; trail: string; spoken?: string; to: string; bg: string };

const TILT = ['-2deg', '1.5deg', '1deg', '-1.5deg', '-1deg', '2deg'] as const;

/**
 * The drawer: sticker-like tiles, each a little crooked, that spring in one after another.
 * The last tile spans the row when the count is odd.
 */
export function StickerGrid({ items }: { items: Sticker[] }) {
  const { c, dark, pro } = useTheme();
  const bp = useBp();
  if (bp !== 'phone') {
    // Bento: flat tiles with an ink edge, 2 to 4 to a row, a short last row grows to fill.
    const per = bp === 'wide' ? 4 : bp === 'desktop' ? 3 : 2;
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
        {items.map((s, i) => {
          const ink = !pro && s.bg === 'ink';
          const fg = pro ? 'ink' : ink ? 'onink' : ON_HERO;
          return (
            <Rise key={s.key} index={i} style={{ flexGrow: 1, flexShrink: 1, flexBasis: `${100 / per - 3}%`, minWidth: 150 }}>
              <Springy onPress={() => go(s.to)} accessibilityRole="button" accessibilityLabel={`${s.title}, ${s.spoken ?? s.trail}`} to={0.97}
                style={{ flex: 1, backgroundColor: pro ? c.card : ink ? c.ink : s.bg, borderRadius: pro ? 18 : 28, minHeight: pro ? 132 : 150, padding: 20, borderWidth: pro ? 1 : 2, borderColor: pro ? c.line : dark ? c.line : '#17140f', justifyContent: 'space-between', gap: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8, rowGap: 4 }}>
                  <View style={{ width: 44, height: 44, borderRadius: pro ? 12 : 22, backgroundColor: pro ? c.fill : ink ? (dark ? 'rgba(23,20,15,0.12)' : 'rgba(255,255,255,0.16)') : 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                    {typeof s.icon === 'string' ? <Icon name={s.icon as IconName} size={pro ? 22 : 24} color={pro ? c.tint : ink ? c.onink : ON_HERO} /> : s.icon}
                  </View>
                  <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
                    <T title size={pro ? 26 : 32} lh={pro ? 32 : 36} w={pro ? 700 : 800} em={-0.02} color={fg} style={{ textAlign: 'right' }}>{s.trail}</T>
                  </View>
                </View>
                <View>
                  <T w={600} lh={22} color={fg}>{s.title}</T>
                  {s.sub ? <T size={14} lh={19} color={fg} style={{ opacity: 0.75 }}>{s.sub}</T> : null}
                </View>
              </Springy>
            </Rise>
          );
        })}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
      {items.map((s, i) => {
        const wide = i === items.length - 1 && items.length % 2 === 1;
        const ink = !pro && s.bg === 'ink';
        const bg = pro ? c.card : ink ? c.ink : s.bg;
        const fg = pro ? 'ink' : ink ? 'onink' : ON_HERO;
        return (
          <Rise key={s.key} index={i} style={{ width: wide ? '100%' : '50%', padding: 6 }}>
            <Springy onPress={() => go(s.to)} accessibilityRole="button" accessibilityLabel={`${s.title}, ${s.spoken ?? s.trail}`} tilt={pro ? undefined : TILT[i % TILT.length]} to={pro ? 0.97 : 0.94} fill={pro}
              style={{ backgroundColor: bg, borderRadius: pro ? 16 : 26, minHeight: wide ? 96 : pro ? 120 : 132, padding: 16, ...(pro ? { borderWidth: 1, borderColor: c.line } : { borderWidth: 3, borderColor: dark ? c.line : '#ffffff', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 }), justifyContent: 'space-between', gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8, rowGap: 4 }}>
                <View style={{ width: 44, height: 44, borderRadius: pro ? 12 : 22, backgroundColor: pro ? c.fill : ink ? (dark ? 'rgba(23,20,15,0.12)' : 'rgba(255,255,255,0.16)') : 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  {typeof s.icon === 'string' ? <Icon name={s.icon as IconName} size={pro ? 22 : 24} color={pro ? c.tint : ink ? c.onink : ON_HERO} /> : s.icon}
                </View>
                <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
                  <T title size={22} lh={28} w={700} color={fg} style={{ textAlign: 'right' }}>{s.trail}</T>
                </View>
              </View>
              <View>
                <T w={600} lh={22} color={fg}>{s.title}</T>
                {s.sub ? <T size={14} lh={19} color={fg} style={{ opacity: 0.75 }}>{s.sub}</T> : null}
              </View>
            </Springy>
          </Rise>
        );
      })}
    </View>
  );
}
