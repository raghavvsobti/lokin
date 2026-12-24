import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { deleteAlarm, restoreAlarm, saveAlarmChecked, testAlarm } from '@/features/alarms/actions';
import { quote, topicOf } from '@/features/alarms/lines';
import { RingPreview } from '@/features/alarms/RingPreview';
import { ownSoundRow, SoundSheet } from '@/features/alarms/SoundRows';
import { newAlarm, snoozeFrom, snoozeLabel, SNOOZES, STYLES, useAlarms, type Alarm, type AlarmStyle, type NewAlarm } from '@/features/alarms/store';
import { useHabit } from '@/features/habits/store';
import { daysCount, type Days } from '@/features/today/dates';
import { TimeCard } from '@/features/today/parts';
import { formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { openExactAlarmSettings, nativeRing, openFullScreenSettings, ringStatus, useNotifyStatus } from '@/lib/notify';
import { back, go, isRoute } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Card, Checks, ConfirmSheet, EmptyState, Field, Group, Header, NameCard, NavBtn, Screen, Seg, Sheet, T, TimeField, Toggles, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/AlarmEdit.dc.html. New and edit alarm. */

/** Interval gap bounds, in minutes (spec 14). */
const GAP_MIN = 30;
const GAP_MAX = 240;

export default function AlarmEdit() {
  // `link` names a screen that wants the new alarm's id back (GymPlanEdit): Save returns there with `alarmId`.
  const { id, habit: habitId, link, label: preLabel } = useLocalSearchParams<{ id?: string; habit?: string; link?: string; label?: string }>();
  const stored = useAlarms((s) => s.alarms.find((a) => a.id === id && a.deletedAt === null));
  const habit = useHabit(habitId ?? stored?.habitId ?? undefined);
  const notify = useNotifyStatus();
  const [a, setA] = useState<NewAlarm>(() => {
    if (stored) { const { id: _i, createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = stored; return rest; }
    if (habit) return newAlarm({ label: habit.name, timeMin: habit.time, days: [...habit.days], habitId: habit.id, ping: 'habit', to: 'Main' });
    return newAlarm(preLabel ? { label: preLabel } : {});
  });
  const [error, setError] = useState<string | null>(null);
  const [madeId, setMadeId] = useState<string | undefined>(undefined);
  const [snooze, setSnooze] = useState(false);
  const [sound, setSound] = useState(false);
  const [asking, setAsking] = useState<'delete' | 'discard' | null>(null);
  const [dirty, setDirty] = useState(false);
  const timeBox = useRef<NudgeRef>(null);
  const set = (p: Partial<NewAlarm>) => { setDirty(true); setA((x) => ({ ...x, ...p })); };

  if (id && !stored) {
    return (
      <Screen fab={false} tab="today" header={<Header title="Alarm" back={{ label: 'Wake-up calls', to: 'Alarms' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Alarms') }} />
      </Screen>
    );
  }

  const interval = a.kind === 'interval';
  const hasDays = a.kind === 'time' || interval;
  const gap = a.gapMin ?? 90;
  const end = a.endMin ?? 1200;
  const badInterval = interval && (end <= a.timeMin || gap < GAP_MIN);
  const noDays = hasDays && !a.days.some(Boolean);
  const sum = interval ? `Every ${gap} min` : hasDays ? (noDays ? 'Off' : daysCount(a.days)) : 'Every day';
  const ok = !badInterval && !noDays;
  const needsPermission = notify.permission !== 'granted';

  const save = async () => {
    if (!ok) return;
    setError(null);
    // A second press after a failed ring edits the record already made, it does not make another.
    const write = { ...a, label: a.label.trim() || 'Alarm', id: stored?.id ?? madeId };
    const { id: saved, rang } = await saveAlarmChecked(write);
    setMadeId(saved);
    if (!rang) {
      // The record is saved before scheduling runs; only the ringing failed. Stay so the user sees it.
      setError('Saved, but it could not be set to ring. Try again.');
      return;
    }
    if (needsPermission && a.on) toast('Saved. It will not ring until you allow notifications.');
    // `link` can come from a deep link: only ever go to a real screen.
    if (link && !stored && isRoute(link)) go(link, { alarmId: saved });
    else back('Alarms');
  };
  // Save with the days or the times wrong: buzz and shake the block. The red line under it is always shown.
  const refuseSave = () => refuse(timeBox);
  const del = async () => {
    if (!stored) return;
    setAsking(null);
    await deleteAlarm(stored.id);
    toast('Alarm deleted.', { action: { label: 'Undo', onPress: () => { void restoreAlarm(stored.id); } } });
    back('Alarms');
  };
  const test = async () => {
    haptic.tap();
    await testAlarm(a as Alarm);
    toast(needsPermission ? 'Notifications are off, so the test will not ring.' : 'A test will ring in about 10 seconds.');
  };
  const cancel = () => (dirty && !stored ? setAsking('discard') : back('Alarms'));

  return (
    <Screen fab={false} tab="today" gap={12} header={<Header title={stored || habit ? a.label || 'Alarm' : 'New alarm'} sub={sum} back={{ label: 'Wake-up calls', to: 'Alarms' }} onBack={cancel} right={<NavBtn label="Save" onPress={ok ? () => { void save(); } : refuseSave} />} />}>
      <NameCard label="Alarm" value={a.label} onChangeText={(v) => set({ label: v })} placeholder="Wake up" bg={HERO.pop} multiline={false} />
      {interval ? (
        <>
          <TimeField label="Start" value={a.timeMin} onChange={(m) => set({ timeMin: m })} minuteStep={5} />
          <TimeField label="End" value={end} onChange={(m) => set({ endMin: m })} minuteStep={5} />
          <Nudge ref={timeBox} testID="time-box"><TimeCard big minutes={gap} step={15} label={(m) => `${m} min`} onMinutes={(m) => set({ gapMin: Math.min(GAP_MAX, Math.max(GAP_MIN, m)) })} days={a.days} onDays={(d: Days) => set({ days: d })} /></Nudge>
          {badInterval ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>End must be after start.</T> : null}
        </>
      ) : (
        <>
          <Nudge ref={timeBox} testID="time-box"><TimeCard big minutes={a.timeMin} label={formatTime} onMinutes={(m) => set({ timeMin: m })} days={hasDays ? a.days : undefined} onDays={hasDays ? (d: Days) => set({ days: d }) : undefined} /></Nudge>
          <TimeField label="Time" value={a.timeMin} onChange={(m) => set({ timeMin: m })} minuteStep={5} />
          {noDays ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Pick at least one day</T> : null}
        </>
      )}
      <Seg options={STYLES} value={a.style} onChange={(v: AlarmStyle) => set({ style: v })} />
      {a.style === 'Alarm' && notify.exact === 'denied' ? (
        <Card style={{ gap: 8 }}>
          <T size={14} lh={19} color="sub">May ring late. Exact alarms are off.</T>
          <Btn kind="s" label="Allow exact alarms" onPress={() => { void openExactAlarmSettings(); }} />
        </Card>
      ) : null}
      {a.style === 'Alarm' && nativeRing ? (
        <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>Rings like a call from Betterish. Slide to answer to stop it.</T>
      ) : null}
      {a.style === 'Alarm' && nativeRing && !ringStatus().fullScreen ? (
        <Card style={{ gap: 8 }}>
          <T size={14} lh={19} color="sub">Allow full screen alarms so it rings over the lock screen.</T>
          <Btn kind="s" label="Allow full screen alarms" onPress={() => { void openFullScreenSettings(); }} />
        </Card>
      ) : null}
      <Toggles minH={54} rows={[
        { title: 'Vibrate', on: a.vibrate, onChange: (v) => { haptic.tap(); set({ vibrate: v }); } },
        { title: 'Ring again until I tick it', on: a.ringUntilTicked, onChange: (v) => set({ ringUntilTicked: v }) },
        { title: 'Ring in quiet hours', on: a.quietHours, onChange: (v) => set({ quietHours: v }) },
        { title: 'Skip on holidays', on: a.skipHolidays, onChange: (v) => set({ skipHolidays: v }) },
      ]} />
      {interval ? null : (
        <>
          <RingPreview timeMin={a.timeMin} time={formatTime(a.timeMin)} title={a.label.trim() || 'Alarm'} note="How it will look" line={a.line?.trim() || quote(topicOf(a.label, a.ping, a.timeMin), Number(dayKey().slice(8)))} />
          <Card>
            <T size={14} lh={19} color="sub">Your own line</T>
            <Field value={a.line ?? ''} onChangeText={(v) => set({ line: v })} placeholder="Leave it empty and Betterish picks one" accessibilityLabel="Your own line" multiline />
          </Card>
        </>
      )}
      <Group rows={[...(a.style === 'Silent' ? [] : ownSoundRow(a.style === 'Alarm' ? 'alarm' : 'notification', a, () => setSound(true), a.vibrate)), { title: 'Snooze', trail: snoozeLabel(a.snooze), onPress: () => setSnooze(true) }]} />
      {error ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{error}</T> : null}
      <Btn kind="s" label="Test this alarm" onPress={() => { void test(); }} />
      {stored ? <Btn kind="s" label="Delete alarm" color="danger" onPress={() => setAsking('delete')} /> : null}

      <SoundSheet open={sound} what={a.style === 'Alarm' ? 'alarm' : 'notification'} value={a} onPick={set} onClose={() => setSound(false)} />
      <Sheet open={snooze} onClose={() => setSnooze(false)} title="Snooze">
        <Checks rows={SNOOZES.map((o) => ({ title: o, on: o === snoozeLabel(a.snooze), onChange: () => { set({ snooze: snoozeFrom(o) }); setSnooze(false); } }))} />
      </Sheet>
      <ConfirmSheet open={asking === 'delete'} title="Delete this alarm?" body={stored?.habitId ? 'This habit loses its alarm.' : 'You can undo for a few seconds.'} confirmLabel="Delete" danger onConfirm={() => { void del(); }} onCancel={() => setAsking(null)} />
      <ConfirmSheet open={asking === 'discard'} title="Discard this alarm?" confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setAsking(null); back('Alarms'); }} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
