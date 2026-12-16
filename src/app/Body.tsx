import { useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { View } from 'react-native';

import { HealthCard } from '@/features/glow/HealthCard';
import { GLOW_ICONS, Stats } from '@/features/glow/parts';
import { RecoveryCard } from '@/features/glow/RecoveryCard';
import { recoveryOf } from '@/features/glow/recovery';
import { isWakeHabit } from '@/features/glow/sleepAsk';
import { SleepBars } from '@/features/glow/SleepBars';
import { useGlow, type Illness } from '@/features/glow/store';
import { minutesOf } from '@/features/gym/logic';
import { useHabits } from '@/features/habits/store';
import { useGym } from '@/features/gym/store';
import { dayCount } from '@/features/medicine/logic';
import { formatDay, formatTime, plural } from '@/lib/format';
import { addDays, atMin, dayKey, useNow, weekday } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, DateField, Field, Group, Header, Icon, Note, Pills, Screen, Section, Sheet, T, TextBtn, ConfirmSheet, toast, type RowSpec } from '@/ui';

/** Artboard: design/screens/Body.dc.html. P1: no Health Connect yet, so sleep and steps stay empty. */

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Body() {
  const { c } = useTheme();
  const at = useNow();
  const today = dayKey(at);
  const body = useGlow((s) => s.body);
  const illnesses = useGlow((s) => s.illnesses);
  const sessions = useGym((s) => s.sessions);
  const [open, setOpen] = useState<Illness | null>(null);
  const [note, setNote] = useState('');
  const [end, setEnd] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  // The night being logged (the morning it ended) and its length in minutes.
  const [logDay, setLogDay] = useState<string | null>(null);
  const [logMin, setLogMin] = useState(450);

  const last = [...sessions].filter((s) => s.deletedAt === null && s.status === 'done').sort((a, b) => b.date.localeCompare(a.date))[0];
  const sleepToday = body.find((b) => b.deletedAt === null && b.day === today);
  const nights = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const sleepOn = (d: string) => body.find((b) => b.day === d && b.deletedAt === null)?.sleepMin ?? 0;
  const hasNights = nights.some((d) => sleepOn(d) > 0);
  const hm = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
  const logged = nights.map(sleepOn).filter((m) => m > 0);
  const avg = logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0;
  const wake = useHabits((h) => h.habits.find((x) => x.deletedAt === null && isWakeHabit(x.name))?.time ?? null);
  const recovery = recoveryOf({ nights: nights.map(sleepOn), feel: sleepToday?.sleepFeel ?? null, wakeMin: wake, clock: (m) => formatTime(m) });
  const anySteps = body.some((b) => b.deletedAt === null && b.steps != null);
  const openLog = (d: string) => { setLogDay(d); setLogMin(sleepOn(d) || 450); };
  const saveSleep = () => {
    if (!logDay) return;
    useGlow.getState().logSleep(logDay, logMin);
    toast(`${hm(logMin)} logged.`);
    setLogDay(null);
  };
  const nightName = (d: string) => (d === today ? 'Last night' : d === addDays(today, -1) ? 'The night before' : `${DAYS[weekday(d)]} morning`);

  const diary = illnesses.filter((i) => i.deletedAt === null).sort((a, b) => b.startedAt - a.startedAt);
  const rows: RowSpec[] = diary.map((s) => {
    const days = dayCount(s.startedAt, at, s.endedAt);
    return {
      key: s.id, lead: <Icon d={GLOW_ICONS.thermo} size={22} />, title: s.symptom,
      sub: s.endedAt ? [plural(days, 'day'), s.note].filter(Boolean).join('. ') : [`Day ${days}`, s.note].filter(Boolean).join('. '),
      trail: s.endedAt ? formatDay(dayKey(s.startedAt), 'monthYear') : 'Now',
      onPress: () => { setOpen(s); setNote(s.note); setEnd(s.endedAt ? dayKey(s.endedAt) : null); },
    };
  });

  const saveIllness = () => {
    if (!open) return;
    const p: Partial<Illness> = { note: note.trim() };
    if (end) p.endedAt = Math.max(atMin(end, 12 * 60), open.startedAt);
    useGlow.getState().updateIllness(open.id, p);
    setOpen(null);
  };

  return (
    <Screen tab="health" gap={16} header={<Header title="Recharge" back={{ label: 'Glow', to: 'Health' }} />}>
      {recovery ? <RecoveryCard r={recovery} clock={(m) => formatTime(m)} /> : null}
      <Card>
        <Stats items={[
          { value: sleepToday?.sleepMin ? hm(sleepToday.sleepMin).replace(' ', '\u00A0') : '–', label: 'last night' },
          anySteps
            ? { value: sleepToday?.steps != null ? new Intl.NumberFormat().format(sleepToday.steps) : '–', label: 'steps' }
            : { value: avg ? hm(avg).replace(' ', '\u00A0') : '–', label: 'avg, 7 nights' },
          { value: last ? `${minutesOf(last)}m` : '–', label: last ? `gym, ${DAYS[weekday(last.date)]}` : 'gym' },
        ]} />
      </Card>
      <HealthCard />
      <Card>
        {sleepToday?.sleepFeel ? <T size={14} lh={19} color="sub" style={{ marginBottom: 8 }}>{`You woke up feeling ${sleepToday.sleepFeel.toLowerCase()}.`}</T> : null}
        <T w={600}>Sleep, last 7 nights</T>
        <T size={14} lh={19} color="sub">{avg ? `Average ${hm(avg)}. Outlined is last night.` : 'Taller bar, longer sleep.'}</T>
        {hasNights ? (
          <>
            <View style={{ marginTop: 12 }}>
              <SleepBars nights={nights.map(sleepOn)} height={170}
                label={`Sleep per night: ${nights.map((d) => `${DAYS[weekday(d)]} ${sleepOn(d) ? hm(sleepOn(d)) : 'no data'}`).join(', ')}`} />
            </View>
            <View style={{ flexDirection: 'row', marginTop: 4, paddingRight: 30 }}>
              {nights.map((d) => (
                <Pressable key={d} onPress={() => openLog(d)} accessibilityRole="button" accessibilityLabel={`${nightName(d)}, ${sleepOn(d) ? hm(sleepOn(d)) : 'not logged'}. Change`}
                  style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={13} lh={17} w={d === today ? 700 : 400} color={d === today ? undefined : 'sub'}>{DAYS[weekday(d)].slice(0, 2)}</T>
                  <T size={12} lh={16} color="sub">{sleepOn(d) ? `${(sleepOn(d) / 60).toFixed(1)}h` : '·'}</T>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View testID="sleep-empty" style={{ alignItems: 'center', paddingVertical: 20, gap: 6 }}>
            <Icon d='<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>' size={40} color={c.sub} />
            <T size={17} lh={22} w={600} center>No nights logged yet</T>
            <T size={14} lh={19} color="sub" center>Log last night and your week starts filling up.</T>
          </View>
        )}
        <Btn label={sleepToday?.sleepMin ? 'Change last night' : 'Log last night'} onPress={() => openLog(today)} style={{ marginTop: 12 }} />
      </Card>
      {rows.length ? <Section title="Sick diary" /> : null}
      {rows.length ? <Group rows={rows} /> : null}
      <Note>{Platform.OS === 'android' ? 'Tap a day under the bars to change it. A night you log by hand keeps your number.' : Platform.OS === 'ios' ? 'Log sleep by hand. Tap a day under the bars to change it.' : 'Log sleep by hand here. The Android app can fill it from Health Connect.'}</Note>

      <Sheet open={logDay !== null} onClose={() => setLogDay(null)} title={logDay ? `${nightName(logDay)}, how long?` : ''}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          <Btn kind="s" label="− 15m" onPress={() => setLogMin((m) => Math.max(0, m - 15))} style={{ minWidth: 76 }} />
          <T size={40} lh={46} w={800} title accessibilityLiveRegion="polite" style={{ flexShrink: 1, textAlign: 'center' }}>{hm(logMin)}</T>
          <Btn kind="s" label="+ 15m" onPress={() => setLogMin((m) => Math.min(16 * 60, m + 15))} style={{ minWidth: 76 }} />
        </View>
        <Pills options={['5h', '6h', '7h', '8h', '9h']} value={logMin % 60 === 0 && logMin >= 300 && logMin <= 540 ? `${logMin / 60}h` : ''} onChange={(v) => setLogMin(parseInt(v, 10) * 60)} />
        <Btn label="Save" onPress={saveSleep} />
        {logDay && sleepOn(logDay) ? <TextBtn label="Clear this night" onPress={() => { useGlow.getState().logSleep(logDay, null); setLogDay(null); }} /> : null}
      </Sheet>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `${open.symptom}, ${formatDay(dayKey(open.startedAt), 'monthYear')}` : ''}>
        <Field value={note} onChangeText={setNote} placeholder="Add a note" accessibilityLabel="Note" multiline />
        {open?.endedAt !== null ? <DateField label="Ended" value={end} onChange={setEnd} onClear={() => setEnd(null)} /> : null}
        <Btn label="Save" onPress={saveIllness} />
        <TextBtn label="Delete" onPress={() => setDel(true)} />
      </Sheet>
      <ConfirmSheet open={del} title="Delete this entry?" confirmLabel="Delete" cancelLabel="Keep it" danger onCancel={() => setDel(false)}
        onConfirm={() => {
          if (open) { const id = open.id; useGlow.getState().removeIllness(id); toast('Deleted', { action: { label: 'Undo', onPress: () => useGlow.getState().restoreIllness(id) } }); }
          setDel(false); setOpen(null);
        }} />
    </Screen>
  );
}
