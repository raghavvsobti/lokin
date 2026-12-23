import { View } from 'react-native';

import { plural } from '@/lib/format';
import { addDays, parseDay, useDayKey, weekday } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Card, T } from '@/ui';

import { usageLine, usageRun } from './logic';
import { useUsage } from './store';

// weekday() counts from Monday.
const LETTER = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

/** The profile card for the run of days Betterish was opened: the run, the last seven days, the best and the total. */
export function UsageCard() {
  const { c } = useTheme();
  const today = useDayKey();
  const days = useUsage((s) => s.days);
  const best = useUsage((s) => s.best);
  const total = useUsage((s) => s.total);
  const u = usageRun(days, today, best, total);
  const set = new Set(days);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <Card>
      <View accessible accessibilityLabel={`App streak. ${plural(u.run, 'day')} in a row. Best ${plural(u.best, 'day')}. ${plural(u.total, 'day')} in all.`} style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: 12, rowGap: 4 }}>
          <View style={{ flexShrink: 1 }}>
            <T size={14} lh={18} w={700} color="sub">App streak</T>
            <T size={40} lh={44} w={800} title em={-0.02}>{plural(u.run, 'day')}</T>
          </View>
          <T size={14} lh={20} color="sub" style={{ flexShrink: 1 }}>{usageLine(u)}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
          {week.map((d) => {
            const on = set.has(d);
            const now = d === today;
            return (
              <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <View style={{ width: '100%', maxWidth: 40, aspectRatio: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? HERO.butter : c.fill, borderWidth: now ? 2 : 0, borderColor: c.ink }}>
                  <T size={14} lh={18} w={700} color={on ? '#17140f' : 'sub'}>{String(parseDay(d).d)}</T>
                </View>
                <T size={12} lh={16} w={600} color="sub">{LETTER[weekday(d)]}</T>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: c.fill }}>
            <T size={12} lh={16} w={600} color="sub">Best run</T>
            <T size={17} lh={22} w={700} title>{plural(u.best, 'day')}</T>
          </View>
          <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: c.fill }}>
            <T size={12} lh={16} w={600} color="sub">Days opened</T>
            <T size={17} lh={22} w={700} title>{String(u.total)}</T>
          </View>
        </View>
      </View>
    </Card>
  );
}
