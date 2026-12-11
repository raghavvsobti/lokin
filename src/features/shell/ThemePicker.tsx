import { View } from 'react-native';

import { setSettings, useSettings, type ThemeId } from '@/lib/settings';
import { THEME_NAMES, THEMES, useTheme } from '@/theme';
import { Icon, Press, T, toast } from '@/ui';

/** One row per theme: its name, a line about it and its colours. Tap one to wear it. */
export function ThemePicker({ onPick }: { onPick?: (id: ThemeId) => void }) {
  const { c, dark } = useTheme();
  const current = useSettings((s) => s.theme as ThemeId | undefined) ?? 'bodega';
  return (
    <View style={{ gap: 10 }}>
      {THEME_NAMES.map((id) => {
        const t = THEMES[id];
        const p = dark ? t.dark : t.light;
        const on = id === current;
        const dots = [p.ink, t.hero.pop, t.hero.butter, t.hero.mint, t.hero.sky, t.hero.rose];
        return (
          <Press key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${t.label}. ${t.blurb}`}
            onPress={() => { if (on) return; setSettings({ theme: id }); toast(`${t.label} is on.`); onPick?.(id); }}
            style={{ minHeight: 76, borderRadius: 20, borderWidth: on ? 2.5 : 1.5, borderColor: on ? c.ink : c.line, backgroundColor: p.paper, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={18} lh={23} w={700} title color={p.ink}>{t.label}</T>
              <T size={14} lh={19} color={p.sub}>{t.blurb}</T>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                {dots.map((hex, i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: hex, borderWidth: 1.5, borderColor: p.ink }} />)}
              </View>
            </View>
            {on ? <View testID={`theme-on-${id}`} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: p.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={18} color={p.onink} /></View> : null}
          </Press>
        );
      })}
    </View>
  );
}
