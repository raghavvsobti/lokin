import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Card, T, Track } from '@/ui';
import type { WeekStat } from './week';

/** "This week": up to four stats from real logs, each with a tiny bar, and one dry line. Renders nothing until there is something to show. */
export function WeekCard({ summary }: { summary: { stats: WeekStat[]; line: string } | null }) {
  const { c } = useTheme();
  if (!summary) return null;
  const sum = summary;
  const tone = { water: c.water, meds: c.ink, gym: c.ink, sleep: c.ink } as const;
  return (
    <Card padH={16} padV={14} style={{ gap: 12, alignItems: 'stretch' }}>
      <T w={600} lh={22} accessibilityRole="header">This week</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 14 }}>
        {sum.stats.map((s) => (
          <View key={s.key} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110, gap: 4 }} accessible accessibilityLabel={`${s.value} ${s.label}`}>
            <T size={22} lh={27} w={700} title em={-0.02}>{s.value}</T>
            <T size={13} lh={18} color="sub">{s.label}</T>
            <Track pct={s.pct * 100} color={tone[s.key]} h={6} />
          </View>
        ))}
      </View>
      <T size={14} lh={19} color="sub">{sum.line}</T>
    </Card>
  );
}
