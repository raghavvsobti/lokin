import { Pressable, View } from 'react-native';

import { buzz } from '@/features/cards/srs';
import { Strong } from '@/features/cards/parts';
import { hm, limitLabel, useScreenTime } from '@/features/screentime/store';
import { useTheme } from '@/theme';
import { Card, Group, Header, Note, Screen, Section, T } from '@/ui';

/**
 * Artboard: design/screens/ScreenTime.dc.html
 * Usage numbers are sample data until a Usage Access native module ships. Limits persist.
 */

export default function ScreenTime() {
  const { c } = useTheme();
  const apps = useScreenTime((s) => s.apps);
  const limits = useScreenTime((s) => s.limits);
  const cycle = useScreenTime((s) => s.cycleLimit);
  const total = apps.reduce((a, x) => a + x.today, 0);
  const diff = apps.reduce((a, x) => a + x.yesterday, 0) - total;
  const max = Math.max(1, ...apps.map((a) => a.today));
  const sub = diff > 0 ? `${diff} min less than yesterday. Big W.` : diff < 0 ? `${-diff} min more than yesterday.` : 'Same as yesterday.';
  const tap = (name: string) => { buzz('tap'); cycle(name); };
  const limited = apps.filter((a) => limits[a.name] != null);

  return (
    <Screen tab="learn" header={<Header title={hm(total)} sub={sub} back={{ label: 'Brain', to: 'Cards' }} />}>
      <Card padH={16} padV={7}>
        {[...apps].sort((a, b) => b.today - a.today).map((a) => {
          const over = limits[a.name] != null && a.today > limits[a.name];
          return (
            <Pressable key={a.name} onPress={() => tap(a.name)} accessibilityRole="button" accessibilityLabel={`${a.name}, ${hm(a.today)}`} accessibilityHint="Changes the daily limit"
              style={({ pressed }) => ({ paddingVertical: 9, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 7 }}>
                <T lh={22} style={{ flexShrink: 1 }}>{a.name}</T>
                <T lh={22} color="sub" style={{ fontVariant: ['tabular-nums'] }}>{hm(a.today)}</T>
              </View>
              <View style={{ height: 6, borderRadius: 6, backgroundColor: c.fill, overflow: 'hidden' }}>
                <View style={{ height: 6, borderRadius: 6, width: `${Math.round((a.today / max) * 100)}%`, backgroundColor: over ? c.tint : c.ink }} />
              </View>
            </Pressable>
          );
        })}
      </Card>
      {limited.length ? (
        <>
          <Section title="Limits" />
          <Group rows={limited.map((a) => {
            const left = limits[a.name] - a.today;
            return {
              key: a.name, title: a.name, sub: limitLabel(limits[a.name]),
              trail: left < 0 ? <Strong>{`${hm(-left)} over`}</Strong> : `${hm(left)} left`,
              onPress: () => tap(a.name),
            };
          })} />
        </>
      ) : null}
      <Note>This stays on your phone. No judgment.</Note>
    </Screen>
  );
}
