import '@/features/shell/selectors';
import '@/features/water/selectors';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { QuietHoursSheet, quietLine } from '@/features/shell/QuietHours';
import { PING_ROWS, reconcile, useNotifyStatus, usePings, openNotifySettings, type PingRowId } from '@/lib/notify';
import { useSettings } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Card, Group, Header, Icon, Note, Screen, Switch, T, TimeField, toast } from '@/ui';

/** Artboard: design/screens/Pings.dc.html. One switch per row of `PING_ROWS`. */

/** What each row does, in plain words. A row whose schedule the screen can read says so (water). */
const SUB: Record<PingRowId, string> = {
  manifest: 'At each time you set',
  wish: 'Birthdays at 12:00 am',
  medicine: 'On time, every time',
  water: 'Not set yet. Turn it on in Water.',
  habits: 'When a habit or your streak needs you',
  refill: 'When something runs low',
  sip: 'Before your last-cup time',
  recap: 'Weekly and monthly',
  squad: 'When it is time to call',
  cards: 'Word drop and due cards',
  headsUp: 'Warranties, car, home, documents, haircuts, packing',
};

export default function Pings() {
  const { c } = useTheme();
  const on = usePings((s) => s.on);
  const briefOn = usePings((s) => s.briefOn);
  const briefMin = usePings((s) => s.briefMin);
  const setRow = usePings((s) => s.setRow);
  const setPings = usePings((s) => s.set);
  const quietOn = useSettings((s) => s.quietOn);
  const quietFromMin = useSettings((s) => s.quietFromMin);
  const quietToMin = useSettings((s) => s.quietToMin);
  const status = useNotifyStatus();
  const waterLine = useStat('water.reminderLine');
  const [sheet, setSheet] = useState(false);
  const blocked = status.permission === 'denied' || status.permission === 'blocked';

  const toggle = async (id: PingRowId, next: boolean) => {
    setRow(id, next);
    try {
      await reconcile('pings');
    } catch {
      toast('Could not update pings. Try again.');
    }
  };

  const change = async (patch: { briefOn?: boolean; briefMin?: number }) => {
    setPings(patch);
    try {
      await reconcile('pings');
    } catch {
      toast('Could not update pings. Try again.');
    }
  };

  const rowOn = (id: PingRowId) => PING_ROWS.find((r) => r.id === id)!.kinds.some((k) => on[k]);
  const sub = (id: PingRowId) => (blocked ? 'Allow notifications first' : id === 'water' ? (waterLine ?? 'Not set yet. Turn it on in Water.') : SUB[id]);

  return (
    <Screen gap={12} header={<Header title="Pings" sub="You pick what buzzes" back={{ label: 'Settings', to: 'Settings' }} />}>
      {blocked ? (
        <Card padH={16} padV={12} style={{ gap: 4 }}>
          <T w={600} accessibilityLiveRegion="polite">Notifications are off. Pings cannot reach you.</T>
          <Pressable onPress={() => void openNotifySettings()} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><T w={600}>Open settings</T></Pressable>
        </Card>
      ) : null}
      <Card padH={16} padV={2}>
        {PING_ROWS.map((r, i) => {
          const v = rowOn(r.id);
          return (
            <Pressable key={r.id} disabled={blocked} onPress={() => void toggle(r.id, !v)} accessibilityRole="switch" accessibilityLabel={`${r.title}, ${v ? 'on' : 'off'}`} accessibilityState={{ checked: v, disabled: blocked }}
              style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: blocked ? 0.5 : 1 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T lh={22}>{r.title}</T>
                <T size={14} lh={19} color="sub">{sub(r.id)}</T>
              </View>
              <Switch on={v} />
            </Pressable>
          );
        })}
      </Card>
      <Group rows={[
        { lead: <Icon name="moon" size={22} />, title: 'Quiet hours', sub: 'Medicine and wishes still ring', trail: quietLine({ quietOn, quietFromMin, quietToMin }), onPress: () => setSheet(true) },
      ]} />
      <Card padH={16} padV={2}>
        <Pressable onPress={() => void change({ briefOn: !briefOn })} accessibilityRole="switch" accessibilityLabel={`Daily brief, ${briefOn ? 'on' : 'off'}`} accessibilityState={{ checked: briefOn }}
          style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>Daily brief</T>
            <T size={14} lh={19} color="sub">{briefOn ? 'Batching low supplies, car, cards and more' : 'One summary instead of many'}</T>
          </View>
          <Switch on={briefOn} />
        </Pressable>
        {briefOn ? <TimeField label="Brief time" value={briefMin} onChange={(m) => void change({ briefMin: m })} minuteStep={5} /> : null}
      </Card>
      <Note>Missed one? Everything lands in Notifications too.</Note>
      <QuietHoursSheet open={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}
