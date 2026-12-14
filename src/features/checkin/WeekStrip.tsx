import { View } from 'react-native';

import { weekday, type Day } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { T } from '@/ui';

import { stripLabel, type StripDay } from './logic';

const LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const NAME = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DOT = 14;

/** Seven days, three dots each (breakfast, lunch, dinner), coloured by how it went. */
export function WeekStrip({ days, today }: { days: readonly StripDay[]; today: Day }) {
  const { c } = useTheme();
  const paint = (m: StripDay['meals'][number]) => {
    if (m === null) return { backgroundColor: c.fill };
    if (m === 'Skipped') return { borderWidth: 2, borderColor: c.sub };
    const bg = m === 'Healthy' ? HERO.mint : m === 'Okay' ? HERO.butter : c.danger;
    return { backgroundColor: bg, borderWidth: 1, borderColor: c.sub };
  };
  const key: [string, StripDay['meals'][number]][] = [['Healthy', 'Healthy'], ['Okay', 'Okay'], ['Junk', 'Junk'], ['Skipped', 'Skipped']];
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {days.map((s) => (
          <View key={s.day} accessible accessibilityLabel={stripLabel(s, NAME[weekday(s.day)]!)} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <T size={13} lh={16} w={s.day === today ? 700 : 400} color={s.day === today ? 'ink' : 'sub'}>{LETTER[weekday(s.day)]!}</T>
            {s.meals.map((m, i) => <View key={i} style={[{ width: DOT, height: DOT, borderRadius: DOT / 2 }, paint(m)]} />)}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 12 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {key.map(([label, m]) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={[{ width: 10, height: 10, borderRadius: 5 }, paint(m)]} />
            <T size={13} lh={18} color="sub">{label}</T>
          </View>
        ))}
      </View>
    </View>
  );
}
