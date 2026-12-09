import { View } from 'react-native';

import { addDays, DAY_LETTERS, dayKey, daysBetween, fromKey, group, monthName, plural, weekday } from '@/features/glow/dates';
import { GLOW_ICONS, Stats } from '@/features/glow/parts';
import { useGlow } from '@/features/glow/store';
import { useGym } from '@/features/gym/store';
import { useTheme } from '@/theme';
import { Card, Group, H2, Header, Icon, Note, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Body.dc.html */

const hm = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;

export default function Body() {
  const { c } = useTheme();
  const body = useGlow((s) => s.body);
  const sick = useGlow((s) => s.sick);
  const log = useGym((s) => s.log);
  const today = body.find((b) => b.day === dayKey());
  const lastWorkout = [...log].sort((a, b) => a.date.localeCompare(b.date)).pop();

  const nights = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6)).map((d) => ({ d, min: body.find((b) => b.day === dayKey(d))?.sleep ?? 0 }));

  const rows: RowSpec[] = sick.map((s) => {
    const start = fromKey(s.start);
    const days = s.end ? Math.max(1, daysBetween(start, fromKey(s.end))) : daysBetween(start, new Date());
    return {
      key: s.id, lead: <Icon d={GLOW_ICONS.thermo} size={22} />, title: s.what,
      sub: s.end ? [plural(days, 'day'), s.note].filter(Boolean).join('. ') : days ? `${plural(days, 'day')} so far` : 'Started today',
      trail: s.end ? monthName(start) : 'Now',
    };
  });

  return (
    <Screen tab="health" gap={16} header={<Header title="Recharge" back={{ label: 'Glow', to: 'Health' }} />}>
      <Card>
        <Stats items={[
          { value: today?.sleep ? hm(today.sleep) : '–', label: 'sleep' },
          { value: today ? group(today.steps) : '–', label: 'steps' },
          { value: lastWorkout ? `${lastWorkout.minutes}m` : '–', label: 'gym' },
        ]} />
      </Card>
      <Card>
        <H2 title="Sleep, last 7 nights" right="Last night in color" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }} accessibilityLabel={`Sleep per night: ${nights.map((n) => hm(n.min)).join(', ')}`}>
          {nights.map((n, i) => (
            <View key={i} style={{ flex: 1, height: 130, alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              <View style={{ width: '100%', height: Math.min(106, (n.min / 600) * 130), borderRadius: 8, backgroundColor: i === 6 ? c.tint : c.fill }} />
              <T size={13} lh={18} color="sub">{DAY_LETTERS[weekday(n.d)]}</T>
            </View>
          ))}
        </View>
      </Card>
      {rows.length ? <Section title="Sick diary" /> : null}
      {rows.length ? <Group rows={rows} /> : null}
      <Note>Sleep, steps and workouts come from Health Connect.</Note>
    </Screen>
  );
}
