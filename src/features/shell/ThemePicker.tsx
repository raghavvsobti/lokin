import { View } from 'react-native';

import { useGrindLook } from '@/features/habits/look';
import { itemOf } from '@/features/spark/items';
import { setSettings, useSettings, type ThemeId } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { THEME_NAMES, THEMES, useTheme } from '@/theme';
import { PAID_THEME_IDS, PAID_THEMES } from '@/theme/paid';
import { Icon, Press, T, toast } from '@/ui';

import { themeItemId, usePaidTheme } from './AppTheme';

/**
 * One row per theme: its name, a line about it and its colours. Tap one to wear it. The five free themes
 * come first. Themes from the Spark shop follow: a lock and the price until they are bought.
 */
export function ThemePicker({ onPick }: { onPick?: (id: ThemeId) => void }) {
  const { c, dark } = useTheme();
  const free = useSettings((s) => s.theme as ThemeId | undefined) ?? 'bodega';
  const owned = useStat('spark.owned') ?? [];
  const paidOn = usePaidTheme();
  const current = paidOn ?? free;
  const rows = [...THEME_NAMES.map((id) => ({ id: id as string, t: THEMES[id], price: 0, locked: false })), ...PAID_THEME_IDS.map((id) => ({ id, t: PAID_THEMES[id]!, price: itemOf(themeItemId(id))?.cost ?? 0, locked: !owned.includes(themeItemId(id)) }))];
  return (
    <View style={{ gap: 10 }}>
      {rows.map(({ id, t, price, locked }) => {
        const p = dark ? t.dark : t.light;
        const on = id === current;
        const dots = [p.ink, t.hero.pop, t.hero.butter, t.hero.mint, t.hero.sky, t.hero.rose];
        const paid = price > 0;
        const press = () => {
          if (locked) { toast(`${t.label} costs ${price} Spark. Buy it in the Spark shop.`); return; }
          if (on) return;
          if (paid) useGrindLook.getState().wear('theme', themeItemId(id));
          else { useGrindLook.getState().wear('theme', null); setSettings({ theme: id as ThemeId }); }
          toast(`${t.label} is on.`);
          if (!paid) onPick?.(id as ThemeId);
        };
        return (
          <Press key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={locked ? `${t.label}. ${t.blurb}. Locked. Costs ${price} Spark.` : `${t.label}. ${t.blurb}`}
            onPress={press}
            style={{ minHeight: 76, borderRadius: 20, borderWidth: on ? 2.5 : 1.5, borderColor: on ? c.ink : c.line, borderStyle: locked ? 'dashed' : 'solid', backgroundColor: p.paper, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={18} lh={23} w={700} title color={p.ink}>{t.label}</T>
              <T size={14} lh={19} color={p.sub}>{t.blurb}</T>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                {dots.map((hex, i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: hex, borderWidth: 1.5, borderColor: p.ink }} />)}
              </View>
            </View>
            {locked ? (
              <View style={{ alignItems: 'center', gap: 2 }}>
                <Icon name="lock" size={20} color={p.sub} />
                <T size={14} lh={18} w={700} color={p.ink}>{String(price)}</T>
              </View>
            ) : null}
            {on ? <View testID={`theme-on-${id}`} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: p.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={18} color={p.onink} /></View> : null}
          </Press>
        );
      })}
    </View>
  );
}
