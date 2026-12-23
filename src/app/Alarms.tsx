import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { soundRow } from '@/features/alarms/SoundRows';
import { setAlarmOn } from '@/features/alarms/actions';
import { quote, roast, ROAST_LANGS, topicOf } from '@/features/alarms/lines';
import { inWords, nextRing } from '@/features/alarms/next';
import { RingPreview } from '@/features/alarms/RingPreview';
import { alarmHead, alarmSub, alarmTitle, sortAlarms, useAlarms, type Alarm } from '@/features/alarms/store';
import { RecapTimes } from '@/features/recap/RecapTimes';
import { Lead } from '@/features/today/parts';
import { formatTime, formatTimeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { PingHealth } from '@/features/shell/PingHealth';
import { useNotifyStatus } from '@/lib/notify';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useSettings } from '@/lib/settings';
import { dayKey, minOf, useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, EmptyState, Group, Header, IconBtn, Screen, Section, Seg, Switch, T } from '@/ui';

/** Artboard: design/screens/Alarms.dc.html */

function AlarmRow({ a, first, denied }: { a: Alarm; first: boolean; denied: boolean }) {
  const { c } = useTheme();
  const head = alarmHead(a, formatTime);
  const line = alarmSub(a, formatTime);
  return (
    <View style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={() => go('AlarmEdit', { id: a.id })} accessibilityRole="link" accessibilityLabel={`${head}, ${line}`} style={{ flex: 1, minHeight: 58, paddingVertical: 8, justifyContent: 'center' }}>
        <T lh={22}>{head}</T>
        <T size={14} lh={19} color="sub">{line}</T>
        {denied && a.on ? <T size={14} lh={19} color="sub">Not ringing. Notifications are off.</T> : null}
      </Pressable>
      <Pressable onPress={() => { haptic.tap(); void setAlarmOn(a.id, !a.on); }} accessibilityRole="switch" accessibilityState={{ checked: a.on }} accessibilityLabel={`${alarmTitle(a)} alarm`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
        <Switch on={a.on} />
      </Pressable>
    </View>
  );
}

export default function Alarms() {
  const { from: cameFrom } = useLocalSearchParams<{ from?: string }>();
  // Q-A9: the back label names the screen it came from.
  const backTo = cameFrom === 'Tasks' ? { label: 'Reminders', to: 'Tasks' } : { label: 'Settings', to: 'Settings' };
  const [recap, setRecap] = useState(false);
  const all = useAlarms((s) => s.alarms);
  const alarms = sortAlarms(live(all));
  const quietOn = useSettings((s) => s.quietOn);
  const from = useSettings((s) => s.quietFromMin);
  const to = useSettings((s) => s.quietToMin);
  const n = useNotifyStatus();
  const denied = n.permission === 'denied' || n.permission === 'blocked';
  const web = n.problems.includes('web');
  const at = useNow(30_000);
  const lang = useAlarms((s) => s.roast);
  const next = nextRing({ alarms: all, legacyWish: null, legacyRecapMin: null, roast: lang }, at);
  const pick = Number(dayKey(next?.at ?? at).slice(8));
  const topic = next ? topicOf(next.alarm.label, next.alarm.ping, next.alarm.timeMin) : 'general';
  const sample = roast('wake', lang, 3, 0);
  return (
    <Screen tab="today" gap={12} header={<Header title="Wake-up calls" sub="Your alarms, your rules." back={backTo} right={<IconBtn icon="plus" label="Add alarm" to="AlarmEdit" />} />}>
      {web ? <Card><T size={14} lh={19} color="sub">Alerts work in the app, not in the browser.</T></Card> : null}
      <PingHealth />
      {next ? (
        <Pressable onPress={() => go('AlarmEdit', { id: next.alarm.id })} accessibilityRole="button" accessibilityLabel={`Next alarm, ${alarmTitle(next.alarm)}, ${formatTime(minOf(next.at))}, ${inWords(next.at - at)}`}>
          <RingPreview timeMin={minOf(next.at)} time={formatTime(minOf(next.at))} title={alarmTitle(next.alarm)} note={`Next up, ${inWords(next.at - at)}`} line={next.alarm.line?.trim() || quote(topic, pick)} />
        </Pressable>
      ) : null}
      {alarms.length ? (
        <Card padH={16} padV={2}>{alarms.map((a, i) => <AlarmRow key={a.id} a={a} first={i === 0} denied={denied} />)}</Card>
      ) : (
        <Card><EmptyState icon="clock" title="No alarms yet." body="Pick a time and a sound. Habits can wake you too." action={{ label: 'Add an alarm', to: 'AlarmEdit' }} /></Card>
      )}
      <Section title="Snooze roasts" />
      <Card style={{ gap: 10 }}>
        <Seg options={ROAST_LANGS} value={lang} onChange={(v) => useAlarms.getState().setRoast(v)} />
        <T size={15} lh={21} color="sub">{sample ? `Third snooze: “${sample}”` : 'Snooze in peace. No comments from Betterish.'}</T>
      </Card>
      <Group rows={[
        ...[...soundRow('alarm'), ...soundRow('notification')].map((r) => ({ ...r, lead: <Lead name="bell" /> })),
        { lead: <Lead name="moon" />, title: 'Quiet hours', sub: `${quietOn ? formatTimeRange(from, to) : 'Off'}. Choose what still rings`, to: 'Pings' },
        { lead: <Lead name="chart" />, title: 'Weekly recap', sub: 'Sundays, and monthly on the 1st', onPress: () => setRecap(true) },
      ]} />
      <RecapTimes open={recap} onClose={() => setRecap(false)} />
    </Screen>
  );
}
