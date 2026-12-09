import { Pressable, View } from 'react-native';

import { setAlarmOn } from '@/features/alarms/actions';
import { alarmSub, alarmTitle, useAlarms, type Alarm } from '@/features/alarms/store';
import { tap } from '@/features/habits/actions';
import { Lead } from '@/features/today/parts';
import { go } from '@/lib/routes';
import { useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Card, Group, Header, IconBtn, Screen, Switch, T } from '@/ui';

/** Artboard: design/screens/Alarms.dc.html */

const short = (t: string) => t.replace(':00', '');

function AlarmRow({ a, first }: { a: Alarm; first: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={() => go('AlarmEdit', { id: a.id })} accessibilityRole="link" accessibilityLabel={`${alarmTitle(a)}, ${alarmSub(a)}`} style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
        <T lh={22}>{alarmTitle(a)}</T>
        <T size={14} lh={19} color="sub">{alarmSub(a)}</T>
      </Pressable>
      <Pressable onPress={() => { tap(); setAlarmOn(a, !a.on); }} accessibilityRole="switch" accessibilityState={{ checked: a.on }} accessibilityLabel={`${a.label} alarm`} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Switch on={a.on} />
      </Pressable>
    </View>
  );
}

export default function Alarms() {
  const alarms = useAlarms((s) => s.alarms);
  const from = useSettings((s) => s.quietFrom);
  const to = useSettings((s) => s.quietTo);
  return (
    <Screen tab="today" gap={12} header={<Header title="Wake-up calls" sub="Your alarms, your rules." back={{ label: 'Settings', to: 'Settings' }} right={<IconBtn icon="plus" label="Add alarm" to="AlarmEdit" />} />}>
      <Card padH={16} padV={2}>{alarms.map((a, i) => <AlarmRow key={a.id} a={a} first={i === 0} />)}</Card>
      <Group rows={[{ lead: <Lead name="moon" />, title: 'Quiet hours', sub: 'Choose what still rings', trail: `${short(from)} to ${short(to)}`, to: 'Pings' }]} />
    </Screen>
  );
}
