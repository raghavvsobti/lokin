import { Pressable, View } from 'react-native';

import { setAlarmOn } from '@/features/alarms/actions';
import { alarmSub, alarmTitle, useAlarms, type Alarm } from '@/features/alarms/store';
import { Lead } from '@/features/today/parts';
import { formatTime, formatTimeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { openExactAlarmSettings, openNotifySettings, useNotifyStatus } from '@/lib/notify';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Btn, Card, EmptyState, Group, Header, IconBtn, Screen, Switch, T } from '@/ui';

/** Artboard: design/screens/Alarms.dc.html */

function AlarmRow({ a, first, denied }: { a: Alarm; first: boolean; denied: boolean }) {
  const { c } = useTheme();
  const line = alarmSub(a);
  return (
    <View style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={() => go('AlarmEdit', { id: a.id })} accessibilityRole="link" accessibilityLabel={`${alarmTitle(a)}, ${a.kind === 'interval' ? '' : `${formatTime(a.timeMin)}, `}${line}`} style={{ flex: 1, minHeight: 58, paddingVertical: 8, justifyContent: 'center' }}>
        <T lh={22}>{alarmTitle(a)}</T>
        <T size={14} lh={19} color="sub">{denied && a.on ? 'Not ringing' : a.kind === 'interval' ? line : `${formatTime(a.timeMin)}. ${line}`}</T>
      </Pressable>
      <Pressable onPress={() => { haptic.tap(); void setAlarmOn(a.id, !a.on); }} accessibilityRole="switch" accessibilityState={{ checked: a.on }} accessibilityLabel={`${alarmTitle(a)} alarm`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
        <Switch on={a.on} />
      </Pressable>
    </View>
  );
}

export default function Alarms() {
  const all = useAlarms((s) => s.alarms);
  const alarms = live(all).sort((a, b) => a.timeMin - b.timeMin || a.label.localeCompare(b.label));
  const quietOn = useSettings((s) => s.quietOn);
  const from = useSettings((s) => s.quietFromMin);
  const to = useSettings((s) => s.quietToMin);
  const n = useNotifyStatus();
  const denied = n.permission === 'denied' || n.permission === 'blocked';
  const noExact = n.exact === 'denied' && alarms.some((a) => a.on && a.style === 'Alarm');
  const web = n.problems.includes('web');
  return (
    <Screen tab="today" gap={12} header={<Header title="Wake-up calls" sub="Your alarms, your rules." back={{ label: 'Settings', to: 'Settings' }} right={<IconBtn icon="plus" label="Add alarm" to="AlarmEdit" />} />}>
      {web ? <Card><T size={14} lh={19} color="sub">Alerts work in the app, not in the browser.</T></Card> : null}
      {denied ? (
        <Card style={{ gap: 8 }}>
          <T w={600}>Alerts are off.</T>
          <T size={14} lh={19} color="sub">Alarms are saved but will not ring.</T>
          <Btn kind="s" label="Open settings" onPress={() => { void openNotifySettings(); }} />
        </Card>
      ) : null}
      {noExact ? (
        <Card style={{ gap: 8 }}>
          <T w={600}>May ring late. Exact alarms are off.</T>
          <T size={14} lh={19} color="sub">Allow exact alarms so they ring on the minute.</T>
          <Btn kind="s" label="Allow exact alarms" onPress={() => { void openExactAlarmSettings(); }} />
        </Card>
      ) : null}
      {alarms.length ? (
        <Card padH={16} padV={2}>{alarms.map((a, i) => <AlarmRow key={a.id} a={a} first={i === 0} denied={denied || web} />)}</Card>
      ) : (
        <Card><EmptyState icon="clock" title="No alarms yet. Add one with +." /></Card>
      )}
      <Group rows={[
        { lead: <Lead name="moon" />, title: 'Quiet hours', sub: 'Choose what still rings', trail: quietOn ? formatTimeRange(from, to) : 'Off', to: 'Pings' },
        { lead: <Lead name="chart" />, title: 'Weekly recap', sub: 'Set its day and time', to: 'RecapPing' },
      ]} />
    </Screen>
  );
}
